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

test("published audit fixtures are public Organizations", () => {
  const records = publishedDesignRecords(DESIGN_UID);
  const organization = parseOrganizationRecord(records[0]?.data);
  assert.equal(isPublicOrganization(organization), true);
});

test("fixtures are stable, private, and editable only by the named owner", () => {
  const records = designRecords(DESIGN_UID);
  assert.deepEqual(records, designRecords(DESIGN_UID));
  assert.equal(records.length, 2);
  const organization = parseOrganizationRecord(records[0]?.data);
  const organizationGrant = parseOrganizationGrant(records[1]?.data);
  assert.equal(isPublicOrganization(organization), false);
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
  }
});
