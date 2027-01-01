import type { ChangelogEntryData } from '@/entities/system/changelog.entities';

const v170ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.7.0',
    releasedAt: '2027-01-01',
    title: 'Stats API & Updated MCP Queries',
    summary:
      'You can now read your analytics from your own scripts with the Stats API. The MCP query tools run on the same engine, so some MCP numbers change and a few queries now return an error.',
  },
  sections: [
    {
      id: 'v170-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: [
            "The Stats API lets your own scripts and tools read a dashboard's analytics. It's included in the Plus, Business and Enterprise plans.",
            'Create and revoke API keys from the new API tab in your dashboard settings.',
            'MCP queries can now group data by minute, week, month and year, and custom ranges can be up to 5 years long.',
          ],
        },
      ],
    },
    {
      id: 'v170-mcp-changes',
      title: 'Changes to MCP Queries',
      blocks: [
        {
          type: 'list',
          items: [
            'If you have saved prompts or reports that use MCP, check them: some of their numbers will change. The old field names still work, apart from the two listed below.',
            'Filtering by channel, referrer or campaign now counts every pageview of the matching sessions, so pageviews can be much higher than before.',
            'A breakdown by channel now counts each session under the channel that brought it, so clicks inside your site no longer count as their own channel.',
            'Filtering out a page now leaves out every session that visited it when you count visitors. Filtering on a page in query_sessions now counts only the pageviews of that page.',
            'The range 1y now covers the 365 full days before today.',
            'Dates use the time zone you ask for instead of UTC, numbers are no longer rounded, and rates without data are empty instead of 0.',
            'These queries now return an error that says what to change: pageviews by channel or entry page, scroll depth or time on page without a page, a time series sorted newest first, hourly data for more than 7 days, and dates sent together with a preset range.',
            'The fields event_type and referrer_search_term have been removed.',
            'MCP is now limited to 600 requests per hour for each dashboard.',
          ],
        },
      ],
    },
  ],
};

const v170ChangelogModalEn: ChangelogEntryData = {
  metadata: v170ChangelogEntryEn.metadata,
  sections: [
    {
      id: 'v170-modal-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: [
            "The Stats API lets your own scripts and tools read a dashboard's analytics. It's included in the Plus, Business and Enterprise plans.",
            'Create and revoke API keys from the new API tab in your dashboard settings.',
            'MCP queries can now group data by minute, week, month and year, and custom ranges can be up to 5 years long.',
          ],
        },
      ],
    },
    {
      id: 'v170-modal-mcp-changes',
      title: 'Changes to MCP Queries',
      blocks: [
        {
          type: 'list',
          items: [
            'Some MCP numbers change, so check your saved prompts and reports.',
            'Filtering by channel, referrer or campaign now counts every pageview of the matching sessions.',
            'Some queries, such as pageviews by channel, now return an error that says what to change. See the changelog for the full list.',
          ],
        },
      ],
    },
  ],
};

const v161ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.6.1',
    releasedAt: '2026-12-12',
    title: 'Yearly Billing & a More Detailed World Map',
    summary:
      'Plus and Business plans can now be billed yearly with 2 months free. This release also brings dozens of missing countries and territories to the world map, shows country names in the country filter and fixes a couple of smaller issues.',
  },
  sections: [
    {
      id: 'v161-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: ['Plus and Business plans can now be billed yearly, with 2 months free.'],
        },
      ],
    },
    {
      id: 'v161-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'The world map has been redrawn in more detail and now includes dozens of countries and territories that were missing, such as Hong Kong, Singapore and many island nations.',
            'The country filter now shows country names and flags instead of country codes, and you can search for a country by its name.',
            'Heatmaps now store less detail about each click.',
            'Various usability improvements across the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v161-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Usage alert emails now follow your new event limit after a plan change.',
            "Visits from in-app browsers on iOS now show the Safari icon instead of Chrome, and TikTok's in-app browser has its own icon.",
          ],
        },
      ],
    },
    {
      id: 'v161-security',
      title: 'Security',
      blocks: [
        {
          type: 'list',
          items: ['General security and dependency updates to keep Betterlytics stable and secure.'],
        },
      ],
    },
  ],
};

const v161ChangelogModalEn: ChangelogEntryData = {
  metadata: v161ChangelogEntryEn.metadata,
  sections: [
    {
      id: 'v161-modal-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: ['Plus and Business plans can now be billed yearly, with 2 months free.'],
        },
      ],
    },
    {
      id: 'v161-modal-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'The world map includes dozens of countries and territories that were missing.',
            'The country filter shows country names and flags instead of codes.',
            'Heatmaps now store less detail about each click.',
            'Various usability improvements across the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v161-modal-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Usage alerts follow your new event limit after a plan change.',
            'In-app browsers on iOS show the Safari icon instead of Chrome.',
          ],
        },
      ],
    },
    {
      id: 'v161-modal-security',
      title: 'Security',
      blocks: [
        {
          type: 'list',
          items: ['General security and dependency updates to keep Betterlytics stable and secure.'],
        },
      ],
    },
  ],
};

const v160ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.6.0',
    releasedAt: '2026-11-29',
    title: 'Click Heatmaps & MCP Sign-In',
    summary:
      'Betterlytics now has heatmaps that show where visitors click on each page, and MCP clients like Claude and Cursor can connect just by signing in. This release also turns MCP tokens into personal access tokens that any member can create.',
  },
  sections: [
    {
      id: 'v160-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: [
            'Heatmaps are here. See where visitors click on each page, on desktop, tablet and mobile.',
            'Heatmaps are drawn over a capture of the page that you take right from the dashboard, and you can switch between earlier captures.',
            "Heatmaps are opt-in, and clicks aren't linked to individual visitors or sessions.",
            'Connect Claude, Cursor and other MCP clients to Betterlytics just by signing in, and choose which dashboards they can read.',
            'Manage your MCP connections from the new MCP tab in your user settings.',
          ],
        },
      ],
    },
    {
      id: 'v160-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'MCP tokens are now personal access tokens, and any member, viewers included, can create one in their user settings. Each token only reads what its creator can see.',
            'You can change which dashboards a token reads without replacing it.',
            'Existing MCP tokens now belong to the member who created them, and stop working if that member has left the dashboard.',
            'Owners and admins can turn off MCP access for a dashboard and see every connection and token that can read it.',
          ],
        },
      ],
    },
  ],
};

const v160ChangelogModalEn: ChangelogEntryData = {
  metadata: v160ChangelogEntryEn.metadata,
  sections: [
    {
      id: 'v160-modal-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: [
            'Heatmaps are here. See where visitors click on each page, on desktop, tablet and mobile.',
            'Heatmaps are drawn over a capture of the page that you take right from the dashboard, and you can switch between earlier captures.',
            "Heatmaps are opt-in, and clicks aren't linked to individual visitors or sessions.",
            'Connect Claude, Cursor and other MCP clients to Betterlytics just by signing in, and choose which dashboards they can read.',
            'Manage your MCP connections from the new MCP tab in your user settings.',
          ],
        },
      ],
    },
    {
      id: 'v160-modal-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'MCP tokens are now personal access tokens, and any member, viewers included, can create one in their user settings. Each token only reads what its creator can see.',
            'You can change which dashboards a token reads without replacing it.',
            'Existing MCP tokens now belong to the member who created them, and stop working if that member has left the dashboard.',
            'Owners and admins can turn off MCP access for a dashboard and see every connection and token that can read it.',
          ],
        },
      ],
    },
  ],
};

const v154ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.4',
    releasedAt: '2026-11-25',
    title: 'Cleaner Data & Map Fixes',
    summary:
      'Fewer bot visits make it into your stats, and invalid custom event properties are handled better. This release also simplifies session replay consent withdrawal and fixes issues with the world map and the referrers summary.',
  },
  sections: [
    {
      id: 'v154-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'The bot filter now catches more automated visits.',
            'Invalid custom event properties are now handled better.',
            'When a visitor withdraws session replay consent, recording now stops immediately, including in other open tabs.',
            'Deleting a dashboard now frees up its status page addresses and custom domains.',
            'Various usability improvements across the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v154-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Fixed an issue where countries with visitors could sometimes show up black on the world map.',
            'The referrers summary no longer counts the same session more than once.',
          ],
        },
      ],
    },
    {
      id: 'v154-security',
      title: 'Security',
      blocks: [
        {
          type: 'list',
          items: ['General security and dependency updates to keep Betterlytics stable and secure.'],
        },
      ],
    },
  ],
};

