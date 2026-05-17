# Product Judgment and Opportunity Matching

> 2026 product policy for Buffalo Projects: recognize low-bar artifacts early,
> then judge maturity through evidence of motion, usage, and credibility.

## 13.1 Principle

Buffalo does not judge builders by credentials, polish, or startup theater.
Buffalo judges by evidence of motion:

1. Did they make something inspectable?
2. Did they expose it to reality?
3. Did they learn or change because of that reality?
4. Can another person or source verify any of it?
5. Does the work create opportunity for the builder or others?

AI makes polished artifacts cheap. The durable signal is contact with reality.

## 13.2 `hasProduct` is deliberately low bar

`hasProduct` means:

> The builder has made something inspectable that someone else can understand,
> test, use, or review.

It does **not** mean traction, revenue, product-market fit, or a polished
startup.

Qualifying artifacts:

- Deployed app or working demo.
- GitHub repo with enough context to inspect.
- Figma or clickable prototype.
- Notion/manual workflow used with a real person.
- Landing page with a clear offer.
- Service/offline process with evidence.
- Content product, newsletter, dataset, script, tool, event, or physical sample.
- Evidence-backed milestone even when the product is not software.

Non-qualifying artifacts:

- Idea only.
- Pitch only.
- Logo/name only.
- Generated mockup with no user-facing flow.
- "I want to build X" with no artifact.

In code, this is represented by:

```ts
hasProduct = artifact.exists && artifact.isInspectable;
```

The implementation lives in `apps/web/src/services/productJudgment.ts`.

## 13.3 Evidence maturity ladder

Buffalo separates "has a product" from "has mature evidence."

| Stage | Name     | Meaning                                        | Bar         |
| ----- | -------- | ---------------------------------------------- | ----------- |
| 0     | Intent   | Has an idea or direction                       | very low    |
| 1     | Artifact | Has something inspectable                      | low         |
| 2     | Usage    | Someone outside the builder has touched it     | medium      |
| 3     | Signal   | There is evidence of value                     | medium-high |
| 4     | Traction | Repeated use, revenue, adoption, or dependency | high        |
| 5     | Leverage | The work creates opportunity for others        | highest     |

The API should expose both:

- `hasProduct`: low-bar Stage 1 boolean.
- `productJudgment`: richer maturity profile.

Current shape:

```ts
type ProductJudgment = {
  stage: 0 | 1 | 2 | 3 | 4 | 5;
  stageName:
    | "intent"
    | "artifact"
    | "usage"
    | "signal"
    | "traction"
    | "leverage";
  hasProduct: boolean;
  confidence: "self_reported" | "evidence_linked" | "third_party" | "verified";
  signals: {
    artifact: number;
    usage: number;
    iteration: number;
    userProject: number;
    marketPull: number;
    credibility: number;
    momentum: number;
  };
  evidence: string[];
  gaps: string[];
  nextBestAction: string;
};
```

## 13.4 Product surfaces

### Application diagnostics

Admissions diagnostics stay simple:

- `hasIdea`: can describe a direction.
- `talkedToUsers`: has had at least one real discovery conversation.
- `hasProduct`: has an inspectable artifact.
- `hasRealUsers`: someone outside the builder has used, tested, paid for, or
  depended on it.

These are triage signals, not final judgment.

### Builder scores

`GET /api/builder/scores` returns the existing deterministic scores plus
`productJudgment`. Existing scores remain useful for ranking dimensions like
standout, AI fluency, operator behavior, internship readiness, founder
potential, and cohort readiness.

### Page strength

`GET /api/builder/me/page-strength` returns completion scoring plus
`productJudgment`. Page strength tells a builder how complete the page is.
Product judgment tells the builder what maturity stage the evidence supports.

## 13.5 Opportunity matching direction

Opportunity matching is coming soon and should be open sourced as a standalone,
portable engine.

Goal:

```ts
match(person, opportunity) => {
  score,
  confidence,
  reasons,
  missingRequirements,
  recommendedNextStep
}
```

The matcher should be useful outside Buffalo:

- scholarships
- grants
- jobs
- internships
- fellowships
- mentors
- collaborators
- local programs

Inputs should support:

- skills
- interests
- evidence
- location
- availability
- stage
- goals
- constraints
- opportunity requirements
- deadlines
- eligibility rules

The output must explain itself. A user should see:

> Strong match because you have a public food business project, two sales
> milestones, and interest in local grants. Missing: nonprofit partner
> requirement.

The matcher should help people find what they are looking for, not simply rank
opportunities by tags.

## 13.6 Guardrails

- Never treat `hasProduct` as traction.
- Never hide the confidence level behind a single score.
- Prefer evidence-backed milestones over text-only activity.
- Prefer third-party usage/vouches over self-report.
- Prefer explainable deterministic rules until there is ground truth to
  calibrate against.
- Keep human review for admissions, high-stakes opportunities, and suspicious
  claims.
