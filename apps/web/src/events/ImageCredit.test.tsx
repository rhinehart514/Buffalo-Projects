import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EventImageCredit } from "./ImageCredit";

const event = {
  imagePath: "/events/buffalo-code-coffee-20260809.jpg",
  imageSourceUrl:
    "https://secure-content.meetupstatic.com/images/classic-events/535402167/676x676.jpg",
  sourceUrl: "https://www.meetup.com/buffalo-code-and-coffee/events/1/",
};

describe("EventImageCredit", () => {
  it("names the host's site and links the picture it published", () => {
    const { container } = render(<EventImageCredit event={event} />);
    expect(container).toHaveTextContent("Image from meetup.com");
    expect(screen.getByRole("link", { name: "meetup.com" })).toHaveAttribute(
      "href",
      event.imageSourceUrl,
    );
  });

  it("says nothing when the event shows no picture of its own", () => {
    const { container } = render(
      <EventImageCredit
        event={{ ...event, imagePath: null, imageSourceUrl: null }}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