const v154ChangelogModalEn: ChangelogEntryData = {
  metadata: v154ChangelogEntryEn.metadata,
  sections: [
    {
      id: 'v154-modal-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'The bot filter now catches more automated visits.',
            'Invalid custom event properties are now handled better.',
            'When a visitor withdraws session replay consent, recording now stops immediately, including in other open tabs.',
            'Deleting a dashboard now frees up its status page addresses and custom domains.',
            'Various usability improvements across the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v154-modal-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Fixed an issue where countries with visitors could sometimes show up black on the world map.',
            'The referrers summary no longer counts the same session more than once.',
          ],
        },
      ],
    },
    {
      id: 'v154-modal-security',
      title: 'Security',
      blocks: [
        {
          type: 'list',
          items: ['General security and dependency updates to keep Betterlytics stable and secure.'],
        },
      ],
    },
  ],
};

const v153ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.3',
    releasedAt: '2026-11-08',
    title: 'Monitoring Improvements & Map Polish',
    summary:
      'The sidebar now shows when a monitor is down, and uptime percentages are more accurate and match everywhere you see them. This release also blocks a wave of referral spam, polishes the geography map and fixes a handful of issues in monitoring and the referrers report.',
  },
  sections: [
    {
      id: 'v153-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'The Monitoring item in the sidebar now shows a red dot while any of your monitors is down.',
            'Time when a monitor was not being checked no longer counts as uptime or downtime.',
            "Deleting a monitor now warns you when it's used on a status page.",
            'Improved the reliability of uptime checks.',
            'The bot filter now blocks a wave of referral spam that showed up as fake visits in your referrers.',
            'Popups and filters on the geography map no longer get hidden behind other parts of the page.',
            'Various usability improvements across the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v153-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Fixed an issue where uptime percentages could differ slightly from place to place.',
            'Visitors from Svalbard are now correctly counted as Norway.',
            'The alert settings on a monitor now properly show who email alerts are sent to.',
            'Referrer source filters now correctly show the category name, such as "AI" or "Search".',
            'Unknown rows in the referrers table no longer show the comparison value that belongs to Direct traffic.',
          ],
        },
      ],
    },
  ],
};

const v153ChangelogModalEn: ChangelogEntryData = {
  metadata: v153ChangelogEntryEn.metadata,
  sections: [
    {
      id: 'v153-modal-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'A red dot in the sidebar shows when a monitor is down.',
            'Uptime no longer counts time when a monitor was not being checked.',
            "Deleting a monitor warns you when it's used on a status page.",
            'More reliable uptime checks.',
            'Blocked a wave of referral spam.',
            'Geography map popups and filters no longer get hidden.',
            'Various usability improvements across the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v153-modal-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Uptime percentages now match everywhere.',
            'Svalbard visitors are correctly counted as Norway.',
            'Monitor alert settings show the right email recipient.',
            'Referrer source filters show the right category name.',
            'Unknown referrers no longer show the Direct comparison value.',
          ],
        },
      ],
    },
  ],
};

const v152ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.2',
    releasedAt: '2026-10-28',
    title: 'AI Traffic & Rage Click Detection',
    summary:
      'Visits from AI assistants like ChatGPT and Claude now have their own traffic category, and session replay can detect rage clicks to help you find frustrated visitors. This release also brings smarter filter suggestions, a new MCP tool for session metrics, clearer SSL alerts and a round of timezone fixes.',
  },
  sections: [
    {
      id: 'v152-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: [
            'Visits from AI assistants such as ChatGPT, Claude, Gemini, Perplexity and Copilot have now been moved into their own AI category.',
            'Session replay now detects rage clicks, when a visitor clicks the same spot again and again in quick succession.',
            'Annotations on the overview chart can now be hidden and shown.',
            'Status pages can now use a transparent header that blends into the page.',
            'A new MCP tool lets your AI assistant report on bounce rate, visit duration, pages per session, and landing and exit pages, split by device, location, referrer or campaign.',
          ],
        },
      ],
    },
    {
      id: 'v152-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'Filter suggestions now list the most common values first and show up to 200 values.',
            'Session replays no longer store the query string or # fragment of page URLs.',
            'Session replay now records more reliably when visitors move quickly between pages.',
            'The replay player has refreshed visuals, including a new cursor and click animations.',
            'When a monitor fails because of an SSL certificate problem, its alerts and incidents now name the exact problem.',
            "After signing in, you're taken back to the page you were trying to open.",
            'Various usability improvements across the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v152-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Charts now follow your selected timezone more consistently.',
            'Filters now treat % and _ as regular characters. Previously they could act as hidden wildcards and match more than you typed. Use * for wildcard matching.',
            'With console error capture turned on, errors logged with console.error now show their real message and stack trace instead of {}.',
          ],
        },
      ],
    },
  ],
};

const v152ChangelogModalEn: ChangelogEntryData = {
  metadata: v152ChangelogEntryEn.metadata,
  sections: [
    {
      id: 'v152-modal-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: [
            'Visits from AI assistants now have their own AI category.',
            'Session replay now detects rage clicks.',
            'Show or hide annotations on the overview chart.',
            'Status pages can use a transparent header.',
            'A new MCP tool for session metrics like bounce rate and visit duration.',
          ],
        },
      ],
    },
    {
      id: 'v152-modal-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'Filter suggestions list the most common values first.',
            'Session replays no longer store URL query strings or fragments.',
            'Session replay records more reliably during fast page navigation.',
            'Refreshed replay player visuals.',
            'SSL alerts now name the exact certificate problem.',
            'Signing in takes you back to the page you were trying to open.',
            'Various usability improvements across the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v152-modal-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Charts follow your selected timezone more consistently.',
            'Filters treat % and _ as regular characters.',
            'Captured console errors show their real message and stack trace.',
          ],
        },
      ],
    },
  ],
};

const v151ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.1',
    releasedAt: '2026-10-18',
    title: 'Security Updates & Usability Improvements',
    summary:
      'This release tightens security around team invitations, MCP tokens, uptime monitors and webhooks. It also brings a handful of usability improvements and fixes across the dashboard and session replay.',
  },
  sections: [
    {
      id: 'v151-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'The change password dialog now shows the password rules as a live checklist while you type.',
            'Various small usability improvements, including browser and operating system icons that load instantly, a clear "Monitor not found" page, a check that every monitor has at least one accepted status code, and missing translations.',
          ],
        },
      ],
    },
    {
      id: 'v151-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Switching dashboards while viewing a monitor, status page or error no longer lands on an error page.',
            'Session replay now records correctly on sites that also run other analytics scripts.',
            'An expired invitation no longer prevents inviting the same person again.',
            'Sign-in errors are now clearer and tell you what went wrong.',
          ],
        },
      ],
    },
    {
      id: 'v151-security',
      title: 'Security',
      blocks: [
        {
          type: 'list',
          items: [
            'Creating and deleting MCP tokens is now limited to dashboard owners and admins.',
            'Team invitations are more secure. Invite links for pending invitations are only shown to members who can invite, and invitations are only matched to your account once your email address is verified.',
            'Uptime monitors and webhooks can no longer reach private, internal or cloud metadata addresses.',
            'Security fixes to sign-in and email verification.',
          ],
        },
      ],
    },
  ],
};

const v151ChangelogModalEn: ChangelogEntryData = {
  metadata: v151ChangelogEntryEn.metadata,
  sections: [
    {
      id: 'v151-modal-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'The change password dialog shows the password rules as you type.',
            'Various small usability improvements across the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v151-modal-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Switching dashboards from a monitor, status page or error no longer lands on an error page.',
            'Session replay records correctly on sites that also run other analytics scripts.',
            'Expired invitations no longer block re-inviting the same person.',
            'Clearer sign-in error messages.',
          ],
        },
      ],
    },
    {
      id: 'v151-modal-security',
      title: 'Security',
      blocks: [
        {
          type: 'list',
          items: [
            'MCP tokens can only be created and deleted by owners and admins.',
            'Security improvements to team invitations, sign-in, monitors and webhooks.',
          ],
        },
      ],
    },
  ],
};

const v150ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.0',
    releasedAt: '2026-09-27',
    title: '2FA Backup Codes & Faster, More Reliable Session Replay',
    summary:
      'Two-factor authentication now comes with backup codes, and session replay is lighter on your website, more reliable, and quicker to load. You can also now choose the timezone your dashboards are shown in.',
  },
  sections: [
    {
      id: 'v150-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: [
            'Two-factor authentication now comes with one-time backup codes, so you can still sign in if you lose your authenticator app.',
            'Choose the timezone your dashboards are shown in under Settings > Preferences. Auto-detect remains the default.',
          ],
        },
      ],
    },
    {
      id: 'v150-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'Session replay has been optimized and now has a smaller impact on your website.',
            'Session replay is much more reliable at capturing the last few seconds before a visitor leaves the page.',
            'Session replays now load faster in the dashboard, and playback starts sooner.',
            'Minor usability improvements across the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v150-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Fixed an issue where the dashboard would not load in the rare case that a browser did not report a timezone.',
          ],
        },
      ],
    },
  ],
};

