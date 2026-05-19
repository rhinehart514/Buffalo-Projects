"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function NewProjectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/app?new=1");
  }, [router]);

  return null;
}
