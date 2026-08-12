import { workspaceManifest } from "../(authenticated)/app/workspaceManifest";

export function GET() {
  return new Response(JSON.stringify(workspaceManifest()), {
    headers: {
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "application/manifest+json",
    },
  });
}
