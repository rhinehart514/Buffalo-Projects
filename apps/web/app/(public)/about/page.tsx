import type { Metadata } from "next";
import Link from "next/link";

const SITE_URL = "https://buffaloprojects.com";

export const metadata: Metadata = {
  title: { absolute: "About Buffalo Projects" },
  description:
    "Buffalo Projects helps people make things happen in Buffalo. Tell us what you are trying to do, find what matters, work on it, and keep going. It is free.",
  alternates: { canonical: `${SITE_URL}/about` },
};

export default function AboutPage() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "Buffalo Projects",
    url: SITE_URL,
    founder: { "@type": "Person", name: "Jacob Rhinehart" },
    areaServed: ["Buffalo, New York", "Western New York"],
    description:
      "Buffalo Projects helps people make things happen in Buffalo and Western New York. Everything Buffalo Projects provides to the person is free.",
  };

  return (
    <article className="bp-system mx-auto w-full max-w-[1180px] bg-[var(--bp-field)] px-5 pb-20 pt-10 text-[var(--bp-text)] [box-shadow:0_0_0_100vmax_var(--bp-field)] [clip-path:inset(0_-100vmax)] sm:px-8 sm:pb-28 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <header className="grid gap-8 border-t-4 border-[var(--bp-signal-active)] pt-8 lg:grid-cols-[minmax(0,1fr)_13rem] lg:gap-20">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--bp-text-faint)]">
            About / Buffalo and Western New York
          </p>
          <h1 className="mt-5 max-w-[900px] text-[44px] font-semibold leading-[0.96] tracking-[-0.05em] text-[var(--bp-text)] sm:text-[68px]">
            Make it easier to make things happen in Buffalo.
          </h1>
          <p className="mt-7 max-w-[68ch] border-l-2 border-[var(--bp-signal-active)] pl-5 text-[18px] leading-8 text-[var(--bp-text)] sm:text-[20px]">
            Tell us what you are trying to learn, make, solve, or contribute.
            We should help you find what matters, work on it, and keep going.
            You stay in charge. It is free.
          </p>
        </div>
        <aside className="border-t border-[var(--bp-border-strong)] pt-4 lg:border-t-0 lg:pt-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--bp-text-faint)]">
            Public direction
          </p>
          <p className="mt-3 text-[13px] leading-6 text-[var(--bp-text-muted)]">
            The promise stays steady. Each release should make another old
            Buffalo difficulty look unnecessary.
          </p>
        </aside>
      </header>

      <div className="mt-16 max-w-[68ch] space-y-12 text-[16px] leading-8 text-[var(--bp-text-muted)]">
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            You should not need to know where to start
          </h2>
          <p className="mt-4">
            Buffalo has useful people, places, organizations, jobs, events, and
            programs. Reaching them should not require knowing the right name,
            website, form, or person. Buffalo Projects should remove the
            searching, guessing, repeated explanations, referrals, and dead
            ends between you and useful help.
          </p>
          <div className="mt-5 flex flex-wrap gap-5 text-[13px]">
            <Link className="underline underline-offset-4" href="/">
              Explore the map
            </Link>
            <Link className="underline underline-offset-4" href="/open-cohort">
              See Open Cohort
            </Link>
          </div>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            Tell us once
          </h2>
          <p className="mt-4">
            You should not have to repeat your story to every website, form,
            program, and person. Tell Buffalo Projects what you are trying to
            make happen. We should find the current facts, prepare useful work,
            bring you the choices that remain yours, and remember only what you
            approve so you can keep going when you return.
          </p>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            What exists today
          </h2>
          <p className="mt-4">
            You can search the free Buffalo Map, see source-linked jobs and
            events, use local guides, and register interest in a planned free
            working room at 469 Franklin Makerspace. Employers and event hosts
            still speak for what they provide. Buffalo Projects helps you reach
            them without pretending to be them.
          </p>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            Bring what you are trying to make happen
          </h2>
          <p className="mt-4">
            The first planned room is for people learning and building with AI.
            Bring a question, an unfinished idea, a Project, or something you
            want to try. Beginners belong. There are no pitches. Your work stays
            yours. The room should help people leave further along, then Buffalo
            Projects should complete every promise it makes afterward.
          </p>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            Wait, this is free?
          </h2>
          <p className="mt-4">
            Yes. The Map is free. Buffalo Projects rooms are free. Help from
            Buffalo Projects on a Project is free. Money cannot buy a better
            result, ranking, private information, or control. Other
            organizations may charge for what they provide, and Buffalo
            Projects will show that honestly.
          </p>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            What comes next should surprise you
          </h2>
          <p className="mt-4">
            The promise will not change: help people make things happen, keep it
            free, and leave them in charge. What comes next may be a Map, a
            room, a guide, direct help, or something Buffalo has not had before.
            It should make another real barrier disappear. The pressure belongs
            on the old way, never on the person.
          </p>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            Who is responsible
          </h2>
          <p className="mt-4">
            Buffalo Projects was founded by Jacob Rhinehart in Buffalo, New
            York. The project publishes what it can support with evidence and
            labels plans as plans.
          </p>
        </section>
        <nav className="flex flex-wrap gap-5 border-t border-[var(--bp-border)] pt-8 text-[13px] text-[var(--bp-text)]">
          <Link
            className="focus-blue underline underline-offset-4"
            href="/methodology/jobs-and-events"
          >
            Read the publishing methodology
          </Link>
          <Link
            className="focus-blue underline underline-offset-4"
            href="/reports/buffalo-jobs-august-2026"
          >
            Read the August jobs report
          </Link>
        </nav>
      </div>
    </article>
  );
}
