import {
  expect,
  type Locator,
  type Page,
  type Response,
} from "@playwright/test";

import { CMS_URL } from "./urls.ts";

/**
 * Body of a GraphQL-over-HTTP response. Response predicates see every
 * `/graphql` response on the page, so `TData` fields should be optional.
 */
export interface GraphQLBody<TData> {
  data?: TData | null;
  errors?: unknown[];
}

/** Reads a GraphQL response body, resolving to `null` if it isn't JSON. */
export async function readGraphQLBody<TData>(
  res: Response,
): Promise<GraphQLBody<TData> | null> {
  return (await res.json().catch(() => null)) as GraphQLBody<TData> | null;
}

/**
 * Opens the CMS index and navigates to the most recent issue.
 *
 * A click that lands while the page is still hydrating can be lost, leaving
 * the test on the index page, so the click is retried until the URL changes.
 */
export async function openLatestIssue(page: Page): Promise<void> {
  await page.goto(CMS_URL);
  await expect(page.getByText(/\d+ issues/)).toBeVisible({ timeout: 15_000 });
  await clickIssueLink(page, page.locator('a[href^="/issue/"]').first());
}

/** Clicks an issue link on the CMS index until the issue page is open. */
async function clickIssueLink(page: Page, link: Locator): Promise<void> {
  const issueUrl = /\/issue\//;
  await expect(async () => {
    if (!issueUrl.test(page.url())) await link.click({ timeout: 2000 });
    await page.waitForURL(issueUrl, { timeout: 3000, waitUntil: "commit" });
  }).toPass({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Publish" })).toBeVisible({
    timeout: 15_000,
  });
}

/**
 * Creates a fresh issue and navigates to it.
 * Provides test isolation - each test gets its own clean issue.
 */
export async function createFreshIssue(page: Page): Promise<string> {
  await page.goto(CMS_URL);
  await expect(page.getByText(/\d+ issues/)).toBeVisible({ timeout: 15_000 });

  const issueLinks = page.locator('a[href^="/issue/"]');
  const initialCount = await issueLinks.count();

  const issueInput = page.getByPlaceholder("Number");
  const issueNum = await issueInput.inputValue();

  const addIssueBtn = page.getByRole("button", { name: "Add Issue" });
  await expect(addIssueBtn).toBeEnabled();

  // Retry click until issue is created (handles hydration)
  await expect(async () => {
    await addIssueBtn.click();
    const newCount = await issueLinks.count();
    expect(newCount).toBeGreaterThan(initialCount);
  }).toPass({ timeout: 5000 });

  // Navigate to the new issue - wait for real ID (not temp-xxx)
  const newIssueLink = page
    .locator('a[href^="/issue/"]')
    .filter({ hasText: `#${issueNum}` })
    .first();

  await expect(async () => {
    const href = await newIssueLink.getAttribute("href");
    expect(href).not.toContain("temp-");
  }).toPass({ timeout: 10_000 });

  await clickIssueLink(page, newIssueLink);

  return issueNum;
}
