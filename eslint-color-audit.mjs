/**
 * ESLint config for auditing hardcoded colors
 * Run: npx eslint -c eslint-color-audit.mjs app src
 * Finds hex colors (#fff, #3B82F6) and rgba() values that should use @/tokens
 */
import baseConfig from "./eslint.config.mjs";

const mainConfig = baseConfig.find(
  (c) => c.files?.includes("**/*.{ts,tsx}") && c.rules,
);

export default [
  ...baseConfig,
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
