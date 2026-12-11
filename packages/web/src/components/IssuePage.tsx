import { useRef } from "react";

import type { IssueType } from "../types";

import { Issue } from "./home/Content/Issue";
import { Sidebar } from "./home/Content/Sidebar";
import { Header } from "./home/Header";
import { Container } from "./shared/Container";
import { SubmitForm, type SubmitFormHandle } from "./shared/SubmitForm";

interface Props {
  firstIssueNumber: number;
  isHomepage?: boolean;
  issue: IssueType;
  /** Published issue numbers, newest first. */
  issueNumbers: number[];
  pathname: string;
  topicsTitles: string[];
}

export function IssuePage({
  firstIssueNumber,
  isHomepage,
  issue,
  issueNumbers,
  pathname,
  topicsTitles,
}: Props) {
  const submitFormRef = useRef<SubmitFormHandle>(null);
  const openModal = () => submitFormRef.current?.showModal();

  return (
    <>
      <Header
        isTaglineHeading={isHomepage}
        submitModalClickHandler={openModal}
      />

      <Container>
        <main className="flex" id="main-content">
          <Issue
            firstIssueNumber={firstIssueNumber}
            isIssueTagHeading={!isHomepage}
            issue={issue}
            lastIssueNumber={issueNumbers[0]}
          />
          <Sidebar
            currentIssueNumber={issue.number}
            issueNumbers={issueNumbers}
            pathname={pathname}
            submitModalClickHandler={openModal}
            topicsTitles={topicsTitles}
          />
        </main>
      </Container>

      <SubmitForm ref={submitFormRef} />
    </>
  );
}
