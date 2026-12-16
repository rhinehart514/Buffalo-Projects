import { HandoffComplete } from "@/components/auth/HandoffComplete";

export default function ClaudeCompletePage() {
  return <HandoffComplete endpoint="/api/auth/claude/complete" door="Claude" />;
}
