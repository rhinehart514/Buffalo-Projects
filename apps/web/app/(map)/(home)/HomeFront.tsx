import styles from "./Home.module.css";
import { HomeAsk } from "./HomeAsk";
import type { HomeList, HomeOpen } from "./homeOpen";
import { HomeSky } from "./HomeSky";

import { Link } from "@/components/common/Link";
import { PageSheet, SectionHead } from "@/components/patterns/PageHead";

/**
 * Home: say what you're making or looking for, over what is open in Buffalo
 * right now. Four lists, each a few real rows and the way to all of them;
 * nothing is said twice and nothing is matched to who is looking.
 */
export function HomeFront({ open }: { open: HomeOpen }) {
  return (
    <div data-layout="home" className="bp-system">
      <header
        className={styles["cover"]}
        data-page-cover=""
        data-ground="night"
      >
        <HomeSky buildings={open.buildings} />
        <div className={styles["words"]}>
          <h1>
            Build it <br />
            in Buffalo
          </h1>
          <HomeAsk />
        </div>
      </header>
      <PageSheet>
        <h2 className={styles["now"]}>Open in Buffalo now</h2>
        <div className={styles["lists"]}>
          {open.lists.map((list) => (
            <OpenList key={list.id} list={list} />
          ))}
        </div>
      </PageSheet>
    </div>
  );
}

function OpenList({ list }: { list: HomeList }) {
  return (
    <section aria-labelledby={`home-${list.id}`}>
      <SectionHead
        id={`home-${list.id}`}
        title={list.title}
        aside={
          <Link href={list.href} className={styles["all"]}>
            {list.all}
          </Link>
        }
      />
      <ul className={styles["rows"]}>
        {list.rows.map((row) => (
          <li key={row.href}>
            <Link href={row.href} className={styles["row"]}>
              <span className={styles["name"]}>{row.name}</span>
              <span className={styles["who"]}>{row.who}</span>
              {row.fact ? (
                <span className={styles["fact"]}>{row.fact}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
