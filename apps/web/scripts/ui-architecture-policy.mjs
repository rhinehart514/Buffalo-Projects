import { posix } from "node:path";

const UI_PREFIX = "src/components/ui/";
const UI_SLOT_EXEMPT_FILES = new Set([
  `${UI_PREFIX}fieldShared.tsx`,
  `${UI_PREFIX}index.ts`,
  // No element of their own to name: a bare figure, a glyph whose svg the
  // surrounding stylesheet strokes, and a picture drawn into the caller's frame.
  `${UI_PREFIX}Count.tsx`,
  `${UI_PREFIX}Icon.tsx`,
  `${UI_PREFIX}CoverImage.tsx`,
]);
const SAY_PREFIX = "src/components/patterns/Say/";
/** Hand-drawn icons live in one place; vendor icons stay behind src/icons. */
const ICON_OWNER_PREFIXES = [UI_PREFIX, "src/icons/"];
/** Drawings, not icons: art that may draw its own paths. */
const ILLUSTRATION_FILES = new Set([
  "app/NotFoundContent.tsx",
  "src/components/status/RocketLoader.tsx",
]);
/** What the profile's first part kit still holds, until the overlays take it. */
const PROFILE_PARTS_FILE = "src/profile/parts";
const PROFILE_PARTS_LEFT = new Set(["useReturnFocus", "AnswerPanel"]);
const PROFILE_PART_HOMES = {
  Icon: "@/components/ui/Icon",
  Key: "@/components/ui/Key",
  Check: "@/components/ui/Check",
  Count: "@/components/ui/Count",
  ConfirmButton: "@/components/ui/ConfirmButton",
  Face: "@/components/ui/Face",
  AgentFace: "@/components/ui/AgentFace",
  Thumb: "@/components/ui/Thumb",
  CoverImage: "@/components/ui/CoverImage",
  OwnPicture: "@/components/ui/OwnPicture",
  Move: '@/components/ui/Button (variant="move" or "move-quiet")',
  useSay: "say() from @/components/patterns/Say/say",
  SayContext: "say() from @/components/patterns/Say/say",
  FLOAT: "@/components/motion/float",
};
const PATTERNS_PREFIX = "src/components/patterns/";
const UI_FOUNDATION_IMPORT_PREFIXES = [
  UI_PREFIX,
  "src/icons/",
  "src/lib/",
  "src/styles/",
];
/** docs/architecture.md: patterns import only these, never a domain folder. */
const PATTERNS_FOUNDATION_IMPORT_PREFIXES = [
  "src/components/",
  "src/icons/",
  "src/lib/",
  "src/styles/",
  "src/tokens/",
  "src/utils/",
];

/**
 * Components merged into one owner. Importing a retired path fails with the
 * name of what replaced it, so a deleted container, label or empty state
 * cannot come back beside its replacement.
 */
const RETIRED_UI_MODULES = new Map([
  [
    "src/components/ui/Card",
    "Plate (variant surface) from @/components/ui/Plate",
  ],
  [
    "src/components/ui/Surface",
    "Plate from @/components/ui/Plate; a page is IndexPage, DetailPage, ReadPage or FormPage from @/components/patterns",
  ],
  [
    "src/components/ui/surfaceGeometry",
    "the padding and radius props of @/components/ui/Plate",
  ],
  [
    "src/components/composition/Plate",
    'Plate variant="floating" from @/components/ui/Plate',
  ],
  ["src/components/composition/Rows", "Rows and Row from @/components/ui/Rows"],
  [
    "src/components/ui/Badge",
    "Tag from @/components/ui/Tag (tone muted, success, warning or danger; fill bare)",
  ],
  [
    "src/components/ui/EmptyState",
    "Empty from @/components/patterns/Empty (nothing-yet, error or gated)",
  ],
  [
    "src/components/ui/Alert",
    'Empty variant="error" from @/components/patterns/Empty, or Plate variant="success" for a confirmation',
  ],
  [
    "src/components/status/ErrorState",
    'Empty variant="error" page from @/components/patterns/Empty',
  ],
]);

const BOUNDARY_CHECKS = [
  {
    name: "direct behavior primitive import",
    matches: [
      /^@base-ui\/react(?:\/|$)/u,
      /^@radix-ui\/react-/u,
      /^@react-aria\//u,
      /^@headlessui\/react(?:\/|$)/u,
      /^@ariakit\/react(?:\/|$)/u,
      /^react-aria(?:-components)?(?:\/|$)/u,
    ],
    allowed(file) {
      return file.startsWith(UI_PREFIX);
    },
  },
  {
    name: "direct icon vendor import",
    matches: [
      /^@phosphor-icons\/react(?:\/|$)/u,
      /^lucide-react(?:\/|$)/u,
      /^react-icons(?:\/|$)/u,
      /^@heroicons\/react(?:\/|$)/u,
      /^iconoir-react(?:\/|$)/u,
    ],
    allowed(file) {
      return file === "src/icons/index.ts";
    },
  },
  {
    name: "toast outside Say",
    matches: [/^sonner(?:\/|$)/u],
    allowed(file) {
      return file.startsWith(SAY_PREFIX);
    },
    fix: 'say({ look: "toast", ... }) from @/components/patterns/Say/say',
  },
  {
    name: "ui barrel import",
    matches: [/^@\/components\/ui$/u],
    allowed(file) {
      return file === `${UI_PREFIX}index.ts`;
    },
  },
];

