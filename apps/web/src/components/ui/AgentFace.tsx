/**
 * AgentFace - your team's agent: a rounded square (a circle is a person) in
 * the dark ink, with a prompt in it. One glyph everywhere it acts. `working`
 * breathes the cursor; the caller's word says the rest.
 */

import styles from "./AgentFace.module.css";

export function AgentFace({
  size = 20,
  working,
}: {
  size?: 18 | 20 | 24 | 28;
  working?: boolean | undefined;
}) {
  return (
    <span
      data-slot="agent-face"
      className={styles["agentFace"]}
      data-size={size}
      data-working={working ? "true" : undefined}
      aria-hidden
    >
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m4.5 5.5 3 2.5-3 2.5" />
        <path d="M9 11h3" data-cursor="" />
      </svg>
    </span>
  );
}
