import {
  generateCohortInterestToken,
  verifyCohortInterestToken,
} from "./interestTokenSigning";

export function generateCohortInterestConfirmationToken(
  interestId: string,
): string {
  return generateCohortInterestToken(interestId, "confirm");
}

export function verifyCohortInterestConfirmationToken(token: string) {
  return verifyCohortInterestToken(token, "confirm", 48 * 60 * 60);
}

export type CohortInterestConfirmationTokenResult = ReturnType<
  typeof verifyCohortInterestToken
>;
