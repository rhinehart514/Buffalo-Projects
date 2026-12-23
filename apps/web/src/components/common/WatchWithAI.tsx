"use client";

// "Have your AI watch this" in a list's page bar: opens the person's own
// ChatGPT or Claude with a weekly line about this list. ChatGPT sends it
// straight away (checked Dec 15, 2026); Claude asks for sign-in first and
// keeps the line through it. The line is also copied, in case an assistant
// opens without it. The calendar is the same list for someone who wants
// dates, not an assistant.

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { BellSimple, CalendarPlus } from "@/icons";

/** One assistant: its name, the link that opens it, and the line it opens with. */
export interface WatchHost {
  readonly label: string;
  readonly href: string;
  readonly prompt: string;
}

interface Props {
  hosts: readonly WatchHost[];
  /** The same list as a webcal:// subscription; left out where the page bar already has one. */
  calendarUrl?: string | null;
  className?: string;
}

async function copyLine(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    say({
      text: "Line copied too, in case it isn't typed in",
      irreversible: true,
    });
  } catch {
    // Opening the assistant is the move; the copy is only a fallback.
  }
}

export function WatchWithAI({ hosts, calendarUrl = null, className }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="link"
            size="content"
            className={className}
            aria-label="Have your AI watch this"
          />
        }
      >
        <BellSimple aria-hidden="true" className="size-4 sm:mr-1.5" />
        <span className="sr-only sm:not-sr-only">Have your AI watch this</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {hosts.map(({ label, href, prompt }) => (
          <DropdownMenuItem
            key={label}
            render={<a href={href} target="_blank" rel="noopener noreferrer" />}
            onClick={() => void copyLine(prompt)}
          >
            Every Monday in {label}
          </DropdownMenuItem>
        ))}
        {calendarUrl ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<a href={calendarUrl} />}>
              <CalendarPlus aria-hidden="true" className="size-4" />
              Add the dates to my calendar
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
