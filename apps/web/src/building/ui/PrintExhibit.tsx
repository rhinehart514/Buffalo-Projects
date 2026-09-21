"use client";

import { Button } from "@/components/ui/Button";

export function PrintExhibit() {
  return (
    <Button
      variant="outline"
      className="build-no-print"
      onClick={() => window.print()}
    >
      Print exhibit
    </Button>
  );
}
