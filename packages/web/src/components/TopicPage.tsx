import { useRef } from "react";

import type { TopicLinksType } from "../types";

import { Sidebar } from "./home/Content/Sidebar";
import { Topic } from "./home/Content/Topic";
import { Header } from "./home/Header";
import { Container } from "./shared/Container";
import { SubmitForm, type SubmitFormHandle } from "./shared/SubmitForm";

interface Props {
  /** Published issue numbers, newest first. */
  issueNumbers: number[];
  pathname: string;
  topicLinks: TopicLinksType[];
  topicsTitles: string[];
  topicTitle: string;
}

export function TopicPage({
  issueNumbers,
  pathname,
  topicLinks,
  topicsTitles,
  topicTitle,
}: Props) {
  const submitFormRef = useRef<SubmitFormHandle>(null);
  const openModal = () => submitFormRef.current?.showModal();

  return (
    <>
      <Header submitModalClickHandler={openModal} />

      <Container>
        <main className="flex" id="main-content">
          <h1 className="sr-only">{topicTitle} – GraphQL Weekly</h1>
          <Topic title={topicTitle} topicLinks={topicLinks} />
          <Sidebar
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
