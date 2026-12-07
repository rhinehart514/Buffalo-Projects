import "server-only";

import type { People } from "./contracts";

import { getBuilder } from "@/builders/service";

function initialsOf(name: string): string {
  const letters = name
    .split(/\s+/u)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "");
  return letters.join("") || "?";
}

/** Names and pictures for the people a screen mentions; unknown uids say so. */
export async function readPeople(uids: Iterable<string>): Promise<People> {
  const unique = [...new Set(uids)].slice(0, 200);
  const builders = await Promise.all(
    unique.map((uid) => getBuilder(uid).catch(() => null)),
  );
  const people: People = {};
  unique.forEach((uid, index) => {
    const builder = builders[index];
    const name = builder?.name?.trim() || builder?.handle || "Someone";
    people[uid] = {
      name,
      initials: initialsOf(name),
      photo: builder?.avatarUrl ?? null,
    };
  });
  return people;
}
