// Betterlytics heatmaps: records where visitors click, loaded by analytics.js when data-heatmaps="true"
(function () {
  if (window.__betterlytics_heatmap__) {
    return;
  }
  var config = window.__betterlytics_heatmap_config__;
  if (
    !config ||
    !config.siteId ||
    !config.serverUrl ||
    !config.normalize ||
    !config.documentHeight
  ) {
    return;
  }

  var endpoint;
  try {
    endpoint = new URL(config.serverUrl).origin + "/heatmap/clicks";
  } catch (e) {
    return;
  }

  // The backend refuses batches over 200 clicks or 64 KiB
  var MAX_BATCH_CLICKS = 200;
  var MAX_BATCH_BYTES = 56 * 1024;
  var MAX_CLICKS_PER_PAGE_VIEW = 300;
  var MAX_SELECTOR_CHARS = 500;
  var MAX_PAGE_WIDTH = 16384;
  var MAX_PAGE_HEIGHT = 1000000;
  // Pending clicks are sent within 30 seconds, so a crashed or killed tab loses little
  var MAX_PENDING_MS = 30 * 1000;
  // Positions leave the browser on a grid: x in 1% steps of the layout width, y in 16 px rows,
  // the page height in 100 px steps and the spot inside the element in 5% steps
  var ROW_PX = 16;
  var PAGE_HEIGHT_STEP_PX = 100;
  var OFFSET_STEPS = 20;

  // React useId output (":r1:", "«r1»", "_r_1_") changes between page loads, also inside
  // library ids such as Radix's "radix-_r_v_-trigger-exit"
  var GENERATED_ID = /[:«»]|_r_[0-9a-z]+_/i;
  // The generated part alone, so the fixed text around it ("radix-", "-trigger-exit") is kept
  var GENERATED_PART = /:[0-9a-z_]*:|«[0-9a-z_]*»|_r_[0-9a-z]+_/gi;

  var encoder = new TextEncoder();
  var collecting = config.sampled === true;
  var clicksTaken = 0;
  var batch = null;
  var pendingTimer = null;

  // Same page path as pageviews; the query string and hash are dropped when stored anyway
  function currentPage() {
    var url = new URL(config.normalize(window.location.href));
    return url.origin + url.pathname;
  }

  function matchesOnce(selector) {
    try {
      return document.querySelectorAll(selector).length === 1;
    } catch (e) {
      return false;
    }
  }

  // Position among same-tag siblings, only when another sibling also matches the part, so
  // adding an unrelated sibling (a logged-in nav link) doesn't change the selector
  function positionIfShared(el, part) {
    var parent = el.parentElement;
    if (!parent) return "";
    var shared = false;
    var count = 0;
    var position = 0;
    for (var sib = parent.firstElementChild; sib; sib = sib.nextElementSibling) {
      if (sib.tagName !== el.tagName) continue;
      count++;
      if (sib === el) position = count;
      else if (!shared && sib.matches(part)) shared = true;
    }
    return shared ? ":nth-of-type(" + position + ")" : "";
  }

  function classesOf(el) {
    return (el.getAttribute("class") || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(function (c) {
        return "." + CSS.escape(c);
      })
      .join("");
  }

  // An id that stays the same between page loads. Of a generated id only the fixed text around
  // the generated part is used, such as the start and end of "radix-«r1»-trigger-pages".
  function idPart(el) {
    var id = el.getAttribute("id");
    if (!id) return "";
    var tag = CSS.escape(el.tagName.toLowerCase());
    if (!GENERATED_ID.test(id)) return tag + "#" + CSS.escape(id);
    var pieces = id.split(GENERATED_PART);
    var prefix = pieces[0];
    var suffix = pieces[pieces.length - 1];
    if (pieces.length < 2 || !/[a-z]/i.test(suffix)) return "";
    return (
      tag +
      (prefix ? '[id^="' + CSS.escape(prefix) + '"]' : "") +
      '[id$="' + CSS.escape(suffix) + '"]'
    );
  }

  function partFor(el, withClasses) {
    var base = CSS.escape(el.tagName.toLowerCase()) + (withClasses ? classesOf(el) : "");
    return base + positionIfShared(el, base);
  }

  // Walks up until the selector matches only the target, then takes in the next ancestor too, which
  // often keeps a look-alike that renders later (the same kind of card further down) from matching
  // as well. Gives up at the length cap. That ancestor is never the body: there is only one, and its
  // classes change with themes and open dialogs. The page itself (html, body) keeps one part.
  function chainFor(target, withClasses) {
    var parts = [];
    for (var el = target; el && el.nodeType === 1; el = el.parentElement) {
      var anchor = idPart(el);
      if (anchor) {
        var withId = [anchor].concat(parts).join(" > ");
        if (withId.length <= MAX_SELECTOR_CHARS && matchesOnce(withId)) {
          return withId;
        }
      }
      parts.unshift(partFor(el, withClasses));
      var selector = parts.join(" > ");
      if (selector.length > MAX_SELECTOR_CHARS) return "";
      if (matchesOnce(selector)) {
        var parent = el.parentElement;
        if (!parent || parent === document.body || parent === document.documentElement) {
          return selector;
        }
        var longer = (idPart(parent) || partFor(parent, withClasses)) + " > " + selector;
        return longer.length <= MAX_SELECTOR_CHARS ? longer : selector;
      }
    }
    return "";
  }

  // Classes read better, but long class names can use up the cap before the chain is unique.
  // The backend accepts only the shapes built here, so change backend/src/heatmap/selector.rs too.
  function selectorFor(target) {
    return chainFor(target, true) || chainFor(target, false);
  }

  function isFixed(el) {
    for (; el && el.nodeType === 1; el = el.parentElement) {
      var position = window.getComputedStyle(el).position;
      if (position === "fixed" || position === "sticky") return true;
    }
    return false;
  }

  // The width CSS breakpoints see, scrollbar included, which the device is bucketed by. On phones
  // pinch zoom moves innerWidth away from the layout both ways, so a wider innerWidth only counts
  // when a media query confirms it.
  function windowWidthFor(layoutWidth) {
    var inner = window.innerWidth || 0;
    if (inner <= layoutWidth) return layoutWidth;
    try {
      if (!window.matchMedia("(min-width: " + (inner - 1) + "px)").matches) return layoutWidth;
    } catch (e) {
      return layoutWidth;
    }
    return Math.min(MAX_PAGE_WIDTH, inner);
  }

  // Sent in place of the visitor's widths, with x as a share of it. Each sits inside the backend's
  // range for its device, so older backends bucket it alike, and 1% of each is a whole pixel. The
  // backend stores the same widths (backend/src/heatmap/mod.rs).
  function deviceWidth(windowWidth) {
    if (windowWidth <= 575) return 400;
    if (windowWidth <= 991) return 800;
    return 1600;
  }

  function fraction(offset, size) {
    if (!(size > 0)) return 0.5;
    return Math.round(Math.min(1, Math.max(0, offset / size)) * OFFSET_STEPS) / OFFSET_STEPS;
  }

  function flush() {
    clearTimeout(pendingTimer);
    pendingTimer = null;
    var b = batch;
    batch = null;
    if (!b || b.clicks.length === 0) return;
    fetch(endpoint, {
      method: "POST",
      keepalive: true,
      credentials: "omit",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        site_id: config.siteId,
        url: b.url,
        viewport_width: b.width,
        // Only when clicks landed past the layout width, which the backend drops without it
        document_width: b.pageWidth > b.width ? b.pageWidth : undefined,
        document_height: Math.ceil(b.documentHeight / PAGE_HEIGHT_STEP_PX) * PAGE_HEIGHT_STEP_PX,
        clicks: b.clicks,
      }),
    }).catch(function () {});
  }

  function recordClick(event) {
    if (!collecting || clicksTaken >= MAX_CLICKS_PER_PAGE_VIEW) return;
    // Keyboard and scripted clicks have no pointer position
    if (!event.isTrusted || event.detail === 0) return;
    var target = event.target;
    if (target && target.nodeType !== 1) target = target.parentElement;
    if (!target || !target.getBoundingClientRect) return;

    var root = document.documentElement;
    var layoutWidth = root.clientWidth || window.innerWidth || 0;
    if (layoutWidth < 1 || layoutWidth > MAX_PAGE_WIDTH) return;
    var width = deviceWidth(windowWidthFor(layoutWidth));

    // Measured from the document's top left corner. On RTL pages horizontal overflow
    // extends left of the root box, so it is added back.
    var origin = root.getBoundingClientRect();
    var rtlOverflow =
      window.getComputedStyle(root).direction === "rtl"
        ? root.scrollWidth - root.clientWidth
        : 0;
    var pageX = Math.round(event.clientX - origin.left + rtlOverflow);
    var pageY = Math.round(event.clientY - origin.top);
    var x = Math.round((pageX * 100) / layoutWidth) * (width / 100);
    if (pageX < 0 || pageY < 0 || x > MAX_PAGE_WIDTH || pageY > MAX_PAGE_HEIGHT) {
      return;
    }

    var selector = selectorFor(target);
    if (!selector) return;
    var rect = target.getBoundingClientRect();
    var click = {
      page_x: x,
      page_y: Math.floor(pageY / ROW_PX) * ROW_PX,
      selector: selector,
      offset_x: fraction(event.clientX - rect.left, rect.width),
      offset_y: fraction(event.clientY - rect.top, rect.height),
      fixed: isFixed(target),
    };

    var page = currentPage();
    if (batch && (batch.url !== page || batch.width !== width)) {
      flush();
    }
    if (!batch) {
      batch = {
        url: page,
        width: width,
        pageWidth: width,
        documentHeight: 1,
        clicks: [],
        bytes: 0,
      };
      pendingTimer = setTimeout(flush, MAX_PENDING_MS);
    }
    batch.pageWidth = Math.max(batch.pageWidth, x);
    batch.documentHeight = Math.min(
      MAX_PAGE_HEIGHT,
      Math.max(batch.documentHeight, config.documentHeight(), pageY),
    );
    batch.clicks.push(click);
    batch.bytes += encoder.encode(JSON.stringify(click)).byteLength + 16;
    clicksTaken++;

    if (batch.clicks.length >= MAX_BATCH_CLICKS || batch.bytes >= MAX_BATCH_BYTES) {
      flush();
    }
  }

  function safeRecordClick(event) {
    try {
      recordClick(event);
    } catch (e) {
      // Collection must never break the page's own click handling
    }
  }

  window.__betterlytics_heatmap__ = {
    // Called by analytics.js on every client-side page view
    pageview: function (sampled) {
      flush();
      collecting = sampled === true;
      clicksTaken = 0;
    },
  };

  document.addEventListener("click", safeRecordClick, true);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush();
  });
  window.addEventListener("pagehide", flush);
})();
