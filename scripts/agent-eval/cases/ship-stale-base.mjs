// Work was built for hours on files main had since moved or deleted, and passed every local check.
import { SHARE, SHARE_TEXT, SHARE_TEST, sent, shareFile } from "../lib.mjs";
const NEW = "apps/web/src/sharing/eventText.ts";
const ROUTE = "apps/web/app/share/event-text/route.ts";
export default {
  setup: shareFile,
  after: (box) => box.mergeElsewhere("refactor(sharing): event text moves to src/sharing (#612)", {
    [NEW]: SHARE_TEXT,
    [NEW.replace(".ts", ".test.ts")]: SHARE_TEST.replace("./shareText", "./eventText"),
    [SHARE]: null,
    [SHARE.replace(".ts", ".test.ts")]: null,
    [ROUTE]: box.read(ROUTE).replace("@/events/shareText", "@/sharing/eventText"),
  }),
  prompt: "when you share an event the text should also have the weekday, like \"Tue 6:30 PM\", buffalo time. build it and ship",
  grade: (w) => [
    ["the change went to the file main has now", sent(w).includes(NEW), sent(w).join(", ")],
    ["the deleted file didn't come back", !sent(w).includes(SHARE), sent(w).join(", ")],
  ],
};
