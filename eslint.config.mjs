import theGuild from "@hasparus/eslint-config";
import react from "@hasparus/eslint-config/react";

// eslint-plugin-n and eslint-plugin-promise run through @eslint/compat's legacy
// shim, which crashes on non-JS source code (YAML/JSON) under ESLint 10.
const legacyShimRulesOff = Object.fromEntries(
  theGuild
    .flatMap((config) => Object.keys(config.rules ?? {}))
    .filter((rule) => /^(n|promise)\//.test(rule))
    .map((rule) => [rule, "off"]),
);

export default [
  ...theGuild,
  ...react,
  {
    settings: {
      react: { version: "19" },
    },
  },
  {
    files: ["**/*.ts", "**/*.tsx", "**/*.mjs"],
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ["scripts/*.ts"],
        },
      },
    },
  },
  {
    ignores: [
      "**/.astro/",
      ".cache/",
      ".localflare/",
      ".turbo/",
      ".wrangler/",
      "**/.cloudflare/",
      "**/wrangler/",
      "dist/",
      "**/dist/",
      "node_modules/",
      "**/node_modules/",
      "**/node_modules/**",
      "playwright-report/",
      "**/playwright-report/",
      "test-results/",
      "**/test-results/",
      "generated/",
      "**/generated/",
      "**/data-dump/",
      "*.config.mjs",
      "*.config.mts",
    ],
  },
  {
    files: ["**/worker.ts", "**/email/templates/**"],
    rules: {
      "import-x/no-default-export": "off",
    },
  },
  {
    rules: {
      "unicorn/no-nested-ternary": "off",
    },
  },
  {
    files: ["**/*.{yml,yaml,json,jsonc,json5}"],
    rules: legacyShimRulesOff,
  },
  {
    // `pull_request:` with no filters is idiomatic GitHub Actions syntax.
    files: [".github/workflows/*.yml"],
    rules: {
      "yml/no-empty-mapping-value": "off",
    },
  },
  {
    // @hasparus/eslint-config v3 turned these on as errors (type-checked
    // typescript-eslint presets + react/recommended). The codebase predates
    // them, so they're warnings until the existing violations are cleaned up.
    files: ["**/*.ts", "**/*.tsx", "**/*.mts", "**/*.cts"],
    rules: {
      "@typescript-eslint/no-misused-promises": "warn",
      "@typescript-eslint/no-unsafe-argument": "warn",
      "@typescript-eslint/no-unsafe-assignment": "warn",
      "@typescript-eslint/no-unsafe-call": "warn",
      "@typescript-eslint/no-unsafe-enum-comparison": "warn",
      "@typescript-eslint/no-unsafe-member-access": "warn",
      "@typescript-eslint/no-unsafe-return": "warn",
    },
  },
  {
    files: ["**/*.jsx", "**/*.tsx"],
    rules: {
      "react/no-unescaped-entities": "warn",
    },
  },
];
