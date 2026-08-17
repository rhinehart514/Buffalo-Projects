import { IN_PERSON_COHORT } from "@/incubator/openCohort";

/** Public answers shared by the visible FAQ and its structured data. */
export const OPEN_COHORT_FAQ = [
  {
    q: "What is Buffalo Projects?",
    a: "Buffalo Projects helps people in Buffalo and Western New York find useful local opportunities and move unfinished work forward. Right now, it is gathering interest for a planned free, in-person room where people learn and build with AI alongside one another.",
  },
  {
    q: "Is the Buffalo Projects Open Cohort active now?",
    a: "No. The first dates are still being planned. Registering interest means Buffalo Projects will email you when the schedule is ready; it is not an application or a confirmed seat.",
  },
  {
    q: "What format is planned?",
    a: `A free, in-person group of 12 at ${IN_PERSON_COHORT.place}, meeting twice monthly from ${IN_PERSON_COHORT.time}.`,
  },
  {
    q: "Who can register interest?",
    a: "People in Buffalo and Western New York who are learning or building with AI can register interest. Beginners are welcome, and no startup, finished project, GitHub account, or professional title is required.",
  },
  {
    q: "Is there a fee or sales pitch?",
    a: "No. The planned room is free, with no pitches and no paid funnel. Participants decide what to share, and their work stays theirs.",
  },
] as const;
