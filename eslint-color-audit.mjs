/**
 * ESLint config for auditing hardcoded colors
 * Run: pnpm --filter @buffalo/web exec eslint -c ../../eslint-color-audit.mjs app src
 * Finds hex colors (#fff, #3B82F6) and rgba() values that should use @/tokens
 */
import baseConfig from "./apps/web/eslint.config.mjs";

export default [
  ...baseConfig,
  {
    ignores: [
      "apps/web/src/tokens/**",
      "apps/web/src/styles/design-system.ts",
      "apps/web/src/styles/theme.ts",
      "apps/web/src/styles/typography.ts",
      "apps/web/src/styles/animation-variants.ts",
    ],
  },
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "warn",
        {
          selector:
            "Literal[value=/^#[0-9A-Fa-f]{3,8}$/], Literal[value=/^rgba?\\(/]",
          message:
            "Avoid hardcoded colors. Import from @/tokens instead for design consistency.",
        },
      ],
    },
  },
];
