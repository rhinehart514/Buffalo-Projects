"use client";

import {
  BookmarkSimple,
  Briefcase,
  Buildings,
  CalendarBlank,
  Info,
  MagnifyingGlass,
  MapPin,
  Sparkle,
} from "@phosphor-icons/react";
import Link from "next/link";

import styles from "./AppleMapOptions.module.css";

import { Button } from "@/components/ui/Button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface PreviewEvent {
  kind: string;
  title: string;
  time: string;
  status?: string;
  host: string;
  location: string;
}

const events: PreviewEvent[] = [
  {
    kind: "Workshop",
    title: "Game Design Summer Workshop",
    time: "Today · 10:00 AM",
    status: "Happening now",
    host: "Amatryx Gaming Lab and Buffalo Game Space",
    location: "Buffalo · venue shared with participants",
  },
  {
    kind: "Clinic",
    title: "Small Business Legal Clinic",
    time: "Today · 3:00 PM",
    host: "Western New York Law Center",
    location: "The Exchange at Beverly Gray · East Utica Street",
  },
  {
    kind: "Meetup",
    title: "Infosec 716 August Virtual Meetup",
    time: "Today · 6:00 PM",
    status: "In 2 hr",
    host: "Infosec 716",
    location: "Online and Bit Haven at Tri-Main",
  },
  {
    kind: "Talk",
    title: "Build Something Real: AI Internal Tools",
    time: "Tomorrow · 11:30 AM",
    host: "43North and Radial Agency",
    location: "Seneca One · 1 West Seneca Street",
  },
];

type Direction = "glass" | "inset" | "map";

const directions: Array<{
  id: Direction;
  label: string;
  number: string;
  note: string;
}> = [
  {
    id: "glass",
    label: "Quiet glass",
    number: "01",
    note: "Closest to the current shape. Softer material, less blue, clearer hierarchy.",
  },
  {
    id: "inset",
    label: "Warm inset",
    number: "02",
    note: "The strongest option. Warm, direct, and calm without feeling decorative.",
  },
  {
    id: "map",
    label: "Map first",
    number: "03",
    note: "The lightest footprint. The map owns the page and the list becomes an index.",
  },
];

function MapCanvas({ direction }: { direction: Direction }) {
  return (
    <div
      className={styles["map"]}
      aria-label="Illustrative Buffalo map preview"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 800"
        preserveAspectRatio="xMidYMid slice"
      >
        <path
          className={styles["water"]}
          d="M0 0h255l52 119-38 103 57 112-82 101 42 129-97 79 31 157H0Z"
        />
        <g className={styles["roads"]}>
          <path d="M263 98 1040 711" />
          <path d="m324 685 701-471" />
          <path d="M282 339 1102 464" />
          <path d="M403 54 714 772" />
          <path d="M535 31 874 762" />
          <path d="M340 512 1086 598" />
          <path d="M339 172c177 67 238 11 399 69s253 65 418 16" />
          <path d="M288 575c208-111 312-63 445 19s251 111 411 20" />
        </g>
        <g className={styles["blocks"]}>
          {Array.from({ length: 12 }, (_, index) => (
            <path
              key={index}
              d={`M${390 + index * 52} ${165 + (index % 3) * 104}h34v76h-34z`}
            />
          ))}
        </g>
      </svg>
      <span className={styles["city"]}>BUFFALO</span>
      <span className={styles["neighborhood"]}>ELMWOOD VILLAGE</span>
      <span className={styles["lake"]}>LAKE ERIE</span>
      {["north", "center", "south"].map((position, index) => (
        <span
          className={styles["marker"]}
          data-position={position}
          key={position}
        >
          <CalendarBlank aria-hidden weight="regular" />
          {direction === "map" && index === 1 ? <i>Now</i> : null}
        </span>
      ))}
    </div>
  );
}

