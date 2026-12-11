import type { IssueType, TopicLinksType } from "../types";

import { absoluteUrl, formatIssueDate, issueTitle, SITE_NAME } from "./seo";

/** Escape characters that would break Markdown link text. */
function escapeLinkText(text: string): string {
  return text.replaceAll(/([[\]\\])/g, String.raw`\$1`);
}

function oneLine(text: string): string {
  return text.replaceAll(/\s+/g, " ").trim();
}

function linkLine(link: { text?: string; title?: string; url: string }) {
  const title = escapeLinkText(oneLine(link.title || link.url));
  const text = link.text ? oneLine(link.text) : "";
  return text
    ? `- [${title}](${link.url}): ${text}`
    : `- [${title}](${link.url})`;
}

/**
 * An issue as Markdown, for agents and LLMs.
 * @param headingLevel level of the issue heading (1 for standalone files, 2 when concatenated)
 */
export function issueToMarkdown(issue: IssueType, headingLevel = 1): string {
  const h = "#".repeat(headingLevel);
  const lines = [
    `${h} ${issueTitle(issue)}`,
    "",
    `Source: ${absoluteUrl(`/issues/${issue.number}/`)}`,
    "",
  ];
  for (const topic of issue.topics) {
    if (topic.links.length === 0) continue;
    lines.push(`${h}# ${topic.title}`, "");
    for (const link of [...topic.links].sort(
      (a, b) => a.position - b.position,
    )) {
      lines.push(linkLine(link));
    }
    lines.push("");
  }
  return lines.join("\n");
}

export function topicToMarkdown(
  topicTitle: string,
  topicLinks: TopicLinksType[],
  canonical: string,
): string {
  const lines = [
    `# ${topicTitle} – ${SITE_NAME}`,
    "",
    `Source: ${canonical}`,
    "",
  ];
  for (const entry of topicLinks) {
    lines.push(
      `## Issue ${entry.issueNumber} – ${formatIssueDate(entry.issueDate)}`,
      "",
      ...entry.links.map((link) => linkLine(link)),
      "",
    );
  }
  return lines.join("\n");
}

export function markdownResponse(body: string): Response {
  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
