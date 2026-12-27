<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/betterlytics-logo-full-inline-light.svg">
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/betterlytics-logo-full-inline-dark.svg">
  <img alt="Betterlytics" src=".github/assets/betterlytics-logo-full-inline-dark.svg" width="320">
</picture>

**Web analytics, session replay, heatmaps, error tracking, Core Web Vitals and uptime monitoring in one open-source tool**

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg)](https://www.gnu.org/licenses/agpl-3.0)
<br>
[![Rust](https://img.shields.io/badge/rust-%23000000.svg?style=flat&logo=rust&logoColor=white)](https://www.rust-lang.org/) [![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat&logo=next.js&logoColor=white)](https://nextjs.org/) [![React](https://img.shields.io/badge/react-%2320232a.svg?style=flat&logo=react&logoColor=%2361DAFB)](https://reactjs.org/) [![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/) [![ClickHouse](https://img.shields.io/badge/ClickHouse-FFCC01?style=flat&logo=clickhouse&logoColor=black)](https://clickhouse.com/) [![PostgreSQL](https://img.shields.io/badge/postgresql-%23316192.svg?style=flat&logo=postgresql&logoColor=white)](https://www.postgresql.org/) [![Docker](https://img.shields.io/badge/docker-%230db7ed.svg?style=flat&logo=docker&logoColor=white)](https://www.docker.com/)

[Website](https://betterlytics.io) | [Demo](https://betterlytics.io/demo) | [Docs](https://betterlytics.io/docs) | [Features](https://betterlytics.io/features) | [Contribute](CONTRIBUTING.md)

</div>

---

## Why Betterlytics?

Most teams piece together how their website is doing from four or five tools: one for traffic, one for session replay, one for errors, one for uptime and one for performance. Betterlytics puts all of it in one dashboard, on one data model and one bill. It runs without cookies, is hosted in the EU or on your own servers, and never shares data with third parties. It is built on Rust and ClickHouse and open source under AGPL-3.0.

> **Want to see it in action?** Explore the [live demo](https://betterlytics.io/demo).

### Features

| Category                   | Features                                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Core Analytics**         | Page views, visitors, bounce rate, traffic sources, geographic insights, device analytics, real-time data, custom events |
| **Advanced Analytics**     | Session replay, heatmaps, user journeys, funnels, revenue from Stripe and Polar, time period comparisons, annotations, outbound link tracking |
| **Performance Monitoring** | Core Web Vitals (LCP, INP, CLS, TTFB), uptime monitoring, SSL certificate monitoring, public status pages with custom domain support |
| **Error Tracking**         | Client-side errors captured and grouped automatically, with stack traces and links to the session replay |
| **Privacy & Compliance**   | Cookieless tracking, GDPR/CCPA/PECR ready, EU hosting, data anonymization, open source                                   |
| **Access & Security**      | Role-based access control, two-factor authentication, OAuth (Google, GitHub)                                             |
| **Developer Experience**   | Simple script tag, framework SDKs (React, Next.js), self-hosting option, ~3.5KB payload                                    |
| **AI Agents**              | Built-in MCP server, so Claude, Codex or any MCP client can query your traffic, revenue, funnels, errors and uptime |

**[View all features →](https://betterlytics.io/features)**

## Getting Started

Betterlytics can be used as a managed cloud service or self-hosted on your own infrastructure.

|                    | **Cloud**                                          | **Self-Hosted**                                                       |
| ------------------ | -------------------------------------------------- | --------------------------------------------------------------------- |
|                    | [Get started free](https://betterlytics.io/signup) | [Setup guide](https://betterlytics.io/docs/installation/self-hosting) |
| **Setup**          | Instant, ready in 30 seconds                       | Manual installation via Docker                                        |
| **Infrastructure** | Managed by us (EU-based)                           | Managed by you                                                        |
| **Updates**        | Automatic                                          | Manual                                                                |
| **Data location**  | EU cloud infrastructure                            | Your own servers                                                      |
| **Cost**           | Free tier available, paid plans to scale           | Your infrastructure costs only                                        |
| **Support**        | Included                                           | Community                                                             |

**[Installation overview](https://betterlytics.io/docs/installation)**

---

## Dashboard Preview

<div align="center">

### Overview

![Dashboard Overview](.github/assets/betterlytics-showcase-overview.webp)

### Geography Insights

![Geography Insights](.github/assets/betterlytics-showcase-geography.webp)

### User Journey Diagram

![User Journey Diagram](.github/assets/betterlytics-showcase-journey.webp)

### Events and Live Event Insights

![Events Analytics](.github/assets/betterlytics-showcase-events.webp)

### Revenue

![Revenue](.github/assets/betterlytics-showcase-revenue.webp)

### Session Replay

![Session Replay](.github/assets/betterlytics-showcase-session-replay.webp)

### Heatmaps

![Heatmaps](.github/assets/betterlytics-showcase-heatmaps.webp)

### Core Web Vitals

![Core Web Vitals](.github/assets/betterlytics-showcase-cwv.webp)

### Error Tracking

![Error Tracking](.github/assets/betterlytics-showcase-error-tracking.webp)

### Uptime & SSL Monitoring

![Uptime SSL Monitoring](.github/assets/betterlytics-showcase-monitoring.webp)

### Public Status Pages

![Public Status Page](.github/assets/betterlytics-showcase-status-page.webp)

... and much more

</div>

## Ideas & Suggestions

Have an idea for Betterlytics? We'd love to hear it!

- Start a [discussion](https://github.com/betterlytics/betterlytics/discussions) to share ideas or ask questions
- Found a bug? [Open an issue](https://github.com/betterlytics/betterlytics/issues)
- Want to contribute code? Check out [CONTRIBUTING.md](CONTRIBUTING.md)

---

## License & Attribution

This project is licensed under the [AGPL-3.0 License](LICENSE).

### Third-Party Components

Betterlytics includes components from other open source projects. See [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md) for detailed attribution and license information.

---

## Community

Join our small community of developers and privacy advocates:

- **[Discord](https://discord.gg/vwqSvPn6sP)** - Get help, share ideas, and connect with other users and developers
- **[Bluesky](https://bsky.app/profile/betterlytics.bsky.social)** - Follow us for updates and announcements
- **[GitHub Issues](https://github.com/betterlytics/betterlytics/issues)** - Report bugs and request features
- **[GitHub Discussions](https://github.com/betterlytics/betterlytics/discussions)** - Ask questions and share feedback

---

<div align="center">

If you find Betterlytics useful, consider giving it a star!

[![GitHub stars](https://img.shields.io/github/stars/betterlytics/betterlytics?style=social)](https://github.com/betterlytics/betterlytics)

</div>
