import type { APIRoute, GetStaticPaths } from "astro";

import type { TopicLinksType } from "../../types";

import { getAllIssues, getTopicUrlFriendly } from "../../lib/api";
import { markdownResponse, topicToMarkdown } from "../../lib/markdown";
import { absoluteUrl } from "../../lib/seo";

// Markdown twin of /topic/[slug]/ with every link in the topic, not just the
// latest issues the HTML page shows.
export const getStaticPaths = (async () => {
  const { topicsList } = await getAllIssues();
  return Object.entries(topicsList)
    .map(([topicTitle, topicLinks]) => ({
      params: { slug: getTopicUrlFriendly(topicTitle) },
      props: { topicLinks, topicTitle },
    }))
    .filter(({ params }) => params.slug.length > 0);
}) satisfies GetStaticPaths;

export const GET: APIRoute<{
  topicLinks: TopicLinksType[];
  topicTitle: string;
}> = ({ params, props }) =>
  markdownResponse(
    topicToMarkdown(
      props.topicTitle,
      props.topicLinks,
      absoluteUrl(`/topic/${params.slug}/`),
    ),
  );
