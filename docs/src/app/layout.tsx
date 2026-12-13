import { Layout, Navbar } from "nextra-theme-docs";
import { Head } from "nextra/components";
import { getPageMap } from "nextra/page-map";
import "nextra-theme-docs/style.css";
import "./globals.css";
import { Metadata } from "next";
import { Footer } from "./components/footer";
import { getAssetPath } from "@/lib/constants";
import NextTopLoader from "nextjs-toploader";
import ExternalLink from "@/shared/ExternalLink";
import OnlyOnHost from "@/shared/OnlyOnHost";
import Script from "next/script";
import { docsTrackingEnabled, env } from "@/lib/env";
import Logo from "./components/logo";

export const metadata: Metadata = {
  title: {
    default: "Betterlytics Docs",
    template: "%s - Betterlytics Docs",
  },
  description:
    "Guides and reference for Betterlytics: web analytics, session replay, error tracking, Core Web Vitals and uptime monitoring.",
  metadataBase: new URL("https://betterlytics.io"),
  openGraph: {
    type: "website",
    url: "/docs",
    siteName: "Betterlytics",
    title: "Betterlytics Docs",
    description:
      "Guides and reference for Betterlytics: web analytics, session replay, error tracking, Core Web Vitals and uptime monitoring.",
    images: [
      {
        url: getAssetPath("/og_image_docs.jpg"),
        width: 1200,
        height: 630,
        alt: "Betterlytics documentation",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Betterlytics Docs",
    description:
      "Guides and reference for Betterlytics: web analytics, session replay, error tracking, Core Web Vitals and uptime monitoring.",
    images: [getAssetPath("/og_image_docs.jpg")],
    creator: "@betterlytics",
  },
  icons: {
    icon: [
      { url: getAssetPath("/icon0.svg"), type: "image/svg+xml" },
      { url: getAssetPath("/favicon.ico"), type: "image/x-icon" },
    ],
    apple: [{ url: getAssetPath("/apple-icon.png"), sizes: "180x180" }],
  },
};

const navbar = (
  <>
    <Navbar
      logo={
        <>
          <span className="md:hidden">
            <Logo variant="icon" width={32} height={32} priority />
          </span>
          <span className="hidden md:inline-block">
            <Logo variant="simple" width={28} height={28} showText textSize="sm" priority />
          </span>
        </>
      }
      projectLink="https://github.com/betterlytics/betterlytics"
      chatLink="https://discord.gg/vwqSvPn6sP"
    >
      <ExternalLink
        href="https://betterlytics.io/dashboard"
        title="To Dashboard"
      >
        To Dashboard
      </ExternalLink>
    </Navbar>
    <NextTopLoader
      color="var(--primary)"
      height={3}
      showSpinner={false}
      shadow={false}
    />
  </>
);

const footer = <Footer />;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      dir="ltr" // Required to be set
      suppressHydrationWarning
    >
      <Head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "Betterlytics Docs",
              url: "https://betterlytics.io/docs",
              inLanguage: "en",
              publisher: {
                "@type": "Organization",
                name: "Betterlytics",
                logo: "https://betterlytics.io/betterlytics-logo-full-light.png",
              },
            }).replace(/</g, "\\u003c"),
          }}
        />
      </Head>
      <body>
        {/* static pages carry the build's tracking settings to every host that runs this image */}
        {docsTrackingEnabled && env.PUBLIC_BASE_URL && (
          <OnlyOnHost host={new URL(env.PUBLIC_BASE_URL).host}>
            <Script
              async
              src={`${env.PUBLIC_ANALYTICS_BASE_URL}/analytics.js`}
              data-site-id={env.APP_TRACKING_SITE_ID}
              data-server-url={`${env.PUBLIC_TRACKING_SERVER_ENDPOINT}/event`}
              data-web-vitals="true"
              data-outbound-links="full"
              data-global-properties='{"surface":"docs"}'
            />
          </OnlyOnHost>
        )}
        <Layout
          navbar={navbar}
          pageMap={await getPageMap()}
          docsRepositoryBase="https://github.com/betterlytics/betterlytics/tree/main/docs"
          editLink={null}
          footer={footer}
        >
          {children}
        </Layout>
      </body>
    </html>
  );
}
