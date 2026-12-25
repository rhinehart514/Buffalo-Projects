import js from "@eslint/js";
import typescript from "@typescript-eslint/eslint-plugin";
import typescriptParser from "@typescript-eslint/parser";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";
import importPlugin from "eslint-plugin-import";
import unusedImports from "eslint-plugin-unused-imports";

const tsRecommended = typescript.configs.recommended ?? {};
const tsTypeChecked = typescript.configs["recommended-type-checked"] ?? {};
const colorLiteralRestriction = {
  selector: "Literal[value=/^#[0-9A-Fa-f]{3,8}$/], Literal[value=/^rgba?\\(/]",
  message:
    "Avoid hardcoded colors. Import from @/tokens instead for design consistency.",
};
const nextLinkRestriction = {
  name: "next/link",
  importNames: ["default"],
  message:
    'Import { Link } from "@/components/common/Link". It prefetches on hover, touch or focus; next/link prefetches every link in view, and those uncacheable ?_rsc= requests were 85% of server time.',
};
const peekRestriction = {
  group: ["**/ownerReads"],
  importNames: ["peekOwnerRead"],
  message:
    "A component that peeks never draws again when the entry changes. Use useHeldRead, useHeldReads or useOwnerRead; after a read, use what readOwner answers; to edit what is held, use changeOwner.",
};

