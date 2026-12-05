"use client";

import { WaitingBand } from "./WaitingBand";
import css from "./WaitingScreen.module.css";

import { Link } from "@/components/common/Link";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import fi from "@/profile/Instrument.module.css";
import { Screen } from "@/profile/Screen";

/** What is open to a waiting person: the free parts of Buffalo Projects and their account. */
const OPEN_NOW = [
  {
    href: "/jobs",
    name: "Browse jobs",
    says: "Jobs around Buffalo, open to everyone right now.",
  },
  {
    href: "/events",
    name: "See events",
    says: "What’s on around Buffalo in the weeks ahead.",
  },
  {
    href: "/app/settings",
    name: "Account settings",
    says: "Your email, alerts, and deleting your account.",
  },
] as const;

/**
 * What a person waiting in line sees anywhere in the profile: that it opens
 * when they're let in, their place, what they can change, and what is open
 * to them now. Drawn in the profile's own screen, so the ground is the same
 * one they'll land on once they're in.
 */
export function WaitingScreen({ place }: { place: number | null }) {
  return (
    <Screen>
      <div className={css["page"]}>
        <div className={css["lead"]}>
          <div className={fi["header"]}>
            <div className={fi["headerTitle"]}>
              <h1 className={cn(fi["title"], css["title"])}>
                Your profile opens when you’re let in.
              </h1>
            </div>
          </div>
          <p className={css["says"]}>
            Your profile is the public record of what you make in Buffalo: your
            projects, your work and what you’re after.
          </p>
        </div>
        <div className={css["side"]}>
          <WaitingBand place={place} />
          <section className={css["plate"]} aria-labelledby="waiting-open">
            <h2 id="waiting-open" className={css["plateHead"]}>
              Open to you while you wait
            </h2>
            <ul className={css["list"]}>
              {OPEN_NOW.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={css["row"]}>
                    <span className={css["rowWords"]}>
                      <span className={css["rowName"]}>{item.name}</span>
                      <span className={css["rowSays"]}>{item.says}</span>
                    </span>
                    <Icon name="chevronRight" size={16} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </Screen>
  );
}
