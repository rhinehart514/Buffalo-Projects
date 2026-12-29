"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";

import styles from "./SellDesk.module.css";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { type Product, PRODUCT_LABELS, PRODUCTS } from "@/openings/contracts";
import type { Plan } from "@/plan/contracts";
import {
  changeDevicePlan,
  type DevicePlan,
  forgetDevicePlan,
  keepAnswer,
  useDevicePlan,
} from "@/plan/devicePlan";
import { type PlanAbout, PlanView } from "@/plan/PlanView";
import type { FirstSaleRequest } from "@/plan/request";
import { keepPlanAsProject } from "@/profile/projects/keepPlan";
import { AskedSheet } from "@/profile/projects/ScoutSheets";
import type { ScoutMove } from "@/scout/contracts";
import { useAuthStore } from "@/stores/authStore";
import { todayIso } from "@/time/buffaloDate";

/*
 * The way to a first sale with no account: one sentence to fill in, and the
 * plan under it. What they sell and what came back stay on this device.
 */

interface Answer {
  readonly today: string;
  readonly plan: Plan;
}

/** Shown before anyone picks, so the page opens on a real plan. */
const FIRST: Product = "home-food";

const asking = ({ product, by, answers }: DevicePlan): string =>
  JSON.stringify({
    product: product ?? FIRST,
    by,
    // What they noted is theirs: it never leaves the device.
    answers: answers.map(({ note: _, ...answer }) => answer),
  } satisfies FirstSaleRequest);

async function readPlan(body: string): Promise<Answer> {
  const response = await fetch("/api/first-sale", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
  if (!response.ok) {
    throw new Error(`The plan answered ${response.status}`);
  }
  // SAFETY: our own route, whose answer is built from the same Plan type.
  return (await response.json()) as Answer;
}

/** The plan for what is held; the last one stays up while the next is worked out. */
function usePlan(held: DevicePlan | null) {
  const ask = held && asking(held);
  const [got, setGot] = useState<Answer | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!ask) {
      return;
    }
    let live = true;
    readPlan(ask).then(
      (answer) => {
        if (live) {
          setGot(answer);
          setFailed(null);
        }
      },
      () => {
        if (live) {
          setFailed(ask);
        }
      },
    );
    return () => {
      live = false;
    };
  }, [ask, tries]);
  return {
    got: ask ? got : null,
    failed: failed !== null && failed === ask,
    again: () => setTries((count) => count + 1),
  };
}

export function SellDesk({
  keeps,
}: {
  /** Whether a project can hold this plan for whoever is here. */
  keeps: boolean;
}) {
  const held = useDevicePlan();
  const { got, failed, again } = usePlan(held);
  const [about, setAbout] = useState<PlanAbout | null>(null);
  const said = (key: string) => held?.answers.find((each) => each.key === key);

  const save = (move: ScoutMove): Promise<void> => {
    const answers = held?.answers ?? [];
    changeDevicePlan({
      product: held?.product ?? FIRST,
      answers:
        "forget" in move
          ? answers.filter(({ key }) => key !== move.forget)
          : about
            ? keepAnswer(answers, {
                key: move.key,
                title: about.title,
                organization: about.organization,
                askedOn: move.askedOn,
                said: move.said ?? null,
                answeredOn: move.answeredOn ?? null,
                note: move.note ?? null,
              })
            : answers,
    });
    return Promise.resolve();
  };

  const heldAbout = about ? said(about.key) : undefined;
  return (
    <div className={styles["desk"]} data-planned={got ? "" : undefined}>
      <h1 className={styles["ask"]}>
        <span>I make</span>
        <NativeSelect
          aria-label="What you make"
          className={styles["product"]}
          value={held?.product ?? FIRST}
          disabled={!held}
          onChange={({ target: { value } }) =>
            changeDevicePlan({
              product: PRODUCTS.find((each) => each === value) ?? null,
            })
          }
        >
          {PRODUCTS.filter((each) => each !== "service").map((each) => (
            <option key={each} value={each}>
              {PRODUCT_LABELS[each].toLowerCase()}
            </option>
          ))}
        </NativeSelect>
        <span>and want to be selling by</span>
        <Input
          type="date"
          aria-label="The day you want to be selling"
          className={styles["by"]}
          min={todayIso()}
          value={held?.by ?? ""}
          disabled={!held}
          onChange={({ target: { value } }) =>
            changeDevicePlan({ by: value || null })
          }
        />
      </h1>
      <p className={styles["lede"]}>
        What New York and your county ask for first, how long each one takes,
        and who around Buffalo is taking sellers. Every line links the page it
        came from. No account.
      </p>
      {got ? (
        <>
          <PlanView
            plan={got.plan}
            today={got.today}
            said={said}
            onAnswer={setAbout}
          />
          <Keep
            keeps={keeps}
            name={held?.name ?? ""}
            product={held?.product ?? FIRST}
          />
        </>
      ) : null}
      {failed ? (
        <p className={styles["lede"]} role="alert">
          That didn’t load.{" "}
          <Button variant="link" size="xs" onClick={again}>
            Try again
          </Button>
        </p>
      ) : null}
      {about ? (
        <div data-instrument="">
          <AskedSheet
            about={about}
            held={heldAbout && { ...heldAbout, share: false }}
            counted={false}
            onSave={save}
            onClose={() => setAbout(null)}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Where the plan lives, and the way to have it anywhere. */
function Keep({
  keeps,
  name,
  product,
}: {
  keeps: boolean;
  name: string;
  product: Product;
}) {
  const router = useRouter();
  const signedIn = useAuthStore((state) => state.user !== null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const keep = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setProblem("Give it a name first.");
      return;
    }
    // The one the page opened on is theirs once they keep its plan.
    changeDevicePlan({ product });
    if (!signedIn) {
      // The plan and its name are on the device, so they're here on return.
      router.push(`/signin?redirect=${encodeURIComponent("/sell")}`);
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const id = await keepPlanAsProject(name.trim());
      router.push(`/app?project=${encodeURIComponent(id)}`);
    } catch {
      setProblem("That didn’t save. Your plan is still here. Try again.");
      setBusy(false);
    }
  };
  return (
    <footer className={styles["keep"]}>
      <p>
        This is kept on this device only.
        {keeps
          ? " Put it in a private project to have it on your phone, share it with who you make it with, and let your own ChatGPT or Claude work on it."
          : null}
      </p>
      <form className={styles["moves"]} onSubmit={(event) => void keep(event)}>
        {keeps ? (
          <>
            <Input
              aria-label="What you call it"
              placeholder="What do you call it?"
              className={styles["name"]}
              maxLength={80}
              value={name}
              onChange={({ target: { value } }) =>
                changeDevicePlan({ name: value })
              }
            />
            <Button
              type="submit"
              disabled={busy}
              status={busy ? "pending" : undefined}
            >
              {signedIn ? "Keep it in a project" : "Sign in and keep it"}
            </Button>
          </>
        ) : null}
        <Button variant="secondary" onClick={forgetDevicePlan}>
          Start over
        </Button>
      </form>
      {problem ? <p role="alert">{problem}</p> : null}
    </footer>
  );
}
