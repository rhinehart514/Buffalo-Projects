import { DetailTransition } from "./PublicDetail";
import styles from "./PublicDetail.module.css";

import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

const FACT_ROWS = 6;

/**
 * The shape of a role or event page while it loads: the same back link, hero
 * card, fact section and actions column as PublicDetail, so nothing moves when
 * the page lands. Heights are set in the real element's own type sizes.
 */
export function PublicDetailSkeleton({
  kind,
  label,
}: {
  kind: "job" | "event";
  label: string;
}) {
  return (
    <DetailTransition>
      <main className={styles["page"]} data-kind={kind} aria-busy="true">
        <p className="sr-only" role="status">
          {label}
        </p>
        <div className={styles["wrap"]}>
          <div className={styles["back"]}>
            <Skeleton className="h-[1.43em] w-20" />
          </div>
          <div className={styles["hero"]} data-has-media="false">
            <header className={cn(styles["card"], styles["copy"])}>
              <div className={styles["eyebrow"]}>
                <Skeleton className="h-[1.4em] w-48" />
              </div>
              <div className={styles["title"]}>
                <Skeleton className="h-[2.2em] w-[min(100%,16ch)]" />
              </div>
              <div className={styles["subtitle"]}>
                <Skeleton className="h-[1.45em] w-56" />
              </div>
              <div className={styles["summary"]}>
                <Skeleton className="h-[1.45em] w-[min(100%,48ch)]" />
              </div>
            </header>
          </div>
          <div className={styles["body"]}>
            <div className={styles["main"]}>
              <section className={cn(styles["card"], styles["section"])}>
                <Skeleton className="mb-2 h-7 w-40" />
                <dl className={styles["facts"]} aria-hidden="true">
                  {Array.from({ length: FACT_ROWS }, (_, index) => (
                    <div key={index} className={styles["fact"]}>
                      <dt>
                        <Skeleton className="h-[1.45em] w-20" />
                      </dt>
                      <dd>
                        <Skeleton
                          className="h-[1.45em]"
                          style={{ width: `${40 + ((index * 17) % 45)}%` }}
                        />
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>
            <div className={styles["aside"]}>
              <Skeleton className="h-6.25 w-32" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          </div>
        </div>
      </main>
    </DetailTransition>
  );
}
