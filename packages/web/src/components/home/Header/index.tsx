import type { CSSProperties } from "react";

import { Container } from "../../shared/Container";
import { Nav } from "../../shared/Nav";
import { Slack } from "../../vectors/Slack";
import { Twitter } from "../../vectors/Twitter";
import { Subscription } from "../Subscription";

type Props = {
  /** Render the tagline as the page's <h1>. Only the homepage does this; other pages have their own h1. */
  isTaglineHeading?: boolean;
  submitModalClickHandler: () => void;
};

export const Header = (props: Props) => {
  const Tagline = props.isTaglineHeading ? "h1" : "p";
  return (
    <>
      <style>{`
        header.header-bg {
          background-image: url(/header-bg.svg);
        }
        @media (max-width: 1000px) {
          header.header-bg {
            background-image: url(/header-bg-mobile.jpg);
          }
        }
      `}</style>
      <header className="header-bg bg-[#d60690] bg-no-repeat bg-top bg-center min-h-[595px] pb-[100px] md:pb-0">
        <Nav submitModalClickHandler={props.submitModalClickHandler} />

        <div
          className="shrink-0 h-(--height-mobile) md:h-(--height-desktop)"
          style={
            {
              "--height-desktop": "80px",
              "--height-mobile": "27px",
            } as CSSProperties
          }
        />

        <Container>
          <Tagline className="m-0 mx-auto max-w-[667px] font-normal text-2xl leading-[1.33] md:text-[44px] md:leading-[1.1] text-center text-white px-[17px] md:px-0 [&_strong]:font-medium">
            A weekly newsletter of the best <strong>news</strong>,{" "}
            <strong>articles</strong> and <strong>projects</strong> about
            GraphQL
          </Tagline>

          <div
            className="shrink-0 h-(--height-mobile) md:h-(--height-desktop)"
            style={
              {
                "--height-desktop": "56px",
                "--height-mobile": "32px",
              } as CSSProperties
            }
          />

          <Subscription />

          <div className="w-auto flex justify-center mt-10 px-[50px] md:hidden">
            <a
              className="w-auto h-[22px] flex items-center font-medium leading-none text-lg text-white [&_svg]:mr-4 [&_svg]:opacity-80 [&_path]:stroke-white"
              href="https://twitter.com/graphqlweekly"
              rel="noopener noreferrer"
              target="_blank"
            >
              <Twitter />
              Twitter
              <span className="sr-only">(opens in new tab)</span>
            </a>
            <a
              className="w-auto h-[22px] flex items-center font-medium leading-none text-lg text-white [&_svg]:mr-4 [&_svg]:opacity-80 [&_path]:stroke-white ml-10"
              href="https://discord.graphql.org/"
              rel="noopener noreferrer"
              target="_blank"
            >
              <Slack stroke="#ffffff" />
              Slack
              <span className="sr-only">(opens in new tab)</span>
            </a>
          </div>
        </Container>
      </header>
    </>
  );
};
