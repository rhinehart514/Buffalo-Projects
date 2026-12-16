"use client";

import { FixtureSection, Screen } from "./FixtureSection";

import { Audience } from "@/components/patterns/Audience";
import {
  Age,
  BulletBar,
  FacePile,
  Metric,
  NoValue,
  Turn,
  WeekMetric,
} from "@/components/patterns/Cells";

const SAM = { name: "Sam Ortiz", initials: "SO", photo: null };
const ANA = { name: "Ana Reyes", initials: "AR", photo: null };
const BO = { name: "Bo Lin", initials: "BL", photo: null };
const VI = { name: "Vi Tran", initials: "VT", photo: null };

function BoardCellStates() {
  return (
    <Screen>
      <header>
        <p className="eyebrow-strong">Patterns</p>
        <h1 className="mt-2 text-page font-medium">Board cells and Audience</h1>
      </header>

      <FixtureSection title="Metric: plain, with a unit, past its line, a state in words">
        <div className="flex flex-wrap items-center gap-6">
          <Metric value={4} />
          <Metric value={7} unit="days" />
          <Metric value={2} unit="days" attention />
          <Metric words value="At risk" />
          <Metric words value="Off track" attention />
          <NoValue why="No Plausible or Stripe connected" />
        </div>
      </FixtureSection>

      <FixtureSection title="Age and Turn: whose move, how long">
        <div className="flex flex-wrap items-center gap-6">
          <Age days={1} after={3} />
          <Age days={5} after={3} />
          <Turn person={SAM} />
          <Turn person={null} you />
          <Turn
            person={{
              name: "Claude · Sam’s agent",
              initials: "C",
              photo: null,
            }}
            agent
          />
        </div>
      </FixtureSection>

      <FixtureSection title="FacePile: one, three, more than three">
        <div className="flex flex-wrap items-center gap-6">
          <FacePile people={[SAM]} />
          <FacePile people={[SAM, ANA, BO]} />
          <FacePile people={[SAM, ANA, BO, VI]} />
        </div>
      </FixtureSection>

      <FixtureSection title="BulletBar and WeekMetric">
        <div className="flex flex-wrap items-center gap-6">
          <BulletBar value={1.2} low={0.5} label="Pace vs. usual" />
          <BulletBar value={0.3} low={0.5} label="Pace vs. usual" />
          <WeekMetric week={42} before={30} unit="people" />
          <WeekMetric week={0} before={12} unit="sales" />
        </div>
      </FixtureSection>

      <FixtureSection title="Audience: who sees this">
        <div className="flex flex-wrap items-center gap-6">
          <Audience kind="me" detail="every project you’re on" />
          <Audience
            kind="team"
            people={4}
            detail="these projects and their moves"
          />
          <Audience kind="link" />
        </div>
      </FixtureSection>
    </Screen>
  );
}

export default <BoardCellStates />;
