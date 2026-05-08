/**
 * ESLint config for auditing hardcoded colors
 * Run: npx eslint -c eslint-color-audit.mjs app src
 * Finds hex colors (#fff, #3B82F6) and rgba() values that should use @/tokens
 */
import baseConfig from "./eslint.config.mjs";

export default [
  ...baseConfig,
  {
    ignores: [
      "src/tokens/**",
      "src/styles/design-system.ts",
      "src/styles/theme.ts",
      "src/styles/typography.ts",
      "src/styles/animation-variants.ts",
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
