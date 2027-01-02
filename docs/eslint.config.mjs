import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextCoreWebVitals,
  ...nextTypescript,
  globalIgnores(["public/_pagefind/"]),
  {
    rules: {
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);