function DiscoveryPanel({ direction }: { direction: Direction }) {
  return (
    <section
      className={styles["panel"]}
      data-direction={direction}
      aria-label={`${direction} events panel`}
    >
      <header className={styles["header"]}>
        <div className={styles["identity"]}>
          <span className={styles["mark"]}>
            <Sparkle aria-hidden weight="fill" />
          </span>
          <strong>BUFFALO PROJECTS</strong>
        </div>
        <div className={styles["headerActions"]}>
          <Button className={styles["cohort"]} size="sm" variant="outline">
            <Sparkle aria-hidden weight="fill" /> Open Cohort
          </Button>
          <Button
            aria-label="About Buffalo Projects"
            className={styles["info"]}
            size="icon-sm"
            variant="ghost"
          >
            <Info aria-hidden />
          </Button>
        </div>
        <p className={styles["location"]}>
          <MapPin aria-hidden weight="fill" /> Buffalo / Western New York
        </p>
      </header>

      <label className={styles["search"]}>
        <MagnifyingGlass aria-hidden />
        <span>What are you trying to find or make?</span>
        <kbd>⌘ K</kbd>
      </label>

      <nav className={styles["layers"]} aria-label="Map layers">
        <button type="button">
          <Briefcase aria-hidden /> Jobs <small>644</small>
        </button>
        <button type="button" data-active="true">
          <CalendarBlank aria-hidden /> Events <small>67</small>
        </button>
        <button type="button">
          <Buildings aria-hidden /> Places <small>32</small>
        </button>
      </nav>

      {direction !== "map" ? (
        <div className={styles["listIntro"]}>
          <div>
            <h1>What’s happening</h1>
            <p>66 events · no account required</p>
          </div>
          <button type="button">View all</button>
        </div>
      ) : null}

      {direction === "glass" ? (
        <div className={styles["timeFilters"]}>
          <button type="button" data-active="true">
            <i /> Upcoming
          </button>
          <button type="button">Now</button>
          <button type="button">Today</button>
          <button type="button">This week</button>
        </div>
      ) : null}

      <div className={styles["eventList"]}>
        {events.map((event, index) => (
          <article className={styles["event"]} key={event.title}>
            <span className={styles["eventIndex"]}>
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className={styles["eventCopy"]}>
              {direction === "map" ? (
                <small className={styles["kind"]}>{event.kind}</small>
              ) : null}
              <h2>{event.title}</h2>
              <p className={styles["time"]}>
                {event.time}
                {event.status ? <em>{event.status}</em> : null}
              </p>
              {direction !== "map" ? <p>Hosted by {event.host}</p> : null}
              <p className={styles["eventLocation"]}>
                <MapPin aria-hidden weight="fill" /> {event.location}
              </p>
            </div>
            <button
              aria-label={`Save ${event.title}`}
              className={styles["save"]}
              type="button"
            >
              <BookmarkSimple aria-hidden />
            </button>
          </article>
        ))}
      </div>
      {direction === "map" ? (
        <button className={styles["viewAll"]} type="button">
          View all 67 events <span>›</span>
        </button>
      ) : null}
    </section>
  );
}

function Preview({ direction }: { direction: Direction }) {
  return (
    <div className={styles["preview"]} data-direction={direction}>
      <MapCanvas direction={direction} />
      <DiscoveryPanel direction={direction} />
    </div>
  );
}

export function AppleMapOptions() {
  return (
    <main className={styles["page"]}>
      <div className={styles["topbar"]}>
        <div>
          <p>Map direction study</p>
          <h1>Calmer, not colder.</h1>
        </div>
        <Link href="/design">Back to design workbench</Link>
      </div>
      <Tabs className={styles["tabs"]} defaultValue="inset">
        <TabsList
          className={styles["tabList"]}
          aria-label="Choose a design direction"
        >
          {directions.map((direction) => (
            <TabsTrigger
              className={styles["tab"]}
              key={direction.id}
              value={direction.id}
            >
              <span>{direction.number}</span>
              <strong>{direction.label}</strong>
              <small>{direction.note}</small>
            </TabsTrigger>
          ))}
        </TabsList>
        {directions.map((direction) => (
          <TabsContent
            className={styles["tabContent"]}
            key={direction.id}
            value={direction.id}
          >
            <Preview direction={direction.id} />
          </TabsContent>
        ))}
      </Tabs>
    </main>
  );
}
