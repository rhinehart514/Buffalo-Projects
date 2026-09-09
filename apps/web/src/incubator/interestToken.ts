import {
  generateCohortInterestToken,
  verifyCohortInterestToken,
} from "./interestTokenSigning";

export function generateCohortInterestRemovalToken(interestId: string): string {
  return generateCohortInterestToken(interestId, "remove");
}

export function verifyCohortInterestRemovalToken(token: string) {
  return verifyCohortInterestToken(token, "remove", 365 * 24 * 60 * 60);
}
