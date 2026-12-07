import styles from "./RoleFindings.module.css";

import { Link } from "@/components/common/Link";
import { IndexTableScroller } from "@/components/patterns/IndexPage";
import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import {
  formatPostedAmount,
  MIN_PAY_SAMPLE,
  PAY_PERIOD_LABELS,
  type JobRoleSummary,
  type PostedPaySummary,
} from "@/queries/jobRoles";
import { formatBuffaloDate } from "@/time/buffaloDate";

function typicalRange(pay: PostedPaySummary): string {
  if (pay.medianLow === null || pay.medianHigh === null) {
    return `Fewer than ${MIN_PAY_SAMPLE} postings`;
  }
  const low = formatPostedAmount(pay.medianLow, pay.period);
  const high = formatPostedAmount(pay.medianHigh, pay.period);
  return low === high ? low : `${low}–${high}`;
}

/** Posted pay by period: lowest, typical posted range, highest. */
export function PostedPayTable({
  pay,
  caption,
}: {
  pay: readonly PostedPaySummary[];
  caption: string;
}) {
  return (
    <IndexTableScroller label={caption}>
      <table className={styles["table"]}>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Pay period</th>
            <th scope="col" className={styles["number"]}>
              Postings with pay
            </th>
            <th scope="col" className={styles["number"]}>
              Lowest posted
            </th>
            <th scope="col" className={styles["number"]}>
              Typical posted range
            </th>
            <th scope="col" className={styles["number"]}>
              Highest posted
            </th>
          </tr>
        </thead>
        <tbody>
          {pay.map((entry) => (
            <tr key={entry.period}>
              <th scope="row">{PAY_PERIOD_LABELS[entry.period]}</th>
              <td className={styles["number"]}>
                {entry.postings} from {entry.employers} employer
                {entry.employers === 1 ? "" : "s"}
              </td>
              <td className={styles["number"]}>
                {formatPostedAmount(entry.low, entry.period)}
              </td>
              <td className={styles["number"]}>{typicalRange(entry)}</td>
              <td className={styles["number"]}>
                {formatPostedAmount(entry.high, entry.period)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </IndexTableScroller>
  );
}

/**
 * What a role page knows beyond its list: the pay employers posted, and how
 * far the occupation coding reaches.
 */
export function RoleFindings({
  role,
  checkedAt,
}: {
  role: JobRoleSummary;
  checkedAt: string;
}) {
  const asOf = formatBuffaloDate(checkedAt);
  return (
    <div className={styles["findings"]}>
      <section aria-labelledby="posted-pay">
        <h2 id="posted-pay">What Buffalo employers are posting</h2>
        {role.pay.length ? (
          <>
            <p>
              {role.postingsWithPay} of {role.openings} current{" "}
              {role.title.toLowerCase()} opening
              {role.openings === 1 ? "" : "s"} list pay, as of {asOf}. These are
              the employers&rsquo; own figures. Hourly and yearly pay are kept
              apart, and nothing here is estimated.
            </p>
            <PostedPayTable
              pay={role.pay}
              caption={`Posted pay for ${role.title.toLowerCase()} in Buffalo and WNY, ${asOf}`}
            />
            <p className={styles["note"]}>
              The typical range runs from the median of each posting&rsquo;s low
              end to the median of its high end, shown once at least{" "}
              {MIN_PAY_SAMPLE} postings list pay in that period. Each posting
              counts once, so an employer with many openings weighs more.{" "}
              <Link href="/jobs/pay">Posted pay for every role</Link>
            </p>
          </>
        ) : (
          <p>
            None of the {role.openings} current opening
            {role.openings === 1 ? "" : "s"} lists pay, as of {asOf}. Buffalo
            Projects does not estimate pay an employer did not post.{" "}
            <Link href="/jobs/pay">Posted pay for other roles</Link>
          </p>
        )}
      </section>
      <p className={styles["note"]}>
        Openings are grouped by the O*NET-SOC occupation a model coded from each
        posting ({role.title}, SOC {role.socCode}). Only part of the jobs index
        is coded, so this page can miss openings for the same work listed under
        another title.{" "}
        <Link href="/methodology/jobs-and-events">How the index works</Link>
      </p>
      <p className={styles["attribution"]}>{ONET_ATTRIBUTION}</p>
    </div>
  );
}
