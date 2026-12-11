import type { IssueType, TopicLinksType } from "../types";

export const SITE_URL = "https://www.graphqlweekly.com";
export const SITE_NAME = "GraphQL Weekly";
export const DEFAULT_IMAGE = `${SITE_URL}/og-image.png`;

const DESCRIPTION_MAX_LENGTH = 160;

export function absoluteUrl(path: string): string {
  return new URL(path, SITE_URL).href;
}

export function formatIssueDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  });
}

function truncate(text: string, max = DESCRIPTION_MAX_LENGTH): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,:;·\s]+$/, "")}…`;
}

function linkTitles(issue: IssueType): string[] {
  return issue.topics
    .flatMap((topic) =>
      [...topic.links].sort((a, b) => a.position - b.position),
    )
    .map((link) => link.title?.trim() ?? "")
    .filter((title) => title !== "");
}

export function issueTitle(issue: IssueType): string {
  return `${SITE_NAME} Issue ${issue.number} – ${formatIssueDate(issue.date)}`;
}

export function issueDescription(issue: IssueType): string {
  if (issue.description?.trim()) return truncate(issue.description.trim());
  const titles = linkTitles(issue);
  if (titles.length === 0) {
    return `Issue ${issue.number} of ${SITE_NAME}, the weekly newsletter of GraphQL news, articles and projects.`;
  }
  return truncate(`Issue ${issue.number}: ${titles.join(" · ")}`);
}

export function topicDescription(
  topicTitle: string,
  topicLinks: TopicLinksType[],
): string {
  const linkCount = topicLinks.reduce((n, t) => n + t.links.length, 0);
  return truncate(
    `${topicTitle}: ${linkCount} GraphQL links curated across ${topicLinks.length} issues of ${SITE_NAME}, the weekly newsletter of GraphQL news, articles and projects.`,
  );
}

const publisher = {
  "@type": "Organization",
  logo: {
    "@type": "ImageObject",
    url: absoluteUrl("/favicons/apple-touch-icon.png"),
  },
  name: SITE_NAME,
  sameAs: ["https://x.com/graphqlweekly"],
  url: `${SITE_URL}/`,
};

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        description:
          "A weekly newsletter of the best news, articles and projects about GraphQL.",
        name: SITE_NAME,
        publisher,
        url: `${SITE_URL}/`,
      },
      { ...publisher, "@id": `${SITE_URL}/#organization` },
    ],
  };
}

export function issueJsonLd(issue: IssueType, canonical: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    author: issue.author
      ? { "@type": "Person", name: issue.author.name }
      : { "@type": "Organization", name: SITE_NAME, url: `${SITE_URL}/` },
    datePublished: issue.date,
    description: issueDescription(issue),
    headline: issueTitle(issue),
    image: DEFAULT_IMAGE,
    isPartOf: { "@type": "Periodical", name: SITE_NAME, url: `${SITE_URL}/` },
    mainEntityOfPage: canonical,
    publisher,
    url: canonical,
  };
}

export function topicJsonLd(
  topicTitle: string,
  topicLinks: TopicLinksType[],
  canonical: string,
) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    description: topicDescription(topicTitle, topicLinks),
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: `${SITE_URL}/` },
    name: `${topicTitle} – ${SITE_NAME}`,
    url: canonical,
  };
}

/** Serialize JSON-LD safely for embedding in a <script> tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replaceAll("<", String.raw`<`)
    .replaceAll(">", String.raw`>`)
    .replaceAll("&", String.raw`&`);
}
