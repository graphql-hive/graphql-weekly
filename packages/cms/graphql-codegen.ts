import type { CodegenConfig } from "@graphql-codegen/cli";

const config: CodegenConfig = {
  // Use local API schema from packages/api (run `bun run dev` in api package first)
  documents: ["src/**/*.graphql"],
  generates: {
    "./src/generated/graphql.ts": {
      config: {
        exposeFetcher: true,
        exposeQueryKeys: true,
        fetcher: {
          func: "../client/fetcher#fetcher",
        },
        reactQueryVersion: 5,
        scalars: {
          DateTime: "string",
        },
      },
      plugins: ["typescript-operations", "typescript-react-query"],
    },
  },
  hooks: {
    afterAllFileWrite: ["prettier --write"],
  },
  schema: "../api/src/schema.graphql",
};

// eslint-disable-next-line import-x/no-default-export -- required by graphql-codegen
export default config;
