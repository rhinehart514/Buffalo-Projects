import { z } from "zod";

/**
 * What a person has done and can do, in their own words: the lines they
 * pasted from a resume or typed. Private to them and never verified. Lines
 * that carry contact details are dropped before anything is kept.
 *
 * Client-safe: the wire shape for `/api/builder/background`.
 */

export const backgroundInputSchema = z.object({
  /** What the person pasted or typed. Only the lines kept from it are stored. */
  text: z.string().max(20_000).optional(),
  /** Whether their public page shows these roles. Off until they turn it on. */
  shown: z.boolean().optional(),
});
export type BackgroundInput = z.infer<typeof backgroundInputSchema>;

/** One job, school or stint the person named, as they wrote it. */
export const pastRoleSchema = z.object({
  title: z.string().max(160),
  /** Where, when the line names it. */
  at: z.string().max(160).nullable(),
  /** "2019 – 2024", "Jan 2021 – Present", as the line says it. */
  when: z.string().max(60).nullable(),
});
export type PastRole = z.infer<typeof pastRoleSchema>;

export const backgroundSchema = z.object({
  /** Every line kept, in the order the person wrote them. */
  lines: z.array(z.string().max(400)).max(200),
  roles: z.array(pastRoleSchema).max(30),
  /** Lines under their own Skills heading, or starting "Skills:": what they say they can use. */
  listed: z.array(z.string().max(400)).max(40).default([]),
  /** "Buffalo, NY", when a line says where they are. */
  place: z.string().max(80).nullable(),
  /** Whether their public page shows the roles. Lines are never shown. */
  shown: z.boolean().default(false),
  /** When they last said it. Null until they have said anything. */
  saidAt: z.string().datetime().nullable(),
});
export type Background = z.infer<typeof backgroundSchema>;

export const NO_BACKGROUND: Background = {
  lines: [],
  roles: [],
  listed: [],
  place: null,
  shown: false,
  saidAt: null,
};
