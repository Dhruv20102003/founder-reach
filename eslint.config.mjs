import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

const deepModuleImportPatterns = [
  {
    group: ["@/modules/*/*", "@/modules/*/**"],
    message:
      "Deep imports across modules are disallowed. Import from the module root '@/modules/<name>' (index.ts).",
  },
  {
    group: ["../*/*", "../**/modules/**"],
    message:
      "Relative deep imports across modules are disallowed. Import from '@/modules/<name>'.",
  },
];

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: deepModuleImportPatterns,
        },
      ],
    },
  },
  {
    files: ["src/app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...deepModuleImportPatterns,
            {
              group: ["@/platform/db", "@/platform/db/*"],
              message:
                "Pages and route handlers must not access the database directly. Call a module service instead.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/modules/*/service.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...deepModuleImportPatterns,
            {
              group: ["@/platform/db", "@/platform/db/*"],
              message:
                "Services must not query the database directly. Delegate persistence to the module repository.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/platform/db/schema.ts"],
    rules: {
      "no-restricted-imports": "off",
    },
  },
  {
    ignores: [
      ".next/**",
      "out/**",
      "build/**",
      "drizzle/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },
];

export default eslintConfig;