export default [
  { ignores: ["packages/**"] },
  js.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parser: typescriptParser,
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
        project: "./tsconfig.eslint.json",
      },
      globals: {
        window: "readonly",
        document: "readonly",
        navigator: "readonly",
        console: "readonly",
        localStorage: "readonly",
        performance: "readonly",
        fetch: "readonly",
        sessionStorage: "readonly",
        setTimeout: "readonly",
        setInterval: "readonly",
        clearTimeout: "readonly",
        clearInterval: "readonly",
        Promise: "readonly",
        process: "readonly",
        Buffer: "readonly",
        __dirname: "readonly",
        __filename: "readonly",
        global: "readonly",
        module: "readonly",
        require: "readonly",
        exports: "readonly",
      },
    },
    plugins: {
      "@typescript-eslint": typescript,
      react,
      "react-hooks": reactHooks,
      "jsx-a11y": jsxA11y,
      import: importPlugin,
      "unused-imports": unusedImports,
    },
    settings: {
      react: {
        version: "detect",
      },
      "import/resolver": {
        typescript: {
          project: ["tsconfig.json", "tsconfig.node.json"],
          noWarnOnMultipleProjects: true,
        },
      },
    },
    rules: {
      ...(tsRecommended.rules ?? {}),
      ...(tsTypeChecked.rules ?? {}),
      ...(react.configs.recommended?.rules ?? {}),
      ...jsxA11y.flatConfigs.strict.rules,
      "jsx-a11y/label-has-associated-control": [
        "error",
        {
          controlComponents: [
            "Input",
            "Textarea",
            "Select",
            "Checkbox",
            "Switch",
          ],
          depth: 3,
        },
      ],
      // Only flag autoFocus on raw DOM elements. Component props are passed
      // for dialogs and single-field steps, where focus placement is intended.
      "jsx-a11y/no-autofocus": ["error", { ignoreNonDOM: true }],
      // Base UI render props (`render={<a href />}`) receive their content from
      // the wrapping component. The axe sweep checks link names at runtime.
      "jsx-a11y/anchor-has-content": "off",
      // Scrollable code blocks and labelled scroll regions (a table wider
      // than a phone) must be keyboard focusable to be scrolled.
      "jsx-a11y/no-noninteractive-tabindex": [
        "error",
        { tags: ["pre"], roles: ["tabpanel", "region"] },
      ],
      "react/react-in-jsx-scope": "off",
      "react/prop-types": "off",
      "react/no-unescaped-entities": "warn",
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "@typescript-eslint/explicit-module-boundary-types": "off",
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/ban-ts-comment": "warn",
      "@typescript-eslint/no-empty-function": "warn",
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports" },
      ],
      "no-unused-vars": "off",
      "unused-imports/no-unused-imports": "error",
      "unused-imports/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^(_.*|err|error|.*Error)$",
          varsIgnorePattern: "^(_.*|err|error|.*Error)$",
        },
      ],
      "import/no-extraneous-dependencies": ["error", { packageDir: ["."] }],
      "import/order": [
        "warn",
        {
          "newlines-between": "always",
          alphabetize: { order: "asc", caseInsensitive: true },
        },
      ],
      "import/no-cycle": ["error", { maxDepth: 1 }],
      "no-console": ["error", { allow: ["error", "warn"] }],
      "no-debugger": "error",
      "no-alert": "error",
      "prefer-const": "error",
      "no-var": "error",
      eqeqeq: ["error", "always", { null: "ignore" }],
      curly: ["error", "all"],
    },
  }, // Test overrides
  {
    files: ["app/**/*.{ts,tsx}", "src/**/*.{ts,tsx}"],
    ignores: [
      "src/tokens/**",
      "src/styles/design-system.ts",
      "src/styles/theme.ts",
      "src/styles/typography.ts",
      "src/styles/animation-variants.ts",
    ],
    rules: {
      "no-restricted-syntax": ["error", colorLiteralRestriction],
    },
  }, // Product color token guardrail
  {
    files: ["app/**/*.{ts,tsx}", "src/**/*.{ts,tsx}"],
    ignores: ["src/components/common/Link.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: [nextLinkRestriction], patterns: [peekRestriction] },
      ],
    },
  }, // Prefetch on intent; signed-in reads are followed, never peeked at
  {
    // The sidebar's store draws nothing itself, and tests look inside.
    files: [
      "src/profile/yourProjectsStore.ts",
      "src/**/*.{test,spec}.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": ["error", { paths: [nextLinkRestriction] }],
    },
  }, // Who may peek
  {
    files: ["tests/**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parser: typescriptParser,
      parserOptions: {
        ecmaFeatures: { jsx: true },
        project: "./tsconfig.eslint.json",
      },
      globals: {
        window: "readonly",
        document: "readonly",
        navigator: "readonly",
        console: "readonly",
        performance: "readonly",
        fetch: "readonly",
      },
    },
    rules: {
      "no-console": "off",
      "@typescript-eslint/await-thenable": "off",
      "@typescript-eslint/restrict-template-expressions": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/require-await": "off",
      "no-undef": "off",
      "@typescript-eslint/unbound-method": "off",
      "@typescript-eslint/no-base-to-string": "off",
      "@typescript-eslint/no-require-imports": "off",
      "react/display-name": "off",
    },
  }, // Unit test overrides inside src
  {
    files: ["src/**/*.{test,spec}.{ts,tsx}"],
    rules: {
      "@typescript-eslint/await-thenable": "off",
      "@typescript-eslint/restrict-template-expressions": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unnecessary-type-assertion": "off",
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-empty-function": "off",
      "import/order": "off",
      "no-undef": "off",
      "@typescript-eslint/unbound-method": "off",
      "@typescript-eslint/no-base-to-string": "off",
      "@typescript-eslint/no-require-imports": "off",
      "react/display-name": "off",
    },
  }, // Unit test overrides inside app (API routes, components)
  {
    files: ["app/**/*.{test,spec}.{ts,tsx}", "app/**/__tests__/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/await-thenable": "off",
      "@typescript-eslint/restrict-template-expressions": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unnecessary-type-assertion": "off",
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-empty-function": "off",
      "import/order": "off",
      "no-console": "off",
      "no-undef": "off",
      "@typescript-eslint/unbound-method": "off",
      "@typescript-eslint/no-base-to-string": "off",
      "@typescript-eslint/no-require-imports": "off",
      "react/display-name": "off",
    },
  }, // Root-level test overrides
  {
    files: ["__tests__/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/await-thenable": "off",
      "@typescript-eslint/restrict-template-expressions": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unnecessary-type-assertion": "off",
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-empty-function": "off",
      "import/order": "off",
      "no-console": "off",
      "no-undef": "off",
      "@typescript-eslint/unbound-method": "off",
      "@typescript-eslint/no-base-to-string": "off",
      "@typescript-eslint/no-require-imports": "off",
      "react/display-name": "off",
    },
  }, // Test utilities under src/test
  {
    files: ["src/test/**/*.{ts,tsx}"],
    rules: {
      "no-console": "off",
      "@typescript-eslint/await-thenable": "off",
      "@typescript-eslint/restrict-template-expressions": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unnecessary-type-assertion": "off",
      "import/order": "off",
      "no-undef": "off",
      "@typescript-eslint/unbound-method": "off",
      "@typescript-eslint/no-base-to-string": "off",
      "@typescript-eslint/no-require-imports": "off",
      "react/display-name": "off",
    },
  },
  {
    // eslint-plugin-react 7.37.5 crashes while visiting this map shell's
    // JSXText nodes instead of reporting a diagnostic. The file contains no
    // unescaped entities; keep the upstream workaround scoped to this file.
    files: ["src/map/PublicMapShell.tsx"],
    rules: { "react/no-unescaped-entities": "off" },
  },
  {
    ignores: [
      "dist/**",
      "build/**",
      "node_modules/**",
      "public/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      "service-worker.js",
      ".archive-*.tsx",
      ".archive/**",
      ".dev/**",
      "scripts/**",
      "tests/**",
      "tools/**",
      "src/dataconnect-generated/**",
      "**/*.cjs",
      "**/*.mjs",
      "next-env.d.ts",
      "next-sitemap.config.js",
    ],
  },
];
