import type { CodegenConfig } from '@graphql-codegen/cli'

const config: CodegenConfig = {
  generates: {
    './src/generated/graphql.ts': {
      config: {
        contextType: '../worker#GraphQLContext',
        mappers: {
          Author: '../db/types#AuthorRow',
          Issue: '../db/types#IssueRow',
          Link: '../db/types#LinkRow',
          LinkSubmission: '../db/types#LinkSubmissionRow',
          Subscriber: '../db/types#SubscriberRow',
          Topic: '../db/types#TopicRow',
        },
        scalars: {
          DateTime: 'Date',
        },
      },
      plugins: ['typescript', 'typescript-resolvers'],
    },
  },
  hooks: {
    afterAllFileWrite: ['prettier --write'],
  },
  schema: './src/schema.graphql',
}

// eslint-disable-next-line import-x/no-default-export -- required by graphql-codegen
export default config
