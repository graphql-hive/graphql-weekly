import type { APIRoute, GetStaticPaths } from "astro";

import type { IssueType } from "../../types";

import { getAllIssues } from "../../lib/api";
import { issueToMarkdown, markdownResponse } from "../../lib/markdown";

// Markdown twin of /issues/[number]/ for agents. public/_headers points its
// rel=canonical at the HTML page so it doesn't compete with it in search.
export const getStaticPaths = (async () => {
  const { allIssues } = await getAllIssues();
  return allIssues.map((issue) => ({
    params: { number: String(issue.number) },
    props: { issue },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ issue: IssueType }> = ({ props }) =>
  markdownResponse(issueToMarkdown(props.issue));
