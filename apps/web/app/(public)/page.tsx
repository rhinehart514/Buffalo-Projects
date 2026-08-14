import DesignPage from "./design/page";

export default function DesignLibraryEntryPage() {
  // Render the public entry point in place. A page-level redirect is emitted
  // as a streamed loading shell by Next.js, which can leave visitors trapped
  // on the global loading UI when the follow-up navigation is interrupted.
  // `/design` remains available as a direct, source-linked alias.
  return <DesignPage />;
}