const IMPORT_PATTERNS = [
  /\b(?:import|export)\s+(?:type\s+)?(?:[^"'`;]*?\s+from\s*)?["']([^"']+)["']/gu,
  /\b(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/gu,
];
const legacyReactWrapperPattern =
  /\b(?:(?:React\.)?forwardRef|(?:React\.)?useContext)\s*(?:<|\()/gu;
const drawnPathPattern = /<path\b[^>]*?\bd\s*=\s*["'][^"']+["']/gu;
const namedImportPattern =
  /\bimport\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/gu;

// One overlay engine (blueprint §6.1): only the primitives and patterns write
// an overlay role or a native <dialog>. Each finding's value names the fix.
const OVERLAY_OWNER_PREFIXES = [
  "src/components/ui/",
  "src/components/patterns/",
];
const overlayPattern =
  /\brole\s*=\s*\{?\s*["'`](dialog|alertdialog|menu)["'`]|<dialog\b/gu;
// Features build on Sheet, never on an assembled Dialog (components/INDEX.md).
const OVERLAY_FIXES = {
  dialog:
    'role="dialog": use Sheet (modal) or Panel (non-modal, in place) from @/components/patterns, or Popover from @/components/ui',
  alertdialog:
    'role="alertdialog": use ConfirmDialog from @/components/ui/Dialog',
  menu: 'role="menu": use DropdownMenu from @/components/ui/DropdownMenu',
  element: "<dialog>: use Sheet from @/components/patterns/Sheet",
};
// A native title= tooltip on an element; an iframe's title is its name.
const titleTooltipPattern =
  /<(?!iframe\b)([a-z][a-z0-9]*)\b(?:[^<>{}]|\{[^{}]*\})*?\stitle=/gu;
const magicLinkPattern = /\bmagic[\s-]link/giu;

export const UI_ARCHITECTURE_FINDING_NAMES = [
  ...BOUNDARY_CHECKS.map((check) => check.name),
  "ui import outside foundation",
  "ui primitive css module",
  "title tooltip",
  "magic link copy",
  "retired ui component import",
  "legacy React wrapper pattern",
  "ui primitive data-slot missing",
  "hand-rolled overlay",
  "inline svg icon",
  "retired profile part",
];

/** The fix each finding names when it fails the ratchet. */
export const UI_ARCHITECTURE_FINDING_FIXES = {
  "ui import outside foundation":
    "ui imports only ui/, icons/, lib/ and styles/; patterns import only components/, icons/, lib/, styles/, tokens/ and utils/. Pass the domain value in as a prop, or move the shared part down",
  "ui primitive css module":
    "move the primitive's material into src/styles/component-foundation.css, keyed on its data-slot, and delete the module",
  "title tooltip":
    "use Tooltip from @/components/ui/Tooltip beside an aria-label; title= never shows on touch or keyboard",
  "magic link copy":
    'say what happens ("we email you a link to sign in"); sign-in forms are EmailDoorField from src/emailDoor',
};

function lineNumberAt(source, index) {
  return source.slice(0, index).split(/\r?\n/).length;
}

function sourceLineAt(source, index) {
  const lineStart = source.lastIndexOf("\n", index - 1) + 1;
  const lineEnd = source.indexOf("\n", index);
  return source
    .slice(lineStart, lineEnd === -1 ? source.length : lineEnd)
    .trim();
}

function findingAt({ file, source, index, name, value }) {
  const context = sourceLineAt(source, index);
  return {
    file,
    line: lineNumberAt(source, index),
    name,
    value,
    context,
    sample: context.slice(0, 240),
  };
}

function internalImportTarget(file, specifier) {
  if (specifier.startsWith("@/")) {
    return posix.normalize(`src/${specifier.slice(2)}`);
  }
  if (specifier.startsWith(".")) {
    return posix.normalize(posix.join(posix.dirname(file), specifier));
  }
  return null;
}

function isUiFoundationTarget(target) {
  return UI_FOUNDATION_IMPORT_PREFIXES.some(
    (prefix) => target === prefix.slice(0, -1) || target.startsWith(prefix),
  );
}

function isPatternsFoundationTarget(target) {
  return PATTERNS_FOUNDATION_IMPORT_PREFIXES.some(
    (prefix) => target === prefix.slice(0, -1) || target.startsWith(prefix),
  );
}

function retiredReplacement(target) {
  return RETIRED_UI_MODULES.get(target.replace(/\.(?:tsx?|module\.css)$/u, ""));
}

function expectsUiDataSlot(file) {
  return (
    file.startsWith(UI_PREFIX) &&
    file.endsWith(".tsx") &&
    !file.endsWith(".test.tsx") &&
    !file.endsWith(".stories.tsx") &&
    !UI_SLOT_EXEMPT_FILES.has(file)
  );
}

export function collectUiArchitectureFindings({ file, source }) {
  const findings = [];

  if (
    file.endsWith(".tsx") &&
    !ICON_OWNER_PREFIXES.some((prefix) => file.startsWith(prefix)) &&
    !ILLUSTRATION_FILES.has(file)
  ) {
    for (const match of source.matchAll(drawnPathPattern)) {
      findings.push(
        findingAt({
          file,
          source,
          index: match.index ?? 0,
          name: "inline svg icon",
          value:
            "draw it as an entry in src/components/ui/Icon.tsx and render <Icon name>",
        }),
      );
    }
  }

  for (const match of source.matchAll(namedImportPattern)) {
    const target = internalImportTarget(file, match[2] ?? "");
    if (target !== PROFILE_PARTS_FILE) {
      continue;
    }
    for (const raw of (match[1] ?? "").split(",")) {
      const name = raw
        .trim()
        .replace(/^type\s+/u, "")
        .split(/\s+as\s+/u)[0];
      if (!name || PROFILE_PARTS_LEFT.has(name)) {
        continue;
      }
      findings.push(
        findingAt({
          file,
          source,
          index: match.index ?? 0,
          name: "retired profile part",
          value: `${name} moved: import it from ${PROFILE_PART_HOMES[name] ?? "its own module (see src/profile)"}`,
        }),
      );
    }
  }

  if (
    /\.[jt]sx$/u.test(file) &&
    !OVERLAY_OWNER_PREFIXES.some((prefix) => file.startsWith(prefix))
  ) {
    for (const match of source.matchAll(overlayPattern)) {
      findings.push(
        findingAt({
          file,
          source,
          index: match.index ?? 0,
          name: "hand-rolled overlay",
          value: OVERLAY_FIXES[match[1] ?? "element"],
        }),
      );
    }
  }

  if (file.startsWith(UI_PREFIX) && file.endsWith(".module.css")) {
    findings.push({
      file,
      line: 1,
      name: "ui primitive css module",
      value: file.slice(UI_PREFIX.length),
      context: "a primitive's material lives in component-foundation.css",
      sample: "a primitive's material lives in component-foundation.css",
    });
  }

  if (/\.[jt]sx$/u.test(file)) {
    for (const match of source.matchAll(titleTooltipPattern)) {
      findings.push(
        findingAt({
          file,
          source,
          index: match.index ?? 0,
          name: "title tooltip",
          value: `<${match[1]} title=>`,
        }),
      );
    }
  }

  if (/\.[jt]sx?$/u.test(file)) {
    for (const match of source.matchAll(magicLinkPattern)) {
      findings.push(
        findingAt({
          file,
          source,
          index: match.index ?? 0,
          name: "magic link copy",
          value: match[0],
        }),
      );
    }
  }

  if (expectsUiDataSlot(file) && !source.includes("data-slot")) {
    findings.push({
      file,
      line: 1,
      name: "ui primitive data-slot missing",
      value: file.slice(UI_PREFIX.length),
      context: "owned UI primitive has no stable data-slot",
      sample: "owned UI primitive has no stable data-slot",
    });
  }

  if (file.startsWith(UI_PREFIX)) {
    for (const match of source.matchAll(legacyReactWrapperPattern)) {
      findings.push(
        findingAt({
          file,
          source,
          index: match.index ?? 0,
          name: "legacy React wrapper pattern",
          value: match[0].replace(/\s+/g, ""),
        }),
      );
    }
  }

  for (const pattern of IMPORT_PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of source.matchAll(pattern)) {
      const specifier = match[1];
      if (!specifier) {
        continue;
      }
      const index = match.index ?? 0;

      for (const check of BOUNDARY_CHECKS) {
        if (
          !check.allowed(file) &&
          check.matches.some((candidate) => candidate.test(specifier))
        ) {
          findings.push(
            findingAt({
              file,
              source,
              index,
              name: check.name,
              value: check.fix ? `${specifier}: use ${check.fix}` : specifier,
            }),
          );
        }
      }

      const target = internalImportTarget(file, specifier);
      if (!target) {
        continue;
      }
      const replacement = retiredReplacement(target);
      if (replacement) {
        findings.push(
          findingAt({
            file,
            source,
            index,
            name: "retired ui component import",
            value: `${specifier} is retired: use ${replacement}`,
          }),
        );
      }
      if (
        (file.startsWith(UI_PREFIX) && !isUiFoundationTarget(target)) ||
        (file.startsWith(PATTERNS_PREFIX) &&
          !isPatternsFoundationTarget(target))
      ) {
        findings.push(
          findingAt({
            file,
            source,
            index,
            name: "ui import outside foundation",
            value: specifier,
          }),
        );
      }
    }
  }

  return findings;
}
