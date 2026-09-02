/**
 * Privacy state machine for builders and projects.
 *
 * States: private → link → public (and any reverse transition)
 *
 * - private: only authenticated owner can see
 * - link: anyone with share token URL can see
 * - public: indexed, discoverable in Buffalo surfaces, matchable to opportunities
 */

import { nanoid } from "nanoid";

export function generateShareToken(): string {
  return nanoid(21);
}
