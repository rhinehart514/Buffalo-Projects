// SKILLS (Work context), client-safe public interface.
// Server-only operations live in "@/projects/skills/server". Rules: docs/architecture.md#work-grid-stage.

export {
  CREDENTIAL_TAGS,
  isCredential,
  SKILL_TAGS,
  skillGroup,
  skillLabel,
  skillPattern,
  workPattern,
  skillTagSchema,
} from "./vocabulary";
export {
  dismissedSkillLineSchema,
  emptyDecision,
  normalizeAudiences,
  ownSkillsViewSchema,
  settableSkillAudienceSchema,
  shownSkillSchema,
  skillAudienceSchema,
  skillCommandSchema,
  skillDecisionSchema,
  skillEvidenceLineSchema,
  skillStrengthSchema,
  skillVouchSchema,
  suggestedSkillSchema,
  type DismissedSkillLine,
  type EvidenceField,
  type OwnSkillsView,
  type ShownSkill,
  type SkillAudience,
  type SkillCommand,
  type SkillDecision,
  type SkillEvidenceLine,
  type SkillVouch,
  type SuggestedSkill,
} from "./model";
export {
  extractSkillEvidence,
  entryCouldShowSkill,
  linesOf,
  projectListedSkills,
  type EntryForSkills,
  type ProjectForSkills,
} from "./extract";
export {
  audienceIncludes,
  evidenceVisibleTo,
  resolveOwnSkills,
  shownSkillsForReader,
  vouchesForSkill,
  type SkillReader,
  type VouchForSkills,
} from "./resolve";
