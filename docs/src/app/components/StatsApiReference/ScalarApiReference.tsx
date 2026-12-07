"use client";

import { ApiReferenceReact } from "@scalar/api-reference-react";
import "@scalar/api-reference-react/style.css";

// Only loaded through StatsApiReference's dynamic import, so Scalar's CSS ships with that chunk, not every docs page.
export default ApiReferenceReact;
