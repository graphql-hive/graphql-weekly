// `@prisma/client` is no longer installed: dump-data.ts is the one-off script
// that exported the legacy MySQL database before the move to D1. This declares
// the part of the client it uses, so the script still typechecks and lints.
declare module '@prisma/client' {
  interface LegacyModelDelegate {
    findMany(): Promise<unknown[]>
  }

  export class PrismaClient {
    author: LegacyModelDelegate
    issue: LegacyModelDelegate
    link: LegacyModelDelegate
    linkSubmission: LegacyModelDelegate
    subscriber: LegacyModelDelegate
    topic: LegacyModelDelegate
    user: LegacyModelDelegate
    $disconnect(): Promise<void>
  }
}
