import type { CollectorOptions } from "./collectors/adapter";
import { adpWorkforceNowCollector } from "./collectors/adp";
import { applicantStackCollector } from "./collectors/applicantStack";
import { careersPageCollector } from "./collectors/careersPage";
import { civicPlusJobsCollector } from "./collectors/civicplus";
import { considerCollector } from "./collectors/consider";
import { targetCollector } from "./collectors/corporateJobSearch";
import { crelateCollector } from "./collectors/crelate";
import { directEmployersCollector } from "./collectors/directEmployers";
import { eightfoldCollector } from "./collectors/eightfold";
import { erieCountyCollector } from "./collectors/erieCounty";
import { extraSpaceCollector } from "./collectors/extraSpace";
import { findlyCollector } from "./collectors/findly";
import { greenhouseCollector } from "./collectors/greenhouse";
import {
  icimsPortalCollector,
  icimsCareerSiteCollector,
} from "./collectors/icims";
import { inforLandmarkCollector } from "./collectors/infor";
import { isolvedHireCollector } from "./collectors/isolved";
import { jsonLdCollector } from "./collectors/jsonld";
import {
  jsonLdListCollector,
  jsonLdSitemapCollector,
} from "./collectors/jsonldSitemap";
import { leverCollector } from "./collectors/lever";
import { loxoCollector } from "./collectors/loxo";
import { myCivilServiceCollector } from "./collectors/mycivilservice";
import { nftaCollector } from "./collectors/nfta";
import { paradoxCollector } from "./collectors/paradox";
import { paylocityCollector } from "./collectors/paylocity";
import { peopleAdminAtomCollector } from "./collectors/peopleadmin";
import { phenomCollector } from "./collectors/phenom";
import { pinpointCollector } from "./collectors/pinpoint";
import { prismHrHireCollector } from "./collectors/prismHrHire";
import { recruitFrontCollector } from "./collectors/recruitfront";
import { schoolSpringCollector } from "./collectors/schoolspring";
import { stateJobsNyCollector } from "./collectors/statejobsny";
import { successFactorsRssCollector } from "./collectors/successfactors";
import { talentBrewCollector } from "./collectors/talentbrew";
import type { CollectorResult } from "./collectors/types";
import { ukgRecruitingCollector } from "./collectors/ukg";
import { wordPressRestCollector } from "./collectors/wordpress";
import { workdayCollector } from "./collectors/workday";

/** Every hiring system the refresh can read; each entry lives with its collector. */
export const JOB_COLLECTORS = {
  [adpWorkforceNowCollector.name]: adpWorkforceNowCollector,
  [applicantStackCollector.name]: applicantStackCollector,
  [careersPageCollector.name]: careersPageCollector,
  [civicPlusJobsCollector.name]: civicPlusJobsCollector,
  [considerCollector.name]: considerCollector,
  [targetCollector.name]: targetCollector,
  [crelateCollector.name]: crelateCollector,
  [directEmployersCollector.name]: directEmployersCollector,
  [eightfoldCollector.name]: eightfoldCollector,
  [erieCountyCollector.name]: erieCountyCollector,
  [extraSpaceCollector.name]: extraSpaceCollector,
  [findlyCollector.name]: findlyCollector,
  [greenhouseCollector.name]: greenhouseCollector,
  [icimsPortalCollector.name]: icimsPortalCollector,
  [icimsCareerSiteCollector.name]: icimsCareerSiteCollector,
  [inforLandmarkCollector.name]: inforLandmarkCollector,
  [isolvedHireCollector.name]: isolvedHireCollector,
  [jsonLdCollector.name]: jsonLdCollector,
  [jsonLdListCollector.name]: jsonLdListCollector,
  [jsonLdSitemapCollector.name]: jsonLdSitemapCollector,
  [leverCollector.name]: leverCollector,
  [loxoCollector.name]: loxoCollector,
  [myCivilServiceCollector.name]: myCivilServiceCollector,
  [nftaCollector.name]: nftaCollector,
  [paradoxCollector.name]: paradoxCollector,
  [paylocityCollector.name]: paylocityCollector,
  [peopleAdminAtomCollector.name]: peopleAdminAtomCollector,
  [phenomCollector.name]: phenomCollector,
  [pinpointCollector.name]: pinpointCollector,
  [prismHrHireCollector.name]: prismHrHireCollector,
  [recruitFrontCollector.name]: recruitFrontCollector,
  [schoolSpringCollector.name]: schoolSpringCollector,
  [stateJobsNyCollector.name]: stateJobsNyCollector,
  [successFactorsRssCollector.name]: successFactorsRssCollector,
  [talentBrewCollector.name]: talentBrewCollector,
  [ukgRecruitingCollector.name]: ukgRecruitingCollector,
  [wordPressRestCollector.name]: wordPressRestCollector,
  [workdayCollector.name]: workdayCollector,
};

export type JobAdapter = keyof typeof JOB_COLLECTORS;

type CollectorConfigByAdapter = {
  [A in JobAdapter]: Parameters<(typeof JOB_COLLECTORS)[A]["collect"]>[0];
};

export type RuntimeCollectorConfig<A extends JobAdapter = JobAdapter> = {
  [K in A]: CollectorConfigByAdapter[K] & {
    adapter: K;
    canonicalSourceId: string;
  };
}[A];

type CollectByAdapter = {
  [A in JobAdapter]: {
    collect: (
      config: CollectorConfigByAdapter[A],
      options: CollectorOptions,
    ) => Promise<CollectorResult>;
  };
};

/** One adapter's fetch, for a config that names it. */
export function collectWithAdapter<A extends JobAdapter>(
  config: RuntimeCollectorConfig<A>,
  options: CollectorOptions,
): Promise<CollectorResult> {
  const collectors: CollectByAdapter = JOB_COLLECTORS;
  return collectors[config.adapter].collect(config, options);
}
