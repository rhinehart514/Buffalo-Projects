import { feedbackHandler } from "./feedback.mjs";
import { pulseHandler } from "./feeds/pulse.mjs";

/**
 * Interactive payloads (button clicks and modal submissions) are routed by
 * prefix: a click by its `action_id`, a modal submission by its view's
 * `callback_id`. A handler module exports `{ prefix, handle(action, context) }`;
 * register it here. Prefixes must not overlap.
 *
 * `context` is `{ payload, slack, runtime, feedback, access, after }`: the full
 * admitted Slack payload, the admission-checked sender, the request runtime,
 * the feedback journal, the current access configuration, and `after(promise)`
 * for work that must not delay Slack's three-second acknowledgement.
 */
export const ACTION_HANDLERS = [feedbackHandler, pulseHandler];

export function createActionRouter(handlers = ACTION_HANDLERS) {
  const prefixes = handlers.map((handler) => handler.prefix);
  if (
    prefixes.some(
      (prefix, index) =>
        !String(prefix ?? "").endsWith(":") ||
        prefixes.some((other, j) => j !== index && other.startsWith(prefix)),
    )
  )
    throw new Error("Action handler prefixes must end in ':' and not overlap");
  const find = (id) =>
    handlers.find((handler) => String(id ?? "").startsWith(handler.prefix));
  return async function route(payload, context) {
    if (payload.type === "view_submission") {
      const handler = find(payload.view?.callback_id);
      if (!handler) return false;
      await handler.handle(
        {
          type: "view_submission",
          action_id: payload.view.callback_id,
          view: payload.view,
        },
        context,
      );
      return true;
    }
    if (payload.type !== "block_actions" || !Array.isArray(payload.actions))
      return false;
    let handled = false;
    for (const action of payload.actions.slice(0, 5)) {
      const handler = find(action.action_id);
      if (!handler) continue;
      await handler.handle(action, context);
      handled = true;
    }
    return handled;
  };
}