const v150ChangelogModalEn: ChangelogEntryData = {
  metadata: v150ChangelogEntryEn.metadata,
  sections: [
    {
      id: 'v150-modal-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: [
            'Two-factor authentication now comes with one-time backup codes.',
            'Choose the timezone your dashboards are shown in under Settings > Preferences.',
          ],
        },
      ],
    },
    {
      id: 'v150-modal-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'Session replay has a smaller impact on your website.',
            'Session replay reliably captures the last few seconds before a visitor leaves.',
            'Session replays load and start playing faster.',
            'Minor usability improvements across the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v150-modal-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: ['The dashboard no longer fails to load when a browser does not report a timezone.'],
        },
      ],
    },
  ],
};

const v149ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.9',
    releasedAt: '2026-09-06',
    title: 'Stronger Bot Filtering & Security Updates',
    summary:
      'The second wave of our bot filtering rules is now live, removing crawlers and scraper traffic that previously counted as visitors. This release also brings major security updates to authentication, along with a handful of usability improvements and fixes across filters, funnels, and team invitations.',
  },
  sections: [
    {
      id: 'v149-bot-filtering',
      title: 'Stronger Bot Filtering',
      blocks: [
        {
          type: 'text',
          body: 'In our previous release we put a large set of new bot detection rules into observation mode, flagging suspected traffic without touching your numbers. After four weeks of measuring them against real traffic, the rules that proved to catch only bots are now enforced.',
        },
        {
          type: 'text',
          body: 'This wave removes a group of named crawlers, along with scraper fleets running through residential proxies that many sites saw as unexplained visits from Vietnam, Brazil, and Singapore. Only rules that showed no real visitor interaction across thousands of sessions were promoted, and the remaining rules continue observing for future waves.',
        },
      ],
    },
    {
      id: 'v149-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: [
            'Clicking into your data to apply a filter now shows a notice of exactly what changed, and lets you undo it.',
            'Team invitations now come with a shareable link, so you can invite people over any channel instead of relying on email.',
          ],
        },
      ],
    },
    {
      id: 'v149-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'Browser, operating system, and device icons now appear in the filter dropdown, applied filter chips, and funnel step labels.',
            'Various small design and usability improvements across filters and the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v149-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Editing a funnel could reorder its steps on save, silently changing both the displayed steps and the conversion numbers. Step order is now preserved.',
            'Signed-in users no longer briefly see the Sign in and Get started buttons while a page loads.',
            'The loading bar at the top of the page no longer runs forever after opening an external link in a new tab or clicking an email or phone link.',
          ],
        },
      ],
    },
    {
      id: 'v149-security',
      title: 'Security',
      blocks: [
        {
          type: 'list',
          items: [
            'Major security updates to authentication and account handling, keeping your account and data safe and secure.',
          ],
        },
      ],
    },
  ],
};

const v149ChangelogModalEn: ChangelogEntryData = {
  metadata: v149ChangelogEntryEn.metadata,
  sections: [
    {
      id: 'v149-modal-bot-filtering',
      title: 'Stronger Bot Filtering',
      blocks: [
        {
          type: 'list',
          items: [
            'The second wave of bot filtering rules is now enforced, removing named crawlers and residential-proxy scraper fleets that previously counted as visitors, including the unexplained traffic many sites saw from Vietnam, Brazil, and Singapore.',
          ],
        },
      ],
    },
    {
      id: 'v149-modal-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: [
            'Applying a filter by clicking into your data now shows what changed and lets you undo it.',
            'Team invitations now come with a shareable link.',
          ],
        },
      ],
    },
    {
      id: 'v149-modal-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'Browser, operating system, and device icons now appear across the filter bar and in funnel step labels.',
            'Various small design and usability improvements across the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v149-modal-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Funnel steps keep their order when a funnel is edited.',
            'Signed-in users no longer briefly see signed-out buttons in the top bar while a page loads.',
            'The loading bar no longer runs forever after opening an external link in a new tab.',
          ],
        },
      ],
    },
    {
      id: 'v149-modal-security',
      title: 'Security',
      blocks: [
        {
          type: 'list',
          items: ['Major security updates to authentication and account handling.'],
        },
      ],
    },
  ],
};

const v148ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.8',
    releasedAt: '2026-08-16',
    title: 'Modernized Authentication',
    summary:
      'Betterlytics now runs on a new, actively maintained system for accounts and signing in, with ongoing security updates. Everything works as before, though two-factor authentication needs to be set up again.',
  },
  sections: [
    {
      id: 'v148-authentication',
      title: 'Modernized Authentication',
      blocks: [
        {
          type: 'text',
          body: 'We have moved the system that handles your account, your sessions, and signing in onto a modern, actively developed foundation that receives ongoing security updates. Email and password sign-in, Google and GitHub sign-in, and two-factor authentication all continue to work, and your password, dashboards, team members, and data are unchanged.',
        },
        {
          type: 'list',
          items: [
            'Two-factor authentication needs to be set up again. Existing setups could not be carried over to the new system, and everyone affected has been emailed.',
            'To re-enable it, open Settings from your avatar menu and go to Account security. Your authenticator app will get a new QR code, and you can delete the old Betterlytics entry.',
            'You may have been signed out once as the change rolled out. That was the switch itself, not a problem with your account.',
          ],
        },
      ],
    },
    {
      id: 'v148-security',
      title: 'Security',
      blocks: [
        {
          type: 'list',
          items: [
            'Enabling two-factor authentication now confirms your account password before showing the QR code.',
            'Disabling two-factor authentication now asks for your account password instead of a code from your authenticator app.',
          ],
        },
      ],
    },
    {
      id: 'v148-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'Signed-in pages now do less work verifying your session, making the dashboard feel slightly quicker to move around.',
          ],
        },
      ],
    },
  ],
};

const v147ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.7',
    releasedAt: '2026-08-09',
    title: 'The Betterlytics WordPress Plugin',
    summary:
      'Our official WordPress plugin is now available: connect your site from wp-admin, without touching a single line of code. This release also brings a usage breakdown to billing settings and the first wave of a much stronger bot filter.',
  },
  sections: [
    {
      id: 'v147-wordpress',
      title: 'WordPress Plugin',
      blocks: [
        {
          type: 'text',
          body: 'Betterlytics now has an official WordPress plugin, available in the WordPress.org plugin directory. Install it from wp-admin, paste in your Site ID, enable tracking, and your analytics start filling in. There is no snippet to add to your theme, and nothing to re-apply after a theme update.',
        },
        {
          type: 'list',
          items: [
            'Page views, visitors, sessions, referrers, campaigns, devices, and geography, from the moment you turn tracking on.',
            'Outbound link clicks, Core Web Vitals, and click tracking on any button or link, each behind a single toggle.',
            'A setup guide right inside wp-admin that walks you through connecting your site.',
            'Every setting is also manageable from WP-CLI, for sites deployed from a pipeline.',
          ],
        },
        {
          type: 'text',
          body: 'A few capabilities are configured on the tracking script itself and are not exposed by the plugin yet, including session replay, error tracking, dynamic URL grouping, and global properties. For now, those still require installing the tracking script manually. Our documentation has a dedicated WordPress section covering setup, every setting, and what the plugin does and does not track.',
        },
      ],
    },
    {
      id: 'v147-bot-filtering',
      title: 'Stronger Bot Filtering',
      blocks: [
        {
          type: 'text',
          body: 'Automated traffic is one of the biggest sources of misleading analytics, so we have rebuilt how Betterlytics recognizes it. The first wave of new detection rules is now live and filters out more bots, crawlers, and referrer spam before they ever reach your reports.',
        },
        {
          type: 'text',
          body: 'Alongside it, a much larger set of rules runs in observation mode: they flag suspected bot traffic without affecting your numbers, so we can measure each rule against real traffic before it starts filtering. Expect further waves as rules prove themselves, each one making your data a little cleaner.',
        },
      ],
    },
    {
      id: 'v147-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: [
            'Billing settings now include a usage breakdown, showing exactly which event types make up your monthly quota, and how much each of your sites contributes.',
            'The breakdown also makes clear which events are free: time on page and scroll depth are tracked as separate events but never count toward your quota.',
          ],
        },
      ],
    },
    {
      id: 'v147-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'Our event pipeline is now more resilient during deployments and infrastructure disruptions, so your data keeps arriving reliably.',
            'Various small design and usability improvements across the dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v147-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Following an old dashboard link no longer ends in a redirect loop. It now takes you to your list of dashboards.',
          ],
        },
      ],
    },
    {
      id: 'v147-security',
      title: 'Security',
      blocks: [
        {
          type: 'list',
          items: [
            'Hardened event ingestion against malformed and malicious data, alongside general security updates to keep Betterlytics stable and secure.',
          ],
        },
      ],
    },
  ],
};

