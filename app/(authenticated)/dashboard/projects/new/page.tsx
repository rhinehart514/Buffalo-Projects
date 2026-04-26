"use client";

import { IconArrowLeft } from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback } from "react";

import { CreateProjectWithTeam } from "@/components/projects";
import { ANIMATIONS } from "@/lib/animations";
import type { Project } from "@/types/accelerator";

const GRADIENT_BG =
  "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)";

export default function NewProjectPage() {
  const router = useRouter();

  const handleCreated = useCallback(
    (project: Project) => {
      router.push(`/dashboard/projects/${project.id}`);
    },
    [router],
  );

  const handleCancel = useCallback(() => {
    router.push("/dashboard/projects");
  }, [router]);

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Background */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: GRADIENT_BG }}
      />

      {/* Glows */}
      <div
        className="pointer-events-none absolute h-[500px] w-[600px] rounded-full opacity-50"
        style={{
          left: "50%",
          top: 100,
          transform: "translateX(-50%)",
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.12) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 px-6 py-10 md:px-12 md:pl-24">
        {/* Back link */}
        <m.div
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={ANIMATIONS.transition.butter}
          className="mb-8"
        >
          <Link
            href="/dashboard/projects"
            className="inline-flex items-center gap-2 text-sm text-[#8B8FA5] hover:text-[#EAEDF3] transition-colors"
          >
            <IconArrowLeft size={16} />
            Back to Projects
          </Link>
        </m.div>

        {/* Header */}
        <m.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.05 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            New Project
          </h1>
          <p className="mt-2 text-[#8B8FA5]">
            Create your project and invite your team
          </p>
        </m.div>

        {/* Create form */}
        <m.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.1 }}
          className="max-w-2xl"
        >
          <CreateProjectWithTeam
            onCreated={handleCreated}
            onCancel={handleCancel}
          />
        </m.div>
      </div>
    </div>
  );
}
