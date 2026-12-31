export const topicColors: Record<string, string> = {
  Announcements: "#fe6319",
  Articles: "#F531B1",
  Community: "#009BE3",
  "Community & Events": "#009BE3",
  Conference: "#009BE3",
  Events: "#009BE3",
  "Frameworks and Libraries": "#F0950C",
  Libraries: "#F0950C",
  "Libraries and Tools": "#F0950C",
  "Open Source": "#F0950C",
  "Podcasts and Shows": "#27AE60",
  Slides: "#27AE60",
  Talks: "#27AE60",
  "Tools & Open Source": "#F0950C",
  "Tools and Open Source": "#F0950C",
  Tutorials: "#6560E2",
  "Twitter Threads": "#2A9EF2",
  Videos: "#27AE60",
};

export const getTopicColor = (topic: string): string =>
  topicColors[topic] || "#F531B1";

/**
 * Darker shades of the topic colors for text. The originals are too light to
 * read on white; these have a contrast of at least 4.5:1 (WCAG AA) on white and
 * on the page background.
 */
const topicTextColors: Record<string, string> = {
  "#009BE3": "#0073A8",
  "#27AE60": "#1C7C44",
  "#2A9EF2": "#0B6FB8",
  "#6560E2": "#5F5AE1",
  "#F0950C": "#995F08",
  "#F531B1": "#CD0A89",
  "#fe6319": "#C23F01",
};

/** Text version of a color returned by `getTopicColor`. */
export const getTopicTextColor = (topicColor: string): string =>
  topicTextColors[topicColor] ?? topicColor;
