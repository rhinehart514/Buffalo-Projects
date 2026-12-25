import type { SourceConnector } from "@buffalo/schema";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as actions from "./actions";
import { SourcePanel } from "./SourcePanel";

import type { YourProject } from "@/profile/public/record/ownerActions";
import * as ownerClient from "@/profile/public/record/ownerClient";

const signIn = vi.spyOn(actions, "signInAtSquare");
vi.spyOn(ownerClient, "ownerToken").mockResolvedValue(
  "a-made-up-session-token",
);

// SAFETY: the panel reads only these of a project.
const stall = {
  project: {
    id: "p1",
    name: "Pierogi stall",
    path: "/projects/pierogi-stall",
    stage: "building",
  },
} as YourProject;

const stripe: actions.ConnectorOffer = {
  connector: "stripe",
  name: "Stripe",
  fills: [],
  howTo: "Make a restricted key.",
  needsSite: false,
  signsIn: false,
};
const square: actions.ConnectorOffer = {
  ...stripe,
  connector: "square",
  name: "Square",
  howTo: "Sales totals only.",
  signsIn: true,
};

function open(
  offers: readonly actions.ConnectorOffer[],
  connector: SourceConnector,
  canStoreKeys = true,
) {
  render(
    <SourcePanel
      item={stall}
      projects={[stall]}
      r={undefined}
      rows={[]}
      offers={offers}
      connector={connector}
      asked={false}
      owner
      canStoreKeys={canStoreKeys}
      phone={false}
      onPick={() => {}}
      onClose={() => {}}
      onConnected={async () => {}}
      onRemove={async () => {}}
    />,
  );
}

beforeEach(() => {
  signIn.mockReset();
});

describe("connecting Square", () => {
  it("offers Square's own sign-in, with no key to paste", async () => {
    signIn.mockResolvedValue({
      ok: false,
      error: "You can’t change this project.",
    });
    open([stripe, square], "square");
    expect(screen.queryByLabelText(/key/i)).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Sign in at Square" }),
    );
    expect(signIn).toHaveBeenCalledWith("a-made-up-session-token", "p1");
    // A refusal is said in place, and the button works again.
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You can’t change this project.",
    );
    expect(
      screen.getByRole("button", { name: "Sign in at Square" }),
    ).toBeEnabled();
  });

  it("isn't named while it isn't offered", () => {
    open([stripe], "stripe");
    expect(screen.getByLabelText("Restricted key")).toBeInTheDocument();
    expect(screen.queryByText(/square/i)).not.toBeInTheDocument();
  });

  it("can't start while the server has nothing to seal with", () => {
    open([square], "square", false);
    expect(
      screen.getByRole("button", { name: "Sign in at Square" }),
    ).toBeDisabled();
  });
});
