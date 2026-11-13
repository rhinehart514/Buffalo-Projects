/**
 * What the signed-in profile surfaces are given to draw. These are view
 * models: every string is already the words to show. A surface never reads
 * storage, so the same component renders a fixture, an emulator account or
 * production.
 */

export type {
  PendingQuestion,
  SideNote,
  Tone,
} from "@/exchanges/betweenContract";

export type { OpenModel, PaperRow, TableRow } from "@/calls/contract";
