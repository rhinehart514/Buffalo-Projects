import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import {
  publicRecordsCapabilities,
  type PublicRecordsReads,
} from "@/publicRecords/capability";

/** The public records, less every business that asked to stay out. */
export const publicRecordsFrom = (reads?: PublicRecordsReads) =>
  publicRecordsCapabilities({ ...reads, optedOut: isEmployerNameOptedOut });

export const {
  city: cityRecords,
  arts: artsAwards,
  filings: businessFilings,
} = publicRecordsFrom();
