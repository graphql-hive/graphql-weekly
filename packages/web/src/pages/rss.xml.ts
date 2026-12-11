import type { APIRoute } from "astro";

import rss from "@astrojs/rss";

import { getAllIssues } from "../lib/api";
import { issueDescription, issueTitle, SITE_NAME, SITE_URL } from "../lib/seo";

const FEED_SIZE = 50;

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export const GET: APIRoute = async () => {
  const { allIssues } = await getAllIssues();

  return rss({
    customData: "<language>en</language>",
    description:
      "A weekly newsletter of the best news, articles and projects about GraphQL",
    items: allIssues.slice(0, FEED_SIZE).map((issue) => ({
      content: issue.topics
        .filter((topic) => topic.links.length > 0)
        .map(
          (topic) =>
            `<h2>${escapeHtml(topic.title)}</h2><ul>${[...topic.links]
              .sort((a, b) => a.position - b.position)
              .map(
                (link) =>
                  `<li><a href="${escapeHtml(link.url)}">${escapeHtml(link.title ?? link.url)}</a>${link.text ? `<p>${escapeHtml(link.text)}</p>` : ""}</li>`,
              )
              .join("")}</ul>`,
        )
        .join(""),
      description: issueDescription(issue),
      link: `/issues/${issue.number}/`,
      pubDate: new Date(issue.date),
      title: issueTitle(issue),
    })),
    site: SITE_URL,
    title: SITE_NAME,
  });
};