const v146ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.6',
    releasedAt: '2026-08-02',
    title: 'Custom Event Property Filters & a Richer Events Page',
    summary:
      'Filter your analytics by any custom event property, explore your full event catalog with search and sorting, and connect your uptime monitors and status pages to your AI assistants.',
  },
  sections: [
    {
      id: 'v146-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: [
            'You can now filter and segment any report by the properties you send with your custom events.',
            'The Events page now shows your complete event list with search and sorting.',
            'New browser version and OS version filters.',
            'Uptime monitoring, status pages, and Global Properties are now available through the MCP server.',
            'MCP tokens can now be given an expiry when you create them.',
          ],
        },
      ],
    },
    {
      id: 'v146-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            "Filters that don't apply to a page are now shown as unavailable, instead of silently returning no data.",
            'The wildcard "*" can now be used on its own to filter by whether a field has any value at all.',
            'Referrer domains in the Traffic Sources section on the overview page are now clickable to filter.',
            'Various small design and usability improvements across filters, the events page, and the event log.',
          ],
        },
      ],
    },
    {
      id: 'v146-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: [
            'Filter values now match case-insensitively everywhere, so lowercase values no longer show empty geography and device cards.',
            '"is not" filters no longer silently do nothing on pages that report on sessions.',
            'Clicking a city or region now filters by the full location hierarchy, so cities with the same name are no longer merged.',
            'Fixed an issue where uptime monitor check intervals above 1 hour would not save.',
            'An invalid filter in a shared URL no longer clears your entire filter set.',
          ],
        },
      ],
    },
    {
      id: 'v146-security',
      title: 'Security',
      blocks: [
        {
          type: 'list',
          items: ['General security updates to keep Betterlytics stable and secure.'],
        },
      ],
    },
  ],
};

const v145ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.5',
    releasedAt: '2026-07-19',
    title: 'Public Status Pages',
    summary:
      'Share your uptime with the world. Build a branded public status page on top of your uptime monitors, complete with uptime history, incident communication, and support for your own custom domain.',
  },
  sections: [
    {
      id: 'v145-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'text',
          body: 'You can now create public status pages. Built directly on top of your uptime monitors, a status page gives your users an always-up-to-date view of your services: current status, uptime history per monitor, and a timeline of incidents.',
        },
        {
          type: 'list',
          items: [
            'Design your page in a studio with a live preview: choose which monitors to show and in what order, and give them public display names.',
            'Brand it with your logo, favicon, accent color, and theme.',
            'Publish on a Betterlytics URL of your choice, or serve the page from your own custom domain.',
            'Keep your users informed during downtime with incident updates, and get suggested incidents when your monitors detect an outage.',
          ],
        },
      ],
    },
    {
      id: 'v145-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'Funnel steps now highlight filters with empty values, making incomplete steps easier to spot and fix.',
            'The documentation has been refreshed with a reorganized structure, an expanded FAQ, and new guides for status pages and custom domains.',
          ],
        },
      ],
    },
    {
      id: 'v145-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: ['Fixed broken documentation links on the errors page and in the FAQ.'],
        },
      ],
    },
  ],
};

const v144ChangelogEntryEn: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.4',
    releasedAt: '2026-06-14',
    title: 'Multi-Condition Funnels, Smoother Billing & Stronger Privacy',
    summary:
      'Build more precise funnels with multiple conditions per step, now fully usable on mobile. Manage your subscription and invoices without leaving the app, and benefit from even stronger visitor privacy.',
  },
  sections: [
    {
      id: 'v144-new-features',
      title: 'New Features',
      blocks: [
        {
          type: 'list',
          items: [
            'Funnel steps now support multiple conditions. Each step can combine several filters, for example a specific page and a referrer, so you can define much more precise conversion paths.',
            'You can now create and edit funnels on mobile, with a builder that works smoothly on phones and tablets.',
            'Manage your subscription without leaving Betterlytics. You can now upgrade, downgrade, or change your plan directly in the app, with a clear preview of any prorated charges or credits before you confirm. Checkout also happens securely in the app, with no redirect to an external page.',
            'View and open your past invoices directly from your account settings.',
          ],
        },
      ],
    },
    {
      id: 'v144-privacy-security',
      title: 'Privacy & Security',
      blocks: [
        {
          type: 'list',
          items: [
            "We've further hardened how visitor data is anonymized, reinforcing our privacy-first commitment that analytics can never be tied back to individual people.",
          ],
        },
      ],
    },
    {
      id: 'v144-improvements',
      title: 'Improvements',
      blocks: [
        {
          type: 'list',
          items: [
            'Account credit for unused subscription time is now shown in your billing settings and applied automatically to future invoices.',
            'Payment issues are now clearer, with a notice when a payment is past due and a one-click way to update your payment method.',
            'The pricing page has been refreshed with a suggested event volume based on your estimated traffic and a clearer breakdown of what each plan includes.',
          ],
        },
      ],
    },
    {
      id: 'v144-fixes',
      title: 'Fixes',
      blocks: [
        {
          type: 'list',
          items: ['Fixed a brief visual flicker that could appear when closing dialogs across the app.'],
        },
      ],
    },
  ],
};

export const latestChangelogModalEn = v170ChangelogModalEn;

