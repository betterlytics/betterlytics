import { generateStaticParamsFor, importPage } from "nextra/pages";
import { useMDXComponents as getMDXComponents } from "@/mdx-components";
import { getAssetPath } from "@/lib/constants";

export const generateStaticParams = generateStaticParamsFor("mdxPath");

export async function generateMetadata(props: {
  params: Promise<{ mdxPath?: string[] }>;
}) {
  const params = await props.params;
  const { metadata } = await importPage(params.mdxPath);

  const canonicalPath =
    Array.isArray(params.mdxPath) && params.mdxPath.length > 0
      ? getAssetPath(`/${params.mdxPath.join("/")}`)
      : getAssetPath("/");

  const ogImageUrl = getAssetPath(
    ["/api/og", ...(params.mdxPath ?? [])].join("/")
  );

  return {
    ...metadata,
    alternates: {
      ...(metadata?.alternates ?? {}),
      canonical: canonicalPath,
    },
    openGraph: {
      ...(metadata?.openGraph ?? {}),
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: metadata?.title || "Betterlytics Docs",
        },
      ],
    },
    twitter: {
      ...(metadata?.twitter ?? {}),
      card: "summary_large_image",
      images: [ogImageUrl],
    },
  };
}

const Wrapper = getMDXComponents().wrapper;

export default async function Page(props: {
  params: Promise<{ mdxPath?: string[] }>;
}) {
  const params = await props.params;
  const result = await importPage(params.mdxPath);
  const { default: MDXContent, toc, metadata } = result;
  return (
    <Wrapper toc={toc} metadata={metadata}>
      <MDXContent {...props} params={params} />
    </Wrapper>
  );
}
