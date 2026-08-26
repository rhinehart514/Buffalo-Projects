import { createCohortInterestConfirmationHandlers } from "./handler";

import { confirmCohortInterest } from "@/incubator/interest";
import { verifyCohortInterestConfirmationToken } from "@/incubator/interestConfirmationToken";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

export const { GET, POST } = createCohortInterestConfirmationHandlers({
  confirmInterest: confirmCohortInterest,
  logError: (message, error) => logger.error(message, error),
  siteUrl: getSiteUrl(),
  verifyToken: verifyCohortInterestConfirmationToken,
});
