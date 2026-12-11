import type { TopicLinksType } from "../../../types";

import { TopicArticle } from "../../shared/Topics/TopicArticle";
// Local
import { TopicBox } from "../../shared/Topics/TopicBox";
import { getTopicColor } from "../topicColors";
import { ContentWrapper } from "./style";

type Props = {
  title: string;
  topicLinks: TopicLinksType[];
};

/** How many of a topic's most recent issues its page shows. */
export const TOPIC_PAGE_ISSUE_LIMIT = 11;

export const Topic = ({ title, topicLinks }: Props) => {
  return (
    <ContentWrapper>
      {topicLinks.slice(0, TOPIC_PAGE_ISSUE_LIMIT).map((topicLinkObject) => {
        return (
          <TopicBox
            articles={topicLinkObject.links.map((link) => (
              <TopicArticle
                key={link.title}
                text={link.text}
                title={link.title}
                topicColor={getTopicColor(title)}
                url={link.url}
              />
            ))}
            issueDate={`• ${formatDate(topicLinkObject.issueDate)}`}
            issueNumber={topicLinkObject.issueNumber}
            key={topicLinkObject.issueNumber}
            topicColor={getTopicColor(title)}
            topicTitle={title}
          />
        );
      })}
    </ContentWrapper>
  );
};

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
