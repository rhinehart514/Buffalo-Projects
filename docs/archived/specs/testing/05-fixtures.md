# 05 · Test Fixtures

> Test data factories, seeding, cleanup, and data generation strategies.

## Purpose

Good test data is the foundation of reliable tests. This spec covers how to create realistic, isolated test data that doesn't leak between tests and accurately represents production scenarios.

## Dependencies

- `01-strategy.md` — testing philosophy
- `02-unit.md` — unit test patterns
- Zod schemas from backend specs
- Faker.js for realistic data

---

## 5.1 Factory pattern

### Basic factory

```ts
// apps/web/src/test/factories/builder.ts
import { faker } from "@faker-js/faker";
import { v4 as uuid } from "uuid";
import type { Builder } from "@/types";

export function createTestBuilder(overrides: Partial<Builder> = {}): Builder {
  const id = overrides.id || uuid();

  return {
    id,
    email: faker.internet.email(),
    name: faker.person.fullName(),
    handle: faker.internet
      .userName()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, ""),
    bio: faker.lorem.sentence(),
    avatarUrl: faker.image.avatar(),
    linkedInUrl: `https://linkedin.com/in/${faker.internet.userName()}`,
    status: "active",
    chapterId: "buffalo-flagship",
    cohortId: null,
    podId: null,
    lastActivityAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}
