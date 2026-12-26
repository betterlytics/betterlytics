import type { Folder, MdxFile, PageMapItem } from "nextra";
import { getPageMap } from "nextra/page-map";

export const dynamic = "force-static";

const SITE_URL = "https://betterlytics.io";
const DOCS_URL = `${SITE_URL}/docs`;

const INTRO = `# Betterlytics Docs

> Guides and reference for Betterlytics, an open-source, cookieless tool that combines web analytics, session replay, error tracking, Core Web Vitals and uptime monitoring. Hosted in the EU or self-hosted.

For features, pricing and comparisons with other tools, see [the main llms.txt](${SITE_URL}/llms.txt).`;

// Nextra adds the sidebar title to every item, but leaves it out of its types
type SidebarFolder = Folder & { title: string };

// Sidebar separators are in the page map too, but have no route
const pagesIn = (items: PageMapItem[]): MdxFile[] =>
  items.flatMap((item) => {
    if ("children" in item) return pagesIn(item.children);
    return "route" in item ? [item] : [];
  });

const toLink = ({ route, frontMatter }: MdxFile) => {
  const url = route === "/" ? DOCS_URL : `${DOCS_URL}${route}`;
  const description = frontMatter?.description;
  return `- [${frontMatter?.title}](${url})${description ? `: ${description}` : ""}`;
};

const toSection = (title: string, pages: MdxFile[]) =>
  `## ${title}\n\n${pages.map(toLink).join("\n")}`;

/** Lists every docs page in sidebar order, described by its own title and description. */
export async function GET() {
  const pageMap = await getPageMap();
  const topLevelPages = pageMap.filter((item) => !("children" in item));
  const folders = pageMap.filter(
    (item): item is SidebarFolder => "children" in item,
  );

  const sections = [
    toSection("General", pagesIn(topLevelPages)),
    ...folders.map(({ title, children }) =>
      toSection(title, pagesIn(children)),
    ),
  ];

  return new Response(`${[INTRO, ...sections].join("\n\n")}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
