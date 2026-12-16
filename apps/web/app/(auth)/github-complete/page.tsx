import { HandoffComplete } from "@/components/auth/HandoffComplete";

export default function GitHubCompletePage() {
  return <HandoffComplete endpoint="/api/auth/github/complete" door="GitHub" />;
}
