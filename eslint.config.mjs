// Sade: Kodun yazım ve React kurallarını denetleyen ESLint ayarı; 'npm run lint' bunu kullanır.
// Teknik: defineConfig ile next/core-web-vitals ve next/typescript kümeleri birleştirilir; globalIgnores derlenmiş çıktıları (.next, out, build, dist, .cache) ve Next'in ürettiği next-env.d.ts dosyasını denetim dışında bırakır.
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "dist/**",
    ".cache/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
