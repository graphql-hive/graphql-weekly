import type { APIRoute } from "astro";

import { getAllIssues, getTopicUrlFriendly } from "../lib/api";
import { absoluteUrl, formatIssueDate, SITE_NAME } from "../lib/seo";

// https://llmstxt.org
export const GET: APIRoute = async () => {
  const { allIssues, topicsList } = await getAllIssues();

  const lines = [
    `# ${SITE_NAME}`,
    "",
    "> A weekly newsletter of the best news, articles and projects about GraphQL, curated by the GraphQL community since 2016.",
    "",
    "Each issue groups hand-picked links (articles, tools and open source, videos, events) by topic. Issue pages link out to the original sources.",
    "",
    `- [Full archive](${absoluteUrl("/llms-full.txt")}): every issue's links with summaries, in one Markdown file`,
    `- [RSS feed](${absoluteUrl("/rss.xml")}): the latest issues with full link lists`,
    "",
    "Every issue and topic page has a Markdown version: add `.md` to the path without the trailing slash, e.g. " +
      absoluteUrl("/issues/429.md") +
      " or " +
      absoluteUrl("/topic/Articles.md") +
      ".",
    "",
    "## GraphQL API",
    "",
    "The archive is also available through a public GraphQL API at https://api.graphqlweekly.com/graphql, for example:",
    "",
    "```graphql",
    "{",
    "  allIssues(limit: 5) {",
    "    number",
    "    date",
    "    topics { title links { title url text } }",
    "  }",
    "}",
    "```",
    "",
    "## Topics",
    "",
    ...Object.entries(topicsList).map(
      ([title, links]) =>
        `- [${title}](${absoluteUrl(`/topic/${getTopicUrlFriendly(title)}/`)}): links from ${links.length} issues`,
    ),
    "",
    "## Issues",
    "",
    ...allIssues.map(
      (issue) =>
        `- [Issue ${issue.number}](${absoluteUrl(`/issues/${issue.number}/`)}): ${formatIssueDate(issue.date)}`,
    ),
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
