import type { APIRoute } from "astro";

import { getAllIssues } from "../lib/api";
import { issueToMarkdown } from "../lib/markdown";
import { SITE_NAME } from "../lib/seo";

// https://llmstxt.org: every issue's links, newest first, in one file.
export const GET: APIRoute = async () => {
  const { allIssues } = await getAllIssues();

  const body = [
    `# ${SITE_NAME}`,
    "",
    "> A weekly newsletter of the best news, articles and projects about GraphQL. Every published issue, newest first, with each link's title, URL and summary.",
    "",
    ...allIssues.map((issue) => issueToMarkdown(issue, 2)),
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
