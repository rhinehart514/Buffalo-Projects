import { handleReadSkills, handleSkillCommand } from "./handler";

export function GET(request: Request): Promise<Response> {
  return handleReadSkills(request);
}

export function POST(request: Request): Promise<Response> {
  return handleSkillCommand(request);
}
