import type { ReactNode } from "react";

import PublicLayout from "../(public)/layout";
import { SurfaceProviders } from "../surface-providers";

// Builder records share the public shell but live outside the (public) group
// so no loading.tsx boundary streams before the record resolves. An unknown
// or private handle must answer with a real 404 status, not a streamed 200.
// One toaster for every profile page, so what a room says as it sends you
// back to Your projects (a delete, with its Undo) is still there on arrival.
// Every page here is a dense signed-in screen, so its controls sit one step
// down (`data-density`, foundations.css); the shell around them does not.
export default function ProfileLayout({ children }: { children: ReactNode }) {
  return (
    <PublicLayout>
      <SurfaceProviders>
        <div className="contents" data-density="compact">
          {children}
        </div>
      </SurfaceProviders>
    </PublicLayout>
  );
}
