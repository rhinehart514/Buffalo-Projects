"use client";

import type { BuildWorkspaceController } from "./client";
import { TextField, valueOf } from "./Fields";

import { buildAreaHref } from "@/components/public/buildArea";
import { Button } from "@/components/ui/Button";

export function ResponsesPanel({
  controller,
}: {
  controller: BuildWorkspaceController;
}) {
  const data = controller.data;
  if (!data) {
    return null;
  }
  return (
    <section className="build-panel" aria-labelledby="responses-title">
      <h2 id="responses-title">Replies around the work</h2>
      <p>
        These conversations are private to the responder and the Project owner.
        They do not grant Project or cohort access.
      </p>
      <h3>Received</h3>
      {!data.responses.received.length ? (
        <p className="build-empty">
          No responses yet. A public ask gives people a concrete way to help.
        </p>
      ) : null}
      <div className="build-records">
        {data.responses.received.map((response) => (
          <article
            className="build-record"
            key={`${response.id}-${response.revision}`}
          >
            <h3>{response.senderName}</h3>
            <a href={`/asks/${response.askId}`}>Related ask</a>
            <p>{response.message}</p>
            {response.recipientReply ? (
              <p>
                <strong>Your reply:</strong> {response.recipientReply}
              </p>
            ) : null}
            <small>{response.status}</small>
            {response.status !== "closed" && response.status !== "withdrawn" ? (
              <form
                className="build-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  void controller.send(
                    "/api/building/responses",
                    JSON.stringify({
                      action: "reply",
                      id: response.id,
                      expectedRevision: response.revision,
                      message: valueOf(form, "reply"),
                    }),
                    "Reply saved privately. No email was sent.",
                  );
                }}
              >
                <TextField
                  label="Your reply"
                  name="reply"
                  multiline
                  required
                  value={response.recipientReply ?? ""}
                />
                <div className="build-actions">
                  <Button type="submit" disabled={controller.busy}>
                    Reply privately
                  </Button>
                  <Button
                    variant="outline"
                    disabled={controller.busy}
                    onClick={() => {
                      void controller.send(
                        "/api/building/responses",
                        JSON.stringify({
                          action: "close",
                          id: response.id,
                          expectedRevision: response.revision,
                        }),
                        "Conversation closed.",
                      );
                    }}
                  >
                    Close conversation
                  </Button>
                </div>
              </form>
            ) : null}
          </article>
        ))}
      </div>
      <h3 className="build-divider">Sent</h3>
      {!data.responses.sent.length ? (
        <p className="build-empty">
          You have not responded to an ask.{" "}
          <a href={buildAreaHref("asks")}>Browse public asks</a>.
        </p>
      ) : null}
      <div className="build-records">
        {data.responses.sent.map((response) => (
          <article className="build-record" key={response.id}>
            <a href={`/asks/${response.askId}`}>Related ask</a>
            <p>{response.message || "Response withdrawn"}</p>
            {response.recipientReply ? (
              <p>
                <strong>Owner’s reply:</strong> {response.recipientReply}
              </p>
            ) : null}
            <small>{response.status}</small>
            {response.status !== "withdrawn" ? (
              <Button
                variant="outline"
                disabled={controller.busy}
                onClick={() => {
                  void controller.send(
                    "/api/building/responses",
                    JSON.stringify({
                      action: "withdraw",
                      id: response.id,
                      expectedRevision: response.revision,
                    }),
                    "Response withdrawn and stored message content cleared. Copies already seen or exported cannot be recalled.",
                  );
                }}
              >
                Withdraw my response
              </Button>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}
