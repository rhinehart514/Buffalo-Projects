import type { PresenceMark } from "@/presence/model";
import { ProfileNights } from "@/presence/ProfileNights";

const base: Omit<
  PresenceMark,
  "eventId" | "date" | "eventName" | "eventPath" | "host"
> = {
  uid: "fixture",
  venue: null,
  projectRepo: null,
  projectTitle: null,
  projectUrl: null,
  visible: true,
  createdAt: "2026-11-04T00:00:00Z",
  updatedAt: "2026-11-04T00:00:00Z",
};

const marks: PresenceMark[] = [
  {
    ...base,
    eventId: "tuesday-build-night",
    date: "2099-11-10",
    eventName: "Tuesday build night",
    eventPath: "/events/tuesday-build-night",
    host: "Buffalo Projects",
    projectRepo: "rhinehart514/RodentRadar",
    projectTitle: "RodentRadar",
    projectUrl: "https://rodentradar.com",
  },
  {
    ...base,
    eventId: "women-in-tech",
    date: "2099-11-12",
    eventName: "Women in Tech",
    eventPath: "/events/women-in-tech",
    host: "TechBuffalo",
  },
  {
    ...base,
    eventId: "build-night-kickoff",
    date: "2026-10-13",
    eventName: "Build night kickoff",
    eventPath: "/events/build-night-kickoff",
    host: "Buffalo Projects",
    projectRepo: "rhinehart514/Buffalo-Projects",
    projectTitle: "Buffalo Projects",
    projectUrl: "https://buffaloprojects.com",
  },
];

export default (
  <div className="mx-auto max-w-[1180px] bg-background p-6">
    <ProfileNights marks={marks} />
  </div>
);
