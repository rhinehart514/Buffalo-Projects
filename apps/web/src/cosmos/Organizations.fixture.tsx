import {
  moogAnswered,
  moogRead,
  moogUndated,
  moogWithGaps,
} from "./organizations/moogRoles";

import type { EmployerAnswer } from "@/organizationRecord/employerAnswer";
import type { EmployerReadView } from "@/organizations/employerRead";
import { EmployerReadSheet } from "@/organizations/ui/EmployerReadScreen";
import { OpenRoles } from "@/organizations/ui/OpenRoles";

/**
 * The Organization page's roles and an employer's reply, on frozen Moog data
 * (Nov 10, 2026). The real components; nothing here is mounted on a route.
 */

const questions = moogRead.roles
  .filter((role) => role.floor || role.returns > 0)
  .slice(0, 12)
  .map((role, index) => ({
    key: role.key,
    title: role.title,
    why:
      index === 0
        ? "5 people are waiting to hear · up since before Aug 10"
        : role.returns > 0
          ? `Up ${role.days} days · posted again after closing`
          : "Up since before Aug 10",
    answer: null,
    answeredAt: null,
  }));

const reply: EmployerReadView = {
  organizationName: "Moog",
  asked: 8,
  questions,
  expiresAt: "2026-12-10T12:00:00.000Z",
  askAgainDays: 30,
};

/** What publishing does on the server: the answers named become the published ones. */
const publish = (
  answers: Record<string, EmployerAnswer | null>,
): Promise<EmployerReadView> =>
  Promise.resolve({
    ...reply,
    questions: reply.questions.map((question) => {
      const given = answers[question.key];
      return given === undefined
        ? question
        : {
            ...question,
            answer: given,
            answeredAt: given ? new Date().toISOString() : null,
          };
    }),
  });

export default {
  "Open roles": <OpenRoles read={moogRead} moreHref="/jobs/employer/moog" />,
  "Open roles, an employer answer": <OpenRoles read={moogAnswered} />,
  "Open roles, days we did not read": <OpenRoles read={moogWithGaps} />,
  "Open roles, no history": <OpenRoles read={moogUndated} />,
  "Employer reply": <EmployerReadSheet view={reply} onPublish={publish} />,
  "Employer reply, one role": (
    <EmployerReadSheet
      view={{ ...reply, asked: 1, questions: reply.questions.slice(0, 1) }}
      onPublish={publish}
    />
  ),
};
