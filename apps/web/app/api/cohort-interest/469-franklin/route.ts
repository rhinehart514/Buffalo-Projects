import { registerCohortInterest } from "../handler";

import { partnerSignupHandler } from "./partnerSignup";

export const runtime = "nodejs";

export const POST = partnerSignupHandler(registerCohortInterest);
