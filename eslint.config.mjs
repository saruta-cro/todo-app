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
    "next-env.d.ts",
  ]),

  // Supabase のライブラリは、入口（src/lib/supabase/）からしか使わせない。
  // 理由は docs/adr/0002-folder-structure.md
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/supabase/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@supabase/*"],
              message:
                "Supabase のライブラリを直接読み込まないでください。src/lib/supabase/ の入口（サーバーでは @/lib/supabase/server の createClient）を使ってください。",
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