```

### Factory with relationships

```ts
// apps/web/src/test/factories/project.ts
export function createTestProject(
  builderId: string,
  overrides: Partial<Project> = {},
): Project {
  return {
    id: uuid(),
    builderId,
    name: faker.company.name(),
    tagline: faker.company.catchPhrase(),
    description: faker.lorem.paragraphs(2),
    url: faker.internet.url(),
    logoUrl: faker.image.urlLoremFlickr({ category: "business" }),
    status: "active",
    visibility: "public",
    tags: faker.helpers.arrayElements(
      ["saas", "marketplace", "fintech", "healthtech"],
      2,
    ),
    metrics: [],
    viewCount: faker.number.int({ min: 0, max: 1000 }),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// With milestones
export function createTestProjectWithMilestones(
  builderId: string,
  milestoneCount = 3,
): { project: Project; milestones: Milestone[] } {
  const project = createTestProject(builderId);

  const milestones = Array(milestoneCount)
    .fill(null)
    .map((_, i) =>
      createTestMilestone(builderId, project.id, {
        createdAt: new Date(Date.now() - i * 7 * 24 * 60 * 60 * 1000), // Weekly
      }),
    );

  return { project, milestones };
}
```

### Factory with variants

```ts
// apps/web/src/test/factories/vouch.ts
export const vouchFactory = {
  skill: (overrides: Partial<Vouch> = {}): Vouch => ({
    id: uuid(),
    type: "skill",
    skillTag: faker.helpers.arrayElement([
      "react",
      "typescript",
      "python",
      "sales",
    ]),
    content: faker.lorem.sentence(),
    fromBuilderId: uuid(),
    toBuilderId: uuid(),
    status: "verified",
    createdAt: new Date(),
    ...overrides,
  }),

  character: (overrides: Partial<Vouch> = {}): Vouch => ({
    id: uuid(),
    type: "character",
    characterTrait: faker.helpers.arrayElement([
      "reliable",
      "creative",
      "persistent",
    ]),
    content: faker.lorem.sentences(2),
    fromBuilderId: uuid(),
    toBuilderId: uuid(),
    status: "verified",
    createdAt: new Date(),
    ...overrides,
  }),

  work: (overrides: Partial<Vouch> = {}): Vouch => ({
    id: uuid(),
    type: "work",
    projectId: uuid(),
    content: faker.lorem.paragraph(),
    fromBuilderId: uuid(),
    toBuilderId: uuid(),
    status: "verified",
    createdAt: new Date(),
    ...overrides,
  }),
};
```

---

## 5.2 Zod-driven factories

### Generate from schema

```ts
// apps/web/src/test/factories/fromSchema.ts
import { z } from "zod";
import { faker } from "@faker-js/faker";

type ZodShape = z.ZodRawShape;

export function createFromSchema<T extends z.ZodObject<ZodShape>>(
  schema: T,
  overrides: Partial<z.infer<T>> = {},
): z.infer<T> {
  const shape = schema.shape;
  const generated: Record<string, unknown> = {};

  for (const [key, fieldSchema] of Object.entries(shape)) {
    if (key in overrides) {
      generated[key] = overrides[key as keyof typeof overrides];
      continue;
    }

    generated[key] = generateForZodType(fieldSchema as z.ZodTypeAny);
  }

  return schema.parse(generated);
}

function generateForZodType(schema: z.ZodTypeAny): unknown {
  if (schema instanceof z.ZodString) {
    if (schema.isEmail) return faker.internet.email();
    if (schema.isURL) return faker.internet.url();
    if (schema.isUUID) return faker.string.uuid();
    return faker.lorem.words(3);
  }

  if (schema instanceof z.ZodNumber) {
    return faker.number.int({ min: 0, max: 1000 });
  }

  if (schema instanceof z.ZodBoolean) {
    return faker.datatype.boolean();
  }

  if (schema instanceof z.ZodDate) {
    return faker.date.recent();
  }

  if (schema instanceof z.ZodArray) {
    return Array(faker.number.int({ min: 1, max: 3 }))
      .fill(null)
      .map(() => generateForZodType(schema.element));
  }

  if (schema instanceof z.ZodEnum) {
    return faker.helpers.arrayElement(schema.options);
  }

  if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable) {
    return faker.datatype.boolean()
      ? generateForZodType(schema.unwrap())
      : null;
  }

  return null;
}
```

### Usage

```ts
import { builderSchema } from "@/schemas/builder";

const testBuilder = createFromSchema(builderSchema, {
  name: "Specific Name", // Override specific fields
});
```

---

## 5.3 Database seeding

### Seed script

```ts
// scripts/seed.ts
import { adminDb } from "@/services/firebaseAdmin";
import {
  createTestBuilder,
  createTestProject,
  createTestMilestone,
} from "@/test/factories";

async function seed() {
  console.log("Seeding database...");

  // Create builders
  const builders = [
    createTestBuilder({
      id: "alice",
      name: "Alice Smith",
      email: "alice@buffalo.test",
    }),
    createTestBuilder({
      id: "bob",
      name: "Bob Jones",
      email: "bob@buffalo.test",
    }),
    createTestBuilder({
      id: "carol",
      name: "Carol White",
      email: "carol@buffalo.test",
    }),
  ];

  for (const builder of builders) {
    await adminDb.collection("builders").doc(builder.id).set(builder);

    // Create 2 projects per builder
    for (let i = 0; i < 2; i++) {
      const project = createTestProject(builder.id);
      await adminDb
        .collection(`builders/${builder.id}/projects`)
        .doc(project.id)
        .set(project);

      // Create 3 milestones per project
      for (let j = 0; j < 3; j++) {
        const milestone = createTestMilestone(builder.id, project.id);
        await adminDb
          .collection(
            `builders/${builder.id}/projects/${project.id}/milestones`,
          )
          .doc(milestone.id)
          .set(milestone);
      }
    }
  }

  // Create chapter and cohort
  const chapter = createTestChapter({ id: "buffalo-flagship" });
  await adminDb.collection("chapters").doc(chapter.id).set(chapter);

  const cohort = createTestCohort(chapter.id, { id: "fall-2026" });
  await adminDb
    .collection(`chapters/${chapter.id}/cohorts`)
    .doc(cohort.id)
    .set(cohort);

  // Assign builders to cohort
  for (const builder of builders) {
    await adminDb.collection("builders").doc(builder.id).update({
      cohortId: cohort.id,
      chapterId: chapter.id,
    });
  }

  // Create pods
  const pod = createTestPod(chapter.id, cohort.id, {
    builderIds: builders.map((b) => b.id),
  });
  await adminDb
    .collection(`chapters/${chapter.id}/cohorts/${cohort.id}/pods`)
    .doc(pod.id)
    .set(pod);

  console.log("Seeding complete!");
}

seed().catch(console.error);
```

### Run seed

```bash
# Against emulator
FIRESTORE_EMULATOR_HOST=localhost:8080 pnpm seed

# Against dev (careful!)
pnpm seed:dev
```

---

## 5.4 Test isolation

### Unique IDs per test

```ts
// apps/web/src/test/utils/isolation.ts
let testCounter = 0;

export function getTestId(): string {
  testCounter++;
  return `test-${Date.now()}-${testCounter}`;
}

export function createIsolatedBuilder(
  overrides: Partial<Builder> = {},
): Builder {
  return createTestBuilder({
    id: getTestId(),
    email: `${getTestId()}@buffalo.test`,
    handle: getTestId().replace(/-/g, ""),
    ...overrides,
  });
}
```

### Cleanup utilities

```ts
// apps/web/src/test/utils/cleanup.ts
const createdDocs: Array<{ collection: string; id: string }> = [];

export function trackDoc(collection: string, id: string) {
  createdDocs.push({ collection, id });
}

export async function cleanupTestData() {
  const batch = adminDb.batch();

  for (const doc of createdDocs) {
    batch.delete(adminDb.collection(doc.collection).doc(doc.id));
  }

  await batch.commit();
  createdDocs.length = 0;
}

// Usage in tests
afterEach(async () => {
  await cleanupTestData();
});
```

### Transactional rollback

```ts
// For integration tests that modify database
export async function withRollback<T>(
  fn: (db: Firestore) => Promise<T>,
): Promise<T> {
  // Start with clean state
  const snapshotId = await createSnapshot();

  try {
    return await fn(adminDb);
  } finally {
    // Restore to snapshot
    await restoreSnapshot(snapshotId);
  }
}
```

---

## 5.5 Realistic data patterns

### Time-based data

```ts
// apps/web/src/test/factories/evidence.ts
export function createTimeSeriesEvidence(
  builderId: string,
  projectId: string,
  days: number,
): Evidence[] {
  const evidence: Evidence[] = [];
  const now = new Date();

  for (let i = 0; i < days; i++) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);

    // Some days have multiple entries
    const entryCount = faker.number.int({ min: 0, max: 3 });

    for (let j = 0; j < entryCount; j++) {
      evidence.push(
        createTestEvidence(builderId, projectId, {
          capturedAt: date,
          source: faker.helpers.arrayElement(["github", "manual", "square"]),
        }),
      );
    }
  }

  return evidence;
}
```

### Metric progression

```ts
export function createRevenueProgression(
  builderId: string,
  projectId: string,
  months: number,
  startingMRR: number,
): Metric[] {
  const metrics: Metric[] = [];
  let currentMRR = startingMRR;

  for (let i = 0; i < months; i++) {
    const date = new Date();
    date.setMonth(date.getMonth() - (months - 1 - i));

    // Simulate growth with variance
    const growth = faker.number.float({ min: -0.1, max: 0.3 });
    currentMRR = Math.round(currentMRR * (1 + growth));

    metrics.push(
      createTestMetric(builderId, projectId, {
        type: "revenue",
        value: currentMRR,
        recordedAt: date,
      }),
    );
  }

  return metrics;
}
```

### Network of vouches

```ts
export function createVouchNetwork(builders: Builder[]): Vouch[] {
  const vouches: Vouch[] = [];

  for (const from of builders) {
    // Each builder vouches for 2-4 others
    const vouchCount = faker.number.int({ min: 2, max: 4 });
    const targets = faker.helpers.arrayElements(
      builders.filter((b) => b.id !== from.id),
      vouchCount,
    );

    for (const to of targets) {
      vouches.push(
        vouchFactory.skill({
          fromBuilderId: from.id,
          toBuilderId: to.id,
        }),
      );
    }
  }

  return vouches;
}
```

---

## 5.6 Edge case fixtures

### Boundary values

```ts
export const edgeCaseBuilders = {
  emptyName: createTestBuilder({ name: "" }),
  longName: createTestBuilder({ name: "A".repeat(100) }),
  unicodeName: createTestBuilder({ name: "张伟 José García 🚀" }),
  noProjects: createTestBuilder({ id: "no-projects" }),
  maxProjects: (count = 100) => {
    const builder = createTestBuilder();
    const projects = Array(count)
      .fill(null)
      .map(() => createTestProject(builder.id));
    return { builder, projects };
  },
};

