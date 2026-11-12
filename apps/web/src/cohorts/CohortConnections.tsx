/** A cohort the signed-in person belongs to, as /api/manage/cohorts returns it. */
export interface MyCohort {
  cohort: {
    id: string;
    name: string;
    lifecycle: string;
    nextMeeting: { startsAt: string } | null;
  };
  role: string;
}
