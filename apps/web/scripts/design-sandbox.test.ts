import assert from "node:assert/strict";
import test from "node:test";

import {
  parseOrganizationGrant,
  parseOrganizationRecord,
} from "../src/organizations/contracts";
import {
  authorizeOrganizationOperation,
  isPublicOrganization,
} from "../src/organizations/policy";
import { parseSpaceGrant, parseSpaceRecord } from "../src/spaces/contracts";
import { authorizeSpaceOperation, isPublicSpace } from "../src/spaces/policy";

import {
  assertDesignEmulators,
  DESIGN_UID,
  designRecords,
  publishedDesignRecords,
} from "./design-sandbox";

test("refuses production projects, missing hosts, and non-loopback hosts", () => {
  assert.doesNotThrow(() =>
    assertDesignEmulators("demo-buffalo", "localhost:9099", "127.0.0.1:8180"),
  );
  for (const host of [
    undefined,
    "firebase.example:9099",
    "localhost:99999",
    "localhost:9099/path",
    "user@localhost:9099",
  ]) {
    assert.throws(() =>
      assertDesignEmulators("demo-buffalo", host, "localhost:8180"),
    );
    assert.throws(() =>
      assertDesignEmulators("demo-buffalo", "localhost:9099", host),
    );
  }
  assert.throws(() =>
    assertDesignEmulators(
      "buffalo-projects-4ca32",
      "localhost:9099",
      "localhost:8180",
    ),
  );
});

test("published audit fixtures satisfy the same operator boundary as real records", () => {
  const records = publishedDesignRecords(DESIGN_UID);
  const organization = parseOrganizationRecord(records[0]?.data);
  const space = parseSpaceRecord(records[2]?.data);
  const grant = parseSpaceGrant(records[3]?.data);
  assert.equal(isPublicOrganization(organization), true);
  assert.equal(
    isPublicSpace(space, { placeExists: true, grants: [grant] }),
    true,
  );
  assert.equal(isPublicSpace(space, { placeExists: true, grants: [] }), false);
  assert.match(space.authoredDescription ?? "", /not a real Space/);
});

test("fixtures are stable, private, and editable only by the named owner", () => {
  const records = designRecords(DESIGN_UID);
  assert.deepEqual(records, designRecords(DESIGN_UID));
  assert.equal(records.length, 4);
  const organization = parseOrganizationRecord(records[0]?.data);
  const organizationGrant = parseOrganizationGrant(records[1]?.data);
  const space = parseSpaceRecord(records[2]?.data);
  const spaceGrant = parseSpaceGrant(records[3]?.data);
  assert.equal(isPublicOrganization(organization), false);
  assert.equal(isPublicSpace(space), false);
  for (const subjectId of [DESIGN_UID, "another-person"]) {
    assert.equal(
      authorizeOrganizationOperation({
        actor: { subjectId, kind: "person" },
        organizationId: organization.id,
        grants: [organizationGrant],
        operation: "edit-authored-fields",
      }).allowed,
      subjectId === DESIGN_UID,
    );
    assert.equal(
      authorizeSpaceOperation({
        subjectId,
        record: space,
        grants: [spaceGrant],
        operation: "edit",
      }).allowed,
      subjectId === DESIGN_UID,
    );
  }
});