export const edgeCaseMetrics = {
  zero: createTestMetric("b", "p", { value: 0 }),
  negative: createTestMetric("b", "p", { value: -100 }),
  huge: createTestMetric("b", "p", { value: 999999999 }),
  decimal: createTestMetric("b", "p", { value: 123.456789 }),
};
```

### Invalid states (for error testing)

```ts
export const invalidFixtures = {
  malformedEmail: { email: "not-an-email" },
  sqlInjection: { name: "'; DROP TABLE builders; --" },
  xssAttempt: { bio: '<script>alert("xss")</script>' },
  oversizedPayload: { description: "x".repeat(1_000_000) },
};
```

---

## 5.7 Fixture composition

### Builder with full context

```ts
export async function createFullBuilderContext(
  overrides: {
    builder?: Partial<Builder>;
    projectCount?: number;
    milestonesPerProject?: number;
    vouchCount?: number;
  } = {},
): Promise<{
  builder: Builder;
  projects: Project[];
  milestones: Milestone[];
  evidence: Evidence[];
  vouches: Vouch[];
}> {
  const builder = createTestBuilder(overrides.builder);
  const projectCount = overrides.projectCount ?? 2;
  const milestonesPerProject = overrides.milestonesPerProject ?? 3;

  const projects: Project[] = [];
  const milestones: Milestone[] = [];
  const evidence: Evidence[] = [];

  for (let i = 0; i < projectCount; i++) {
    const project = createTestProject(builder.id);
    projects.push(project);

    for (let j = 0; j < milestonesPerProject; j++) {
      const milestone = createTestMilestone(builder.id, project.id);
      milestones.push(milestone);

      // Each milestone has 1-3 pieces of evidence
      const evidenceCount = faker.number.int({ min: 1, max: 3 });
      for (let k = 0; k < evidenceCount; k++) {
        evidence.push(
          createTestEvidence(builder.id, project.id, {
            milestoneId: milestone.id,
          }),
        );
      }
    }
  }

  // Create vouches from other builders
  const vouchCount = overrides.vouchCount ?? 5;
  const vouches = Array(vouchCount)
    .fill(null)
    .map(() => vouchFactory.skill({ toBuilderId: builder.id }));

  return { builder, projects, milestones, evidence, vouches };
}
```

### Cohort with full context

```ts
export async function createFullCohortContext(builderCount = 20): Promise<{
  chapter: Chapter;
  cohort: Cohort;
  pods: Pod[];
  builders: Builder[];
  organizer: User;
}> {
  const chapter = createTestChapter();
  const cohort = createTestCohort(chapter.id);
  const organizer = createTestUser({ role: "organizer" });

  const builders = Array(builderCount)
    .fill(null)
    .map(() =>
      createTestBuilder({
        chapterId: chapter.id,
        cohortId: cohort.id,
      }),
    );

  // Create pods of 5 builders each
  const pods: Pod[] = [];
  for (let i = 0; i < builders.length; i += 5) {
    const podBuilders = builders.slice(i, i + 5);
    pods.push(
      createTestPod(chapter.id, cohort.id, {
        builderIds: podBuilders.map((b) => b.id),
      }),
    );
  }

  // Update builders with pod assignments
  for (const pod of pods) {
    for (const builderId of pod.builderIds) {
      const builder = builders.find((b) => b.id === builderId);
      if (builder) builder.podId = pod.id;
    }
  }

  return { chapter, cohort, pods, builders, organizer };
}
```

---

## 5.8 Estimate

| Area                | Days |
| ------------------- | ---- |
| Core factories      | 1    |
| Zod integration     | 0.5  |
| Seed scripts        | 0.5  |
| Isolation utilities | 0.5  |
| Edge case fixtures  | 0.5  |

**Total: ~3 engineering-days**
