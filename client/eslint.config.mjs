import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/app/admin/**", "src/features/admin/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/features/admin",
                "@/features/admin/*",
                "**/features/admin",
                "**/features/admin/*",
              ],
              message:
                "Публічний та універсальний код не має права імпортувати модуль features/admin.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/features/admin/shared/**/*.{ts,tsx}",
      "src/features/admin/content/**/*.{ts,tsx}",
      "src/features/admin/calendar/**/*.{ts,tsx}",
      "src/app/admin/page.tsx",
      "src/app/admin/layout.tsx",
      "src/app/admin/all-posts/**/*.{ts,tsx}",
      "src/app/admin/add-post/**/*.{ts,tsx}",
      "src/app/admin/calendar/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/features/admin/users",
                "@/features/admin/users/*",
                "**/features/admin/users",
                "**/features/admin/users/*",
              ],
              message:
                "Менеджерські та спільні адмін-модулі не мають права імпортувати admin-only модуль users.",
            },
          ],
        },
      ],
    },
  },
  {
    ignores: [".next/**", "out/**", "build/**", "next-env.d.ts"],
  },
];

export default eslintConfig;