export const changelogEntriesEn: readonly ChangelogEntryData[] = [
  v170ChangelogEntryEn,
  v161ChangelogEntryEn,
  v160ChangelogEntryEn,
  v154ChangelogEntryEn,
  v153ChangelogEntryEn,
  v152ChangelogEntryEn,
  v151ChangelogEntryEn,
  v150ChangelogEntryEn,
  v149ChangelogEntryEn,
  v148ChangelogEntryEn,
  v147ChangelogEntryEn,
  v146ChangelogEntryEn,
  v145ChangelogEntryEn,
  v144ChangelogEntryEn,
  {
    metadata: {
      version: 'v1.4.3',
      releasedAt: '2026-05-24',
      title: 'Refreshed Account Settings & Stronger Security',
      summary:
        'A redesigned user settings dialog, new options to manage active sessions, stronger controls around two-factor authentication, plus a handful of fixes and polish.',
    },
    sections: [
      {
        id: 'v143-security',
        title: 'Security',
        blocks: [
          {
            type: 'list',
            items: [
              'You can now sign out of all other active sessions from your account settings.',
              'Disabling two-factor authentication now requires a valid TOTP code, adding an extra layer of protection against unauthorized changes.',
              'Two-factor authentication is no longer offered for accounts signed in through Google or GitHub, since the provider already handles it.',
            ],
          },
        ],
      },
      {
        id: 'v143-improvements',
        title: 'Improvements',
        blocks: [
          {
            type: 'list',
            items: [
              'The user settings dialog has been redesigned with a cleaner, more organized layout.',
              'Favicons for dashboard domains now resolve more reliably for more sites.',
              'Various small UI polish across the dashboard.',
            ],
          },
        ],
      },
      {
        id: 'v143-fixes',
        title: 'Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Fixed an issue where users without a name set on their account could not update their settings.',
              'Fixed an issue where canceling a theme change could leave the displayed theme out of sync with the saved setting.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.4.2',
      releasedAt: '2026-05-17',
      title: 'Funnel Global Properties, Outbound Link Filter & Smarter Referrer Grouping',
      summary:
        'Filter funnel steps by Global Properties, segment analytics by outbound link, and enjoy more accurate referrer classification. This release also extends default data retention and fixes a session replay loading issue.',
    },
    sections: [
      {
        id: 'v142-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'Funnels now support Global Properties. Filter funnel steps by any global property you attach to your events, just like elsewhere in the dashboard.',
              'A new outbound link filter lets you filter and segment analytics by which external URLs visitors clicked.',
            ],
          },
        ],
      },
      {
        id: 'v142-improvements',
        title: 'Improvements',
        blocks: [
          {
            type: 'list',
            items: [
              'Referrer classification is now significantly more accurate, with cleaner grouping of traffic sources throughout the dashboard.',
              'Minimum data retention has been increased from 3 months to 6 months (session replay remains at 2 months).',
              'Various small UX and accessibility polish across filters, dashboard cards, and the sign-in form.',
            ],
          },
        ],
      },
      {
        id: 'v142-fixes',
        title: 'Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Fixed an issue where session replays could fail to load their segments, leaving recordings unplayable.',
              'Ironically, fixed a bug where submitting a bug report from outside a dashboard would itself fail.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.4.1',
      releasedAt: '2026-05-05',
      title: 'Faster Pages, Active Time & Event Property Insights',
      summary:
        'This release makes the Pages report faster, improves time-on-page accuracy with active time measurement, adds Global Properties insights to the Events table on the Overview page, and fixes a few dashboard annoyances.',
    },
    sections: [
      {
        id: 'v141-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'The Events table on the Overview page now includes a Global Properties tab, making it easier to see which properties and values appear across unique visitors.',
            ],
          },
        ],
      },
      {
        id: 'v141-performance',
        title: 'Performance',
        blocks: [
          {
            type: 'list',
            items: [
              'The Pages report has been heavily optimized and should now load significantly faster, especially for larger datasets.',
            ],
          },
        ],
      },
      {
        id: 'v141-improvements',
        title: 'Improvements',
        blocks: [
          {
            type: 'list',
            items: [
              'Time on page is now based on active time instead of wall-clock time, so duration metrics better reflect how long visitors actually engaged with a page.',
              'Your selected time range is now preserved when switching between dashboards.',
              'Entry and exit page reports now focus on the metrics that fit those views. Scroll depth has been removed from both tabs, and bounce rate has also been removed from exit pages.',
            ],
          },
        ],
      },
      {
        id: 'v141-fixes',
        title: 'Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Fixed an issue where world map tooltips could stay visible after your cursor left the map.',
              'Improved timezone detection so pages load more reliably for visitors in affected environments.',
              'Fixed a Firefox issue that made certain table columns difficult to select and copy.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.4.0',
      releasedAt: '2026-04-19',
      title: 'Global Properties & Performance Improvements',
      summary:
        'Segment your analytics by any dimension you care about with the new Global Properties feature, and enjoy significantly faster dashboard load times thanks to broad performance improvements.',
    },
    sections: [
      {
        id: 'v140-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'Global Properties let you attach shared context to every event sent from your site, such as logged-in status, plan tier, or user role. This makes it easy to segment any report by these properties, for example comparing logged-in users to anonymous visitors.',
            ],
          },
        ],
      },
      {
        id: 'v140-performance',
        title: 'Performance',
        blocks: [
          {
            type: 'list',
            items: [
              'Dashboards now load significantly faster, with the biggest improvements on high-traffic sites and longer time ranges.',
              'Charts and tables now load as you scroll to them, so the data at the top of the page appears sooner instead of waiting for the entire page to finish.',
            ],
          },
        ],
      },
      {
        id: 'v140-improvements',
        title: 'Improvements',
        blocks: [
          {
            type: 'list',
            items: [
              'Session metrics are now more accurate, especially for long-lasting sessions. Session count, bounce rate, and time on site now better reflect what visitors actually did on your site.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.9',
      releasedAt: '2026-03-29',
      title: 'Client-Side Error Tracking',
      summary:
        'Betterlytics now tracks client-side errors. See every error with stack traces and breadcrumbs, track trends over time, and optionally replay the session that triggered each error.',
    },
    sections: [
      {
        id: 'v139-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'Client-side error tracking is here. Errors and console.error calls can now be captured and grouped by fingerprint, so you can see which errors affect the most users and how often they occur.',
              'Every error comes with a stack trace and a breadcrumb trail showing what the user did leading up to it. Enable session replay on error to also capture a full replay of the session.',
              'Errors are fully accessible through the MCP server, so your AI assistants can query error data and help you understand and debug what causes each error.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.8',
      releasedAt: '2026-03-22',
      title: 'City & Region Geolocation, Performance Improvements & Bug Fixes',
      summary:
        'Visitor locations are now shown at the city and region level. Large dashboards load faster thanks to performance improvements across the board. A bug causing the uptime monitoring page to fail for certain timezones has been fixed.',
    },
    sections: [
      {
        id: 'v138-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'Geolocation now includes city and region-level data, giving you a more detailed picture of where your visitors are coming from.',
            ],
          },
        ],
      },
      {
        id: 'v138-improvements',
        title: 'Improvements',
        blocks: [
          {
            type: 'list',
            items: [
              'Improved performance for large dashboards, reducing load times when working with high-traffic sites.',
            ],
          },
        ],
      },
      {
        id: 'v138-bug-fixes',
        title: 'Bug Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Fixed an issue on the uptime monitoring page that caused it to fail to load for certain timezones.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.7',
      releasedAt: '2026-03-08',
      title: 'MCP Server, Smarter Referrer Grouping & Notification Logs',
      summary:
        'Query your analytics data directly from AI agents with the new MCP server. Referrer sources are now grouped more accurately and expandable in the overview. Integrations now show a full notification delivery log, and number formatting has been improved throughout the dashboard.',
    },
    sections: [
      {
        id: 'v137-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'Added an MCP (Model Context Protocol) server, allowing you to connect your analytics data to AI assistants and agents. You can now ask your AI to pull traffic stats, explore user journeys, or analyze funnels - and combine those insights with other context like your own codebase.',
              'Integrations now include a notification delivery log, so you can see exactly which notifications were sent, when they were delivered, and whether any failed.',
            ],
          },
        ],
      },
      {
        id: 'v137-improvements',
        title: 'Improvements',
        blocks: [
          {
            type: 'list',
            items: [
              'Referrer sources in the overview table are now expandable, letting you see the breakdown behind each traffic source at a glance.',
              'Referrer grouping has been improved so that traffic from different subdomains of the same site is correctly merged under one source.',
              'Numbers throughout the dashboard are now consistently formatted according to your locale.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.6',
      releasedAt: '2026-03-01',
      title: 'Notification Integrations for Uptime Alerts & Norwegian Localization',
      summary:
        'Uptime monitoring alerts can now be delivered to Slack, Discord, Teams, Pushover, or any custom webhook. The dashboard is also now available in Norwegian, and several reliability fixes improve accuracy across the platform.',
    },
    sections: [
      {
        id: 'v136-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'Uptime monitoring alerts can now be sent to Slack, Discord, Microsoft Teams, Pushover, or any custom webhook endpoint. Configure your notification channels from the Integrations page in your dashboard settings.',
            ],
          },
        ],
      },
      {
        id: 'v136-improvements',
        title: 'Improvements',
        blocks: [
          {
            type: 'list',
            items: [
              'The dashboard is now available in Norwegian.',
              'Resolved a server-side issue that could cause instability under certain conditions, improving overall platform reliability.',
            ],
          },
        ],
      },
      {
        id: 'v136-security',
        title: 'Security',
        blocks: [
          {
            type: 'list',
            items: [
              'Upgraded core dependencies to address a recently disclosed security vulnerability, keeping your data and accounts safe.',
            ],
          },
        ],
      },
      {
        id: 'v136-fixes',
        title: 'Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Fixed pie charts that could break the dashboard layout on certain views.',
              'Fixed a sign-in accessibility issue affecting keyboard navigation and assistive technologies.',
              'Fixed a bug where the timezone could fall back to an incorrect default.',
              'Fixed an issue where the usage quota reset day could display as a negative number.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.5',
      releasedAt: '2026-02-19',
      title: 'Keyword Monitoring & Visual Refinements',
      summary:
        'Uptime monitors can now alert when expected keywords are missing from your pages, and dashboards feel smoother with animated gauges, numbers, and other visual touches.',
    },
    sections: [
      {
        id: 'v135-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'Uptime monitors can now check for an expected keyword in the page response, alerting you if critical content goes missing — even when the page still returns a 200 status.',
            ],
          },
        ],
      },
      {
        id: 'v135-improvements',
        title: 'Improvements',
        blocks: [
          {
            type: 'list',
            items: [
              'Core Web Vitals scores now display in an animated gauge, making it easier to read performance at a glance.',
              'Chart tooltips now clarify when a week or month bucket is only partially covered by the selected time range.',
              'Numbers, loading indicators, and other small visual touches have been refined for a smoother, more polished feel across the dashboard.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.4',
      releasedAt: '2026-02-08',
      title: 'Email Reports & Weekly & Monthly Insights',
      summary:
        'Receive scheduled email reports for your dashboards and explore trends with week and month granularity for longer time ranges.',
    },
    sections: [
      {
        id: 'v134-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'Schedule email reports with analytics summaries for your dashboards directly from settings.',
              'Longer time ranges now support weekly and monthly granularity, making it easier to spot long-term trends.',
            ],
          },
        ],
      },
      {
        id: 'v134-improvements',
        title: 'Improvements',
        blocks: [
          {
            type: 'list',
            items: [
              "Scroll depth tracking events are now included at no extra cost and don't count toward your monthly usage quota.",
              'The filter selector now shows how many filters are actively applied.',
              'Table cells now display comparison data more clearly when one period has no data.',
            ],
          },
        ],
      },
      {
        id: 'v134-fixes',
        title: 'Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Resolved an issue where the tracking script could send invalid data.',
              'Corrected a date calculation issue that could show incorrect time ranges.',
              'Email verification is now properly triggered for OAuth sign-ups.',
              'Comparison indicators now display correct values when data is null or unchanged.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.3',
      releasedAt: '2026-01-26',
      title: 'Scroll Depth & Enhanced Onboarding',
      summary:
        'Track scroll depth to understand engagement and drop-off, and get set up faster with new framework onboarding guides.',
    },
    sections: [
      {
        id: 'v133-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'See how far users scroll down your pages to better understand content engagement and scrolling behavior.',
              'Expanded onboarding guides with clearer, step-by-step installation instructions for many more frameworks.',
            ],
          },
        ],
      },
      {
        id: 'v133-improvements-and-ux',
        title: 'Improvements & UX',
        blocks: [
          {
            type: 'list',
            items: [
              'Collapsible Sidebar: Sidebar categories are now collapsible, giving you more control over your navigation space.',
              'Improved Core Web Vitals indicators make it easier to spot when metrics cross into "Fair" or "Poor" thresholds.',
              'Usage Quota Reset: Added a clear label to the usage summary showing when your monthly quota resets.',
              'UI polish: Added subtle animations throughout the app for a smoother, more responsive feel.',
            ],
          },
        ],
      },
      {
        id: 'v133-fixes',
        title: 'Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Fixed an issue where Realtime did not properly refresh, causing outdated data to be shown.',
              'Fixed an issue where Session Replay sometimes failed to save recorded sessions.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.2',
      releasedAt: '2026-01-19',
      title: 'Bug Fixes & UI Polish',
      summary: "A smaller release this time! We've squashed a few bugs and polished up the interface.",
    },
    sections: [
      {
        id: 'v132-fixes',
        title: 'Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Fixed an issue where dashboard settings appeared editable for team members without admin permissions.',
              'Fixed a problem where searching in filters stopped working after selecting multiple values.',
            ],
          },
        ],
      },
      {
        id: 'v132-improvements',
        title: 'Improvements',
        blocks: [
          {
            type: 'list',
            items: ['Various minor UI improvements for a more polished experience.'],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.1',
      releasedAt: '2026-01-11',
      title: 'Team Collaboration & Security Hardening',
      summary:
        'Invite team members to collaborate on your dashboards with role-based access. This release also strengthens account security, improves privacy isolation, and adds support for changing your dashboard domain.',
    },
    sections: [
      {
        id: 'v131-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'Invite team members to your dashboard as Viewer, Editor, or Admin, with role-based permissions to safely collaborate.',
              'Filters now support OR logic, allowing you to match multiple values within a single filter (for example, multiple pages or countries).',
              'You can now change your dashboard domain in settings. Your Site ID and tracking script remain unchanged, so no code updates are needed.',
            ],
          },
        ],
      },
      {
        id: 'v131-security',
        title: 'Security',
        blocks: [
          {
            type: 'list',
            items: [
              'Changing your password now invalidates all other active sessions.',
              'Password resets now sign out all existing sessions for added protection.',
            ],
          },
        ],
      },
      {
        id: 'v131-improvements',
        title: 'Improvements',
        blocks: [
          {
            type: 'list',
            items: [
              'Improved privacy protections to better isolate visitor data between sites.',
              'Fixed layout spacing in the uptime monitoring list on larger screens.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.0',
      releasedAt: '2026-01-04',
      title: 'Uptime & SSL Monitoring, Clearer User Journeys',
      summary:
        'Betterlytics now helps you monitor website uptime and SSL health with alerts for outages and expirations. This release also makes User Journeys easier to explore and improves accuracy across analytics views.',
    },
    sections: [
      {
        id: 'v130-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'Website uptime monitoring is now available. Track uptime, latency, and incidents for your websites and get notified when something goes wrong.',
              'SSL certificate monitoring is included with uptime monitoring, so you’ll be alerted before certificates expire or become invalid.',
              'User Journey paths can now be locked in the Sankey diagram, making it easier to trace and follow specific user flows in complex journeys.',
            ],
          },
        ],
      },
      {
        id: 'v130-improvements',
        title: 'Improvements',
        blocks: [
          {
            type: 'list',
            items: [
              'User Journey Sankey diagrams have been further visually refined to reduce clutter and make paths easier to follow.',
              'Funnel creation now suggests a more complete set of filter values, helping you build accurate funnels faster.',
              'Browser and device reporting has been improved with more recognizable icons.',
              'The pricing page now includes a clearer plan comparison table to make feature differences easier to understand.',
            ],
          },
        ],
      },
      {
        id: 'v130-fixes',
        title: 'Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Fixed an issue where some campaign metrics were mislabeled.',
              'Improved scrolling behavior and performance in the events table.',
            ],
          },
        ],
      },
      {
        id: 'v130-maintenance',
        title: 'Maintenance',
        blocks: [
          {
            type: 'list',
            items: ['General security and dependency updates to keep Betterlytics stable and secure.'],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.9',
      releasedAt: '2025-12-21',
      title: 'Saved Filters, Hostname Filtering & User Journey Improvements',
      summary:
        'Save your favorite filter combinations for quick access, filter analytics by hostname for multi-subdomain setups, and User Journey gets some finishing touches for smoother large diagrams.',
    },
    sections: [
      {
        id: 'v129-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'You can now save filter combinations and quickly apply them later. Perfect for frequently used views or complex filtering setups you want to revisit.',
              'Hostname filtering is here! If you have multiple subdomains pointing to the same dashboard, you can now filter your analytics by hostname to see data for specific subdomains.',
            ],
          },
        ],
      },
      {
        id: 'v129-improvements',
        title: 'Improvements',
        blocks: [
          {
            type: 'list',
            items: [
              'User Journey received some finishing touches. Large diagrams now flow more smoothly and are easier to follow at a glance.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.8',
      releasedAt: '2025-12-14',
      title: 'Redesigned User Journey, funnel cloning, and platform reliability improvements',
      summary:
        'User Journey gets a complete visual refresh, funnels can now be cloned, and reliability and accuracy improvements enhance user experience',
    },
    sections: [
      {
        id: 'v128-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'User Journey visualization has been redesigned with a fresh, modern interface that makes it easier to understand how visitors navigate your site.',
              'You can now clone existing funnels to quickly create variations or test different configurations without starting from scratch.',
            ],
          },
        ],
      },
      {
        id: 'v128-security',
        title: 'Security',
        blocks: [
          {
            type: 'list',
            items: [
              'Updated Next.js and React to patch recently disclosed security vulnerabilities, keeping your data and accounts secure.',
            ],
          },
        ],
      },
      {
        id: 'v128-improvements-and-fixes',
        title: 'Improvements & Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'User Journey data accuracy has been improved for more reliable insights into visitor paths.',
              'Geography map and weekly heatmap colors have been updated to better highlight differences in visitor numbers, making patterns easier to spot at a glance.',
              'Fixed an issue where password changes were not working for accounts that signed in with email and password instead of social login providers.',
              'Settings changes now require clicking "Save" before taking effect, preventing accidental modifications.',
              'Fixed a bug where comparison range tooltips displayed incorrect dates.',
              'Resolved an issue where chart annotations could prevent charts from rendering properly.',
              'Introduced a new /event tracking endpoint with clearer semantics and improved alignment with our privacy-first architecture. Existing /track integrations continue to work without changes.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.7',
      releasedAt: '2025-12-07',
      title: 'Chart annotations, campaign-first view, and security hardening',
      summary:
        'The campaign page now centers on named UTM campaigns, main charts support annotations, authentication is strengthened, and several reliability fixes improve accuracy and safety.',
    },
    sections: [
      {
        id: 'v127-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'The Campaign page has been fully rebuilt to focus on named UTM campaigns, providing clearer, more meaningful insights than the previous aggregated view.',
              'You can now add annotations to main charts to highlight important events, releases, or traffic changes.',
              'Delete a dashboard now includes a short safety countdown to prevent accidental removal.',
            ],
          },
        ],
      },
      {
        id: 'v127-security-auth',
        title: 'Security & Authentication',
        blocks: [
          {
            type: 'list',
            items: [
              'Authentication has been strengthened, improving session integrity and protection.',
              'Patched the recent React Server Components vulnerability (CVE-2025-66478) by updating to the latest secure Next.js release.',
            ],
          },
        ],
      },
      {
        id: 'v127-improvements-and-fixes',
        title: 'Improvements & Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Fixed a race condition that could create duplicate subscriptions when new accounts were created.',
              'Corrected page-per-session calculations in the Pages view so metrics now accurately reflect actual usage.',
              'Account verification now provides clearer feedback during the verification process.',
              'The changelog popup layout is now optimized for small screens, improving readability on mobile devices.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.6',
      releasedAt: '2025-12-01',
      title: 'Redesigned Funnels & Smarter Map',
      summary:
        'Funnels are fully redesigned with improved visualizations. World map interactions now include comparison features and better tooltips. This release also includes bug fixes and updated translations.',
    },
    sections: [
      {
        id: 'v126-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              "Funnels page has a brand-new, visual layout that's easier to use and understand.",
              'World map now supports period-over-period comparisons.',
              'World map tooltips now show clearer insights with improved performance.',
            ],
          },
        ],
      },
      {
        id: 'v126-enhancements',
        title: 'Enhancements',
        blocks: [
          {
            type: 'list',
            items: ['Added missing translations so users worldwide get a smoother experience.'],
          },
        ],
      },
      {
        id: 'v126-bug-fixes',
        title: 'Bug Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Fixed duplicate notifications when exceeding plan limits.',
              'Fixed loading problems when choosing future date ranges.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.5',
      releasedAt: '2025-11-24',
      title: 'More precise data, more control',
      summary: 'Improved data integrity, tighter controls on incoming traffic, and a series of reliability fixes.',
    },
    sections: [
      {
        id: 'v125-new-features',
        title: 'New Features',
        blocks: [
          {
            type: 'list',
            items: [
              'Compare data over selected periods directly in the world map visualization.',
              'Block events from specific IP addresses to avoid skewed or unwanted traffic (e.g., your own visits).',
              "Automatically reject events from domains that don't match your dashboard domain.",
            ],
          },
        ],
      },
      {
        id: 'v125-enhancements',
        title: 'Enhancements',
        blocks: [
          {
            type: 'list',
            items: [
              'Core Web Vitals labels refined for clearer understanding.',
              'Antarctica is hidden from the world map unless it has visitor data.',
              'Added an in-app "Report a bug" button for quick feedback submissions.',
              'Added favicons to dashboard domains.',
            ],
          },
        ],
      },
      {
        id: 'v125-bug-fixes',
        title: 'Bug Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Fixed an issue causing the Core Web Vitals page to fail loading.',
              'Resolved daylight saving time issues affecting displayed analytics.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.4',
      releasedAt: '2025-11-16',
      title: 'Live Demo Workspace & Refreshed Landing Page',
      summary:
        'This update introduces a new live demo workspace, a redesigned landing page, and improved internal performance monitoring to keep dashboards fast and reliable.',
    },
    sections: [
      {
        id: 'v124-live-demo-workspace',
        title: 'Live Demo Workspace',
        blocks: [
          {
            type: 'text',
            body: 'You can now explore Betterlytics using a fully interactive demo workspace.',
          },
          {
            type: 'list',
            items: [
              'Browse dashboards, funnels, and tables with pre-populated sample data',
              'Test filters, breakdowns, and comparisons without touching production data',
              "Share the demo with teammates to preview the platform's capabilities",
            ],
          },
        ],
      },
      {
        id: 'v124-redesigned-landing-page',
        title: 'Redesigned Landing Page',
        blocks: [
          {
            type: 'text',
            body: 'The public website has been updated with clearer messaging, new visuals, and improved navigation to help visitors understand what Betterlytics offers.',
          },
          {
            type: 'list',
            items: [
              'Updated copy highlighting core features like analytics, funnels, and session replay',
              'New screenshots that reflect the current product for mobile view',
            ],
          },
        ],
      },
      {
        id: 'v124-performance-monitoring',
        title: 'Improved Performance Monitoring',
        blocks: [
          {
            type: 'text',
            body: "We've strengthened the platform's internal performance telemetry to detect slowdowns earlier and keep dashboards responsive.",
          },
          {
            type: 'list',
            items: [
              'Faster identification of issues affecting query times or loading speed',
              'Better insights into environment behaviour for a more stable experience',
              'A stronger foundation for ongoing performance improvements',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.3',
      releasedAt: '2025-10-26',
      title: 'Smarter Search, Clearer Filters & Stability Improvements',
      summary:
        'This update introduces improved search and filtering, more informative visualizations, better session replay controls, and several stability and UX enhancements.',
    },
    sections: [
      {
        id: 'v123-search-filters',
        title: 'Improved Search & Filters',
        blocks: [
          {
            type: 'text',
            body: 'Search and filtering now scale better with large datasets, making it easier to find the information you need.',
          },
          {
            type: 'list',
            items: [
              'Richer search options for quickly discovering key events, pages, and properties',
              'More responsive overview tables with sensible limits for large workspaces',
              'Filter settings are now reflected in the URL, making filtered views easy to bookmark and share',
              'Fixes to filter selection and hierarchical tables for more reliable breakdowns',
            ],
          },
        ],
      },
      {
        id: 'v123-visual-context',
        title: 'More Context in Visualizations',
        blocks: [
          {
            type: 'text',
            body: 'Several visual components now surface extra detail to help you interpret trends faster and with fewer clicks.',
          },
          {
            type: 'list',
            items: [
              'Expandable device details showing specific browsers and platforms',
              'Weekly heatmaps with hover tooltips for exact counts and timestamps',
              '"No change" summaries to clearly highlight stable comparison periods',
            ],
          },
        ],
      },
      {
        id: 'v123-session-replay',
        title: 'Session Replay Improvements',
        blocks: [
          {
            type: 'text',
            body: 'Session replays are now more reliable and accurate, so you can confidently review user interactions without missing key events or encountering inconsistencies.',
          },
          {
            type: 'list',
            items: [
              'More reliable and accurate recordings of user interactions',
              'Improved playback of sessions so key actions are captured correctly',
            ],
          },
        ],
      },
      {
        id: 'v123-timezone-alignment',
        title: 'Dashboard Timezone Alignment',
        blocks: [
          {
            type: 'text',
            body: "Dashboards now reflect each user's local time for more intuitive reporting.",
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.2',
      releasedAt: '2025-10-20',
      title: 'Privacy-First Session Replay & Faster Dashboards',
      summary:
        'This release introduces anonymized session replay, performance improvements across dashboards, and updated translations for a smoother global experience.',
    },
    sections: [
      {
        id: 'v122-session-replay',
        title: 'Privacy-First Session Replay',
        blocks: [
          {
            type: 'text',
            body: 'Session replay is now available, letting you watch anonymized recordings of how visitors interact with your site. Sensitive information, such as text, form inputs, and images, is automatically masked to protect user privacy.',
          },
          {
            type: 'list',
            items: [
              'Understand where users hesitate, scroll, or drop off',
              'Identify frustration signals like rage clicks',
              'Share replays with your team without exposing personal data',
            ],
          },
        ],
      },
      {
        id: 'v122-faster-dashboards',
        title: 'Faster, Smoother Dashboards',
        blocks: [
          {
            type: 'text',
            body: 'We have reduced unnecessary re-renders across core views so dashboards feel snappier, especially on larger workspaces. Navigating between reports and applying filters should now feel more responsive.',
          },
        ],
      },
      {
        id: 'v122-translation-improvements',
        title: 'Translation Improvements',
        blocks: [
          {
            type: 'text',
            body: 'Missing translations and inconsistent phrasing have been updated, providing a more polished experience for international teams.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.1',
      releasedAt: '2025-09-22',
      title: 'Smarter Time Ranges & More Accurate Overview Metrics',
      summary:
        'This release adds richer time and comparison ranges, fixes inconsistencies in overview metrics, and improves accessibility and mobile usability.',
    },
    sections: [
      {
        id: 'v121-time-comparison',
        title: 'Smarter Time & Comparison Ranges',
        blocks: [
          {
            type: 'text',
            body: 'Time range controls now offer more preset options and clearer comparison choices, helping you answer common reporting questions faster.',
          },
          {
            type: 'list',
            items: [
              'Quickly switch to ranges like last 24 hours, last 7 days, last 14 days, or last quarter',
              'Compare performance to the previous period or last year, with the option to align weekdays for cleaner comparisons',
              'Time and comparison selectors are now separate for better clarity and control',
            ],
          },
        ],
      },
      {
        id: 'v121-overview-metrics',
        title: 'More Accurate Overview Metrics',
        blocks: [
          {
            type: 'text',
            body: 'Several accuracy improvements ensure more reliable reporting across the overview page.',
          },
          {
            type: 'list',
            items: [
              'Summary card values now stay fully synced with underlying charts and tables',
              'Pageview counting has been refined so inactive background tabs no longer inflate totals',
            ],
          },
        ],
      },
      {
        id: 'v121-accessibility',
        title: 'Improved Accessibility & Mobile Usability',
        blocks: [
          {
            type: 'text',
            body: 'We have continued to refine the overall usability of Betterlytics, especially for people signing in and for teams working on smaller screens.',
          },
          {
            type: 'list',
            items: [
              'Login forms now work more smoothly with keyboard navigation and assistive technologies',
              'Mobile layouts have been enhanced for easier interaction with dashboards and controls on smaller screens',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.0',
      releasedAt: '2025-09-14',
      title: 'Weekly Heatmap, Full Site Redesign & Core Web Vitals',
      summary:
        'This update introduces a full redesign of the Betterlytics website, a weekly engagement heatmap, updated overview metrics, guided onboarding for new workspaces, and real-user Core Web Vitals tracking.',
    },
    sections: [
      {
        id: 'v120-redesign',
        title: 'Full Website & Dashboard Redesign',
        blocks: [
          {
            type: 'text',
            body: 'The entire website and all dashboards have been updated with a refreshed visual theme, unified colors, consistent typography, and improved layout. Navigation, tables, charts, dialogs, and tooltips have all been refined for a cleaner, more intuitive experience on both desktop and mobile.',
          },
        ],
      },
      {
        id: 'v120-weekly-heatmap',
        title: 'Weekly Engagement Heatmap',
        blocks: [
          {
            type: 'text',
            body: 'The overview page now includes a weekly heatmap showing traffic patterns by day and hour. Quickly spot peak periods, quiet hours, and unusual spikes in activity at a glance.',
          },
        ],
      },
      {
        id: 'v120-overview-context',
        title: 'More Context in Overview Charts',
        blocks: [
          {
            type: 'text',
            body: 'Two new metric cards have been added to the overview chart: total session count and average visit duration. This makes it easier to connect high-level traffic trends with how long people actually stay on your site.',
          },
        ],
      },
      {
        id: 'v120-sparkline-trends',
        title: 'More Detailed Sparkline Trends',
        blocks: [
          {
            type: 'text',
            body: 'Summary card sparklines now support finer-grained time buckets, giving you a clearer view of how metrics move inside a selected range. Short-lived spikes and dips are easier to spot without opening a full report.',
          },
        ],
      },
      {
        id: 'v120-guided-onboarding',
        title: 'Guided Onboarding for New Users',
        blocks: [
          {
            type: 'text',
            body: 'New accounts now receive a step-by-step onboarding flow that covers adding the tracking script and exploring core dashboards, making setup faster and more approachable.',
          },
        ],
      },
      {
        id: 'v120-core-web-vitals',
        title: 'Real-User Core Web Vitals',
        blocks: [
          {
            type: 'text',
            body: 'Betterlytics now captures Core Web Vitals directly from real visitor sessions, giving you an accurate view of site performance in the wild. Use these metrics to identify and address regressions before they affect conversions.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.1.1',
      releasedAt: '2025-08-24',
      title: 'Outbound Link Tracking, Faster Time Ranges & Italian Localization',
      summary:
        'You can now track outbound link clicks, use new quick time-range options for faster analysis, and access Betterlytics in Italian.',
    },
    sections: [
      {
        id: 'v111-outbound-links',
        title: 'Outbound Link Tracking',
        blocks: [
          {
            type: 'text',
            body: 'Outbound link tracking is now available, showing which external destinations receive the most engagement. This helps you measure the performance of CTAs that lead to partners, documentation, or other external sites.',
          },
        ],
      },
      {
        id: 'v111-time-range-shortcuts',
        title: 'Faster Time Range Shortcuts',
        blocks: [
          {
            type: 'text',
            body: 'The time range selector now includes more quick options and granular intervals, making it easier to jump to common reporting windows or zoom in on trends without manual date selection.',
          },
        ],
      },
      {
        id: 'v111-italian-localization',
        title: 'Italian Localization',
        blocks: [
          {
            type: 'text',
            body: 'The dashboard is now available in Italian, offering a more natural experience for Italian-speaking teams across navigation, reports, and settings.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.1.0',
      releasedAt: '2025-08-15',
      title: 'Localized Dashboards, Smarter Maps & Richer Comparisons',
      summary:
        'Dashboards are now available in multiple languages, the world map is more intuitive to explore, and comparison values appear in more charts and progress indicators.',
    },
    sections: [
      {
        id: 'v110-dashboard-localization',
        title: 'Dashboard Localization',
        blocks: [
          {
            type: 'text',
            body: 'All major dashboard pages are now localized, allowing teams to browse navigation, labels, and metrics in their preferred language.',
          },
        ],
      },
      {
        id: 'v110-world-map',
        title: 'Improved World Map Interactions',
        blocks: [
          {
            type: 'text',
            body: 'The world map has been refined to make regions easier to hover, select, and compare. Smaller and densely packed areas now respond more smoothly, and regional groupings are clearer at a glance.',
          },
        ],
      },
      {
        id: 'v110-comparison-values',
        title: 'Expanded Comparison Values',
        blocks: [
          {
            type: 'text',
            body: 'More charts and progress bars now include hover tooltips with comparison values, making it easier to see how current performance compares to your baseline without switching views.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.0.2',
      releasedAt: '2025-08-13',
      title: 'Cleaner World Map Data & More Accurate Event Tracking',
      summary:
        'This update improves the clarity of the world map visualization and introduces smarter URL normalization for more accurate event reporting.',
    },
    sections: [
      {
        id: 'v102-world-map',
        title: 'World Map Improvements',
        blocks: [
          {
            type: 'text',
            body: 'The world map has been refreshed with clearer visuals and country flags, making it easier to scan and understand where your traffic is coming from. Contrast and iconography have been improved for better readability.',
          },
        ],
      },
      {
        id: 'v102-cleaner-urls',
        title: 'Cleaner Event URLs',
        blocks: [
          {
            type: 'text',
            body: 'Event URLs are now automatically normalized, removing variations like trailing slashes or "www", so similar traffic is grouped correctly for more consistent reporting.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.0.1',
      releasedAt: '2025-08-11',
      title: 'Social Login, Funnels & Gravatar Avatars',
      summary:
        'This update introduces Google and GitHub sign-in options, new funnel analytics for tracking drop-offs, and optional Gravatar-based avatars for workspaces.',
    },
    sections: [
      {
        id: 'v101-social-login',
        title: 'Google & GitHub Sign-In',
        blocks: [
          {
            type: 'text',
            body: 'Users can now sign in with Google or GitHub for easier onboarding and a quicker sign-up process.',
          },
        ],
      },
      {
        id: 'v101-funnels',
        title: 'Funnels for Drop-Off Analysis',
        blocks: [
          {
            type: 'text',
            body: 'Funnels are now available, letting you visualize how users move through multi-step journeys and where they drop off. Use this to optimize sign-up flows, onboarding, and other key conversions.',
          },
        ],
      },
      {
        id: 'v101-gravatar',
        title: 'Gravatar Avatars',
        blocks: [
          {
            type: 'text',
            body: 'Users can now enable Gravatar-based profile images, offering simple, recognizable avatars without needing uploads.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.0.0',
      releasedAt: '2025-08-01',
      title: 'Betterlytics 1.0 Launch + Two-Factor Authentication',
      summary:
        'The first stable release of Betterlytics introduces a reliable analytics experience along with optional two-factor authentication (TOTP) for enhanced account security.',
    },
    sections: [
      {
        id: 'v100-launch',
        title: 'Betterlytics 1.0',
        blocks: [
          {
            type: 'text',
            body: 'Version 1.0 marks the first stable release of Betterlytics, bundling the core dashboard experience into a production-ready product for teams that care about privacy-friendly analytics.',
          },
        ],
      },
      {
        id: 'v100-totp',
        title: 'Two-Factor Authentication (TOTP)',
        blocks: [
          {
            type: 'text',
            body: 'Users can now enable time-based one-time passwords (TOTP) for their accounts, adding an extra layer of security on top of passwords. Any standard authenticator app can be used.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v0.1.0',
      releasedAt: '2025-04-25',
      title: 'Early Foundations of Betterlytics',
      summary:
        'We started building Betterlytics with a focus on privacy-friendly analytics, an intuitive dashboard, and a fast, reliable event pipeline.',
    },
    sections: [
      {
        id: 'v010-project-kickoff',
        title: 'Project Kickoff',
        blocks: [
          {
            type: 'text',
            body: 'Development began with a small internal prototype combining an event pipeline, initial dashboard, and early charting experiments. From day one, the goal was to make product and marketing analytics trustworthy, actionable, and privacy-compliant (GDPR-ready).',
          },
        ],
      },
      {
        id: 'v010-performance-architecture',
        title: 'Performance-Focused Architecture',
        blocks: [
          {
            type: 'text',
            body: 'Unlike many open-source analytics platforms built in JavaScript or other similar languages, we prioritized speed and scalability. Early decisions included using Rust for efficient computation and ClickHouse for high-performance data storage, ensuring the platform could handle large datasets without slowing down.',
          },
        ],
      },
      {
        id: 'v010-foundations',
        title: 'Foundations, Not Features',
        blocks: [
          {
            type: 'text',
            body: 'During this pre-1.0 period, the focus was on building the underlying architecture rather than public-facing features: designing storage, shaping the data model, and refining query performance before opening up broader access.',
          },
        ],
      },
    ],
  },
] as const;
