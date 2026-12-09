import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Scalar's stylesheet, served as is. Imported through the bundler, it breaks every page under Turbopack, whose CSS
// parser rejects some of its selectors.
export const dynamic = "force-static";

export async function GET() {
  const css = await readFile(join(process.cwd(), "node_modules/@scalar/api-reference-react/dist/style.css"));
  return new Response(css, {
    // Next would mark the prerendered file cacheable for a year, but its URL stays the same across Scalar versions.
    headers: { "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=0" },
  });
}
