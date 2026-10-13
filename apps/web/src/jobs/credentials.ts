/**
 * Local IT training credentials and the skill tags each one evidences. Tags
 * come from `JOB_SKILL_VOCABULARY` and only reach a job after a refresh reads
 * its description, so the program-level credentials also accept a clearly
 * IT-support job title (see `traineeReady.ts`).
 *
 * Only tags that point at IT work are listed. Microsoft Office, Excel, and
 * Outlook are taught too, but most office jobs ask for them, so they would
 * turn every clerical posting into an IT match; Windows is not a tag for the
 * same reason.
 */

export interface Credential {
  readonly slug: string;
  readonly label: string;
  readonly skills: readonly string[];
  /** A help-desk or desktop-support title counts without any tag. */
  readonly acceptsSupportTitle: boolean;
}

const DESKTOP_SUPPORT = [
  "help desk",
  "desktop support",
  "it troubleshooting",
  "computer hardware",
  "macos",
  "remote desktop",
  "active directory",
  "servicenow",
  "zendesk",
  "freshservice",
  "itil",
] as const;

const NETWORK_BASICS = ["networking", "tcp/ip", "lan/wan", "dhcp"];

const SECURITY_BASICS = ["firewalls", "vpn", "siem"];

/** Broad help-desk programs: hardware, operating systems, networking basics. */
const IT_SUPPORT_PROGRAM = [
  ...DESKTOP_SUPPORT,
  ...NETWORK_BASICS,
  "comptia a+",
  "google it support certificate",
];

export const CREDENTIALS: readonly Credential[] = [
  {
    slug: "per-scholas",
    label: "Per Scholas IT Support",
    skills: IT_SUPPORT_PROGRAM,
    acceptsSupportTitle: true,
  },
  {
    slug: "trocaire-it-jumpstart",
    label: "Trocaire IT Jumpstart Plus",
    skills: IT_SUPPORT_PROGRAM,
    acceptsSupportTitle: true,
  },
  {
    slug: "bcat",
    label: "BCAT",
    skills: IT_SUPPORT_PROGRAM,
    acceptsSupportTitle: true,
  },
  {
    slug: "goodwill-goodskills",
    label: "Goodwill GoodSkills",
    skills: IT_SUPPORT_PROGRAM,
    acceptsSupportTitle: true,
  },
  {
    slug: "google-it-support",
    label: "Google IT Support Certificate",
    // The certificate adds Linux and directory-service administration.
    skills: [...IT_SUPPORT_PROGRAM, "linux", "powershell"],
    acceptsSupportTitle: true,
  },
  {
    slug: "comptia-a-plus",
    label: "CompTIA A+",
    skills: [...DESKTOP_SUPPORT, ...NETWORK_BASICS, "comptia a+"],
    acceptsSupportTitle: true,
  },
  {
    slug: "comptia-network-plus",
    label: "CompTIA Network+",
    skills: [
      ...NETWORK_BASICS,
      "vpn",
      "cisco",
      "firewalls",
      "comptia network+",
      "ccna",
    ],
    acceptsSupportTitle: false,
  },
  {
    slug: "comptia-security-plus",
    label: "CompTIA Security+",
    skills: [...SECURITY_BASICS, "active directory", "comptia security+"],
    acceptsSupportTitle: false,
  },
  {
    slug: "cybersafe",
    label: "CyberSafe",
    skills: [...SECURITY_BASICS, "comptia security+"],
    acceptsSupportTitle: false,
  },
];

export function findCredential(slug: string): Credential | null {
  return CREDENTIALS.find((credential) => credential.slug === slug) ?? null;
}
