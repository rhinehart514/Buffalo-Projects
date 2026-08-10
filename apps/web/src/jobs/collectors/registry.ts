import { collectConsiderJobs } from "./consider";
import { collectGreenhouseJobs } from "./greenhouse";
import { collectJsonLdJobs } from "./jsonld";
import { collectLeverJobs } from "./lever";
import { collectWorkdayJobs } from "./workday";

export const collectorRegistry = {
  consider: collectConsiderJobs,
  workday: collectWorkdayJobs,
  greenhouse: collectGreenhouseJobs,
  lever: collectLeverJobs,
  jsonLd: collectJsonLdJobs,
} as const;

export type CollectorName = keyof typeof collectorRegistry;

export function getCollector(
  name: CollectorName,
): (typeof collectorRegistry)[CollectorName] {
  return collectorRegistry[name];
}

export const COLLECTORS = collectorRegistry;
