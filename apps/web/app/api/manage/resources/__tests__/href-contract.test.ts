import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  verify: vi.fn(),
  list: vi.fn(),
  get: vi.fn(),
}));

vi.mock("@/lib/networkAuth", () => ({ verifyNetworkSubject: mocks.verify }));
vi.mock("@/services/networkManagementService", () => ({
  listManagedResources: mocks.list,
  getManagedResource: mocks.get,
}));

import { managedResourceApiHrefFromManagementHref } from "@/lib/managedResourceRoutes";
import { GET as getResource } from "../[resourceType]/[resourceId]/route";
import { GET as listResources } from "../route";

const resources = (["organization", "space", "cohort"] as const).map(
  (type) => ({
    type,
    id: `${type}-1`,
    slug: `${type}-one`,
    name: `${type} one`,
    role:
      type === "organization"
        ? "owner"
        : type === "space"
          ? "manager"
          : "convener",
    lifecycle: "active",
    href: `/manage/${type}s/${type}-1`,
    permissions: ["read"],
    canManage: true,
  }),
);

describe("managed resource href contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.verify.mockResolvedValue({
      uid: "person-1",
      email: "person@example.org",
      emailVerified: true,
    });
    mocks.list.mockResolvedValue(resources);
    mocks.get.mockImplementation(
      async (_uid: string, type: string, id: string) => {
        const summary = resources.find(
          (item) => item.type === type && item.id === id,
        );
        return summary
          ? { summary, resource: { id, name: summary.name } }
          : null;
      },
    );
  });

  it("resolves every list href to the authorized detail API used by management UI", async () => {
    const listResponse = await listResources(
      new Request("http://localhost/api/manage/resources"),
    );
    const payload = (await listResponse.json()) as {
      resources: typeof resources;
    };

    for (const resource of payload.resources) {
      const apiHref = managedResourceApiHrefFromManagementHref(resource.href);
      expect(apiHref).toBe(
        `/api/manage/resources/${resource.type}/${resource.id}`,
      );
      const [, , , , resourceType, resourceId] = apiHref!.split("/");
      const response = await getResource(
        new Request(`http://localhost${apiHref}`),
        {
          params: Promise.resolve({
            resourceType: resourceType!,
            resourceId: resourceId!,
          }),
        },
      );
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        summary: { type: resource.type, id: resource.id, href: resource.href },
      });
    }
    expect(mocks.get).toHaveBeenCalledTimes(resources.length);
  });
});
