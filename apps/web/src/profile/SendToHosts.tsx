"use client";

import { Link } from "next-view-transitions";

import { DAY } from "./listsModel";
import b from "./ProjectBold.module.css";
import type { SendHost } from "./projectSends";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Thumb } from "@/components/ui/Thumb";

/**
 * Who to send it to next: the people hosting what's coming up in Buffalo,
 * each one press from the send sheet with their name already in it.
 */
export function SendToHosts({
  hosts,
  onSend,
}: {
  hosts: readonly SendHost[];
  onSend: (host: string) => void;
}) {
  return (
    <section className={b["opened"]} aria-labelledby="project-send-to">
      <div className={b["openedHead"]}>
        <h2 id="project-send-to">Who to send this to</h2>
        <span>Hosting what’s coming up in Buffalo</span>
      </div>
      <ul className={b["hosts"]}>
        {hosts.map(({ host, call }) => (
          <li key={host}>
            <Thumb name={call.name} picture={call.image} mark={call.mark} />
            <span className={b["sendWho"]}>
              <b>{host}</b>
              <Link
                href={call.href}
                {...(call.external
                  ? { target: "_blank", rel: "noreferrer" }
                  : {})}
              >
                {call.name}
                {call.closes
                  ? ` · ${DAY.format(new Date(`${call.closes}T17:00:00Z`))}`
                  : ""}
              </Link>
            </span>
            <Button
              variant="move-quiet"
              size="sm"
              aria-label={`Send to ${host}`}
              onClick={() => onSend(host)}
            >
              Send
            </Button>
          </li>
        ))}
      </ul>
      <Link href="/events" className={b["all"]}>
        Everything coming up in Buffalo
        <Icon name="chevronRight" size={14} />
      </Link>
    </section>
  );
}
