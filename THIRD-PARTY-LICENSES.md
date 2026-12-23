# Third-Party Licenses

This project includes components from other open source projects. Below are the licenses and attributions for these components.

## ua-parser-core

**Files**: `backend/assets/user_agent_headers/regexes.yaml`
**Source**: [ua-parser/uap-core](https://github.com/ua-parser/uap-core)
**License**: Apache License 2.0
**Copyright**: Copyright 2009 Google Inc.
**Description**: Regular expressions for parsing user agent strings. This file contains the core regex patterns used by the ua-parser library for browser, OS, and device detection.

### Apache License 2.0

```
Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

**Full License Text**: https://www.apache.org/licenses/LICENSE-2.0

---

## rrweb

**Files**: `static/replay.js` (the bundled rrweb build at the top of the file, below the banner comment; Betterlytics' own recorder wrapper follows it)  
**Source**: [rrweb-io/rrweb](https://github.com/rrweb-io/rrweb)  
**Version**: 2.0.0-alpha.11 (`dist/rrweb.min.js`, reformatted but otherwise unmodified)  
**License**: MIT License  
**Copyright**: Copyright (c) 2018 Contributors (https://github.com/rrweb-io/rrweb/graphs/contributors) and SmartX Inc.  
**Description**: Session recording and replay library. The bundled build is embedded in the session replay script served to instrumented sites, and provides the DOM serialization, mutation recording and playback used by session replay.

The rrweb bundle inlines `rrweb-snapshot` and `rrdom` (same project, same terms), plus the following, all under the same MIT terms:

- `@xstate/fsm` - Copyright (c) 2015 David Khourshid
- `base64-arraybuffer` - Copyright (c) 2012 Niklas von Hertzen
- `mitt` - Copyright (c) 2021 Jason Miller

It also inlines `tslib` (0BSD, Copyright (c) Microsoft Corporation), whose notice is retained inline in `static/replay.js`.

### MIT License

```
MIT License

Copyright (c) 2018 Contributors (https://github.com/rrweb-io/rrweb/graphs/contributors) and SmartX Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## Snowplow Referer Parser (based on Piwik)

**Files**: `backend/assets/referers/referers-latest.json`  
**Source**: [snowplow-referer-parser](https://github.com/snowplow-referer-parser/referer-parser)  
**License**: GNU General Public License v3.0  
**Original Copyright**:

- Piwik's `SearchEngines.php` and `Socials.php`, © 2012 Matthieu Aubry
- Derived and adapted by Snowplow Analytics Ltd.

**Description**: The referer classification file is based on work from Piwik, listing known search engines and social media sources. It was adapted by the Snowplow project and converted into JSON format for use in referer parsing.

### GNU General Public License v3.0

A copy of the GNU General Public License v3.0 is available in this repository or at:  
https://www.gnu.org/licenses/gpl-3.0.html

---

## web-vitals

**Files**: `static/web-vitals.js`
**Source**: [GoogleChrome/web-vitals](https://github.com/GoogleChrome/web-vitals)
**License**: Apache License 2.0
**Copyright**: Copyright 2020 Google LLC
**Description**: Version 5.3.0 of Google's Core Web Vitals measurement library, vendored unmodified from the npm registry tarball (`dist/web-vitals.iife.js`) below a legal banner; loaded on demand when `data-web-vitals="true"`.

### Apache License 2.0

```
Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

**Full License Text**: https://www.apache.org/licenses/LICENSE-2.0

---

## Caddy

**Files**: `/usr/bin/caddy` in the self-hosted Docker image (built in `Dockerfile.selfhost`, stage `caddy-builder`)
**Source**: [caddyserver/caddy](https://github.com/caddyserver/caddy)
**Version**: v2.11.4, built with xcaddy
**License**: Apache License 2.0
**Copyright**: Copyright 2015 Matthew Holt and The Caddy Authors
**Description**: Web server and reverse proxy in front of the dashboard and backend in the self-hosted image, with automatic HTTPS (ACME) and on-demand TLS for status-page custom domains.

### Apache License 2.0

```
Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

**Full License Text**: https://www.apache.org/licenses/LICENSE-2.0

---

## caddy-ratelimit

**Files**: compiled into `/usr/bin/caddy` in the self-hosted Docker image
**Source**: [mholt/caddy-ratelimit](https://github.com/mholt/caddy-ratelimit)
**Version**: commit `5625512f24f6f59d6f64fb3aafe5eecff0b286db`
**License**: Apache License 2.0
**Copyright**: Copyright 2021 Matthew Holt
**Description**: Caddy HTTP rate-limiting handler, used by the self-hosted proxy config.

### Apache License 2.0

```
Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

**Full License Text**: https://www.apache.org/licenses/LICENSE-2.0

---

## World map boundaries

**File**: `dashboard/public/data/countries.geo.json`
**Source**: [Natural Earth](https://www.naturalearthdata.com/) admin-0 countries at 1:50m, public domain
**License**: The simplified and composed file is distributed under this project's AGPL-3.0 license. It names its base data and license in a `license` member.
**Description**: Country outlines for the world map, keyed by ISO 3166-1 alpha-2 code. Generated, not hand-edited.

---

## Regional map boundaries

**Files**: `dashboard/public/data/regions/*.geo.json`
**Sources**:

- [Natural Earth](https://www.naturalearthdata.com/) admin-1 boundaries, public domain, for most countries, and its admin-0 subunits and minor islands for TK's atolls
- [geoBoundaries](https://www.geoboundaries.org/): CD, KI, LU, MA, MH, SO, ST, TV, TW and YE under ODbL 1.0 (© OpenStreetMap contributors); CI and LV under CC BY 4.0; NP and KP's Kaesong border (WFP, OCHA ROAP) under CC BY 3.0 IGO; GL's redrawn border under CC BY-SA 3.0 DE; KE and LB public domain
- [OpenStreetMap](https://www.openstreetmap.org/copyright) under ODbL 1.0 (© OpenStreetMap contributors): TM's Ashgabat border, from relation 7328329
- [OCHA Common Operational Datasets](https://data.humdata.org/) under CC BY-IGO: GH (Ghana Statistical Service), KZ (UNHCR), PS (Palestinian Ministry of Planning), SL (Government of Sierra Leone)

**License**: The simplified and composed files are distributed under this project's AGPL-3.0 license, except that the ODbL-derived files (including TM) stay under ODbL 1.0 and GL under CC BY-SA 4.0. Every file names its base data and license in a `license` member, and ODbL files carry an `attribution` member that the dashboard shows on the map.
**Description**: First-level subdivision outlines, one file per country, keyed by the ISO 3166-2 codes the GeoLite2 database reports. Generated, not hand-edited.
