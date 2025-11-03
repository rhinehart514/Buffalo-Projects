import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Sparkles,
  LineChart,
  ShieldCheck,
  Radio,
  PenSquare,
  Rocket,
} from "lucide-react";
import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { easings, staggerContainer, staggerItem } from "@/lib/motion";
import { useGroupStore } from "@/stores/groupStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";

const stats = [
  { label: "Student founders", value: "320+" },
  { label: "Workspaces launched", value: "1.2K" },
  { label: "Universities in network", value: "6" },
];

const tools = [
  {
    icon: <PenSquare className="h-5 w-5 text-primary" />,
    title: "AI-powered workspace",
    description:
      "Organize canvases, interviews, and MVP plans with guidance tuned for Buffalo founders.",
  },
  {
    icon: <LineChart className="h-5 w-5 text-primary" />,
    title: "Pivot timeline",
    description:
      "Track every experiment and decision. See the narrative behind your traction at a glance.",
  },
  {
    icon: <ShieldCheck className="h-5 w-5 text-primary" />,
    title: "Secure sync",
    description:
      "Firebase-backed persistence with offline support so your work is safe in studio or on-the-go.",
  },
];

const communityHighlights = [
  {
    icon: <Sparkles className="h-5 w-5 text-primary" />,
    title: "Buffalo-first resources",
    description:
      "Curated funding, accelerators, and mentors that understand the Western New York ecosystem.",
  },
  {
    icon: <Radio className="h-5 w-5 text-primary" />,
    title: "Build in public",
    description:
      "Publish your workspace story, gather feedback, and attract collaborators from the community.",
  },
  {
    icon: <Rocket className="h-5 w-5 text-primary" />,
    title: "Launch ready",
    description:
      "From classroom assignments to investor demos, our playbooks help you ship with confidence.",
  },
];

const heroVariants = {
  hidden: { opacity: 0, y: 30 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: easings.easeOut,
      staggerChildren: 0.12,
      delayChildren: 0.1,
    },
  },
};

const heroChildVariants = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.45,
      ease: easings.easeOut,
    },
  },
};

const statsContainerVariants = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      ease: easings.easeOut,
      staggerChildren: 0.08,
    },
  },
};

const statItemVariants = {
  hidden: { opacity: 0, y: 12, scale: 0.95 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.3,
      ease: easings.easeOut,
    },
  },
};

export default function Landing() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { createWorkspace } = useWorkspaceStore();
  const { pendingGroupCode, setPendingGroupCode, joinGroup } = useGroupStore();

  const [startDialogOpen, setStartDialogOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [classCode, setClassCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [joinSuccessMessage, setJoinSuccessMessage] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (pendingGroupCode) {
      setClassCode(pendingGroupCode);
    }
  }, [pendingGroupCode]);

  const handleStartWorkspace = async () => {
    if (isCreating) {
      return;
    }

    const name = projectName.trim() || "Untitled project";
    const description = projectDescription.trim();
    const normalizedClassCode = classCode.trim().toUpperCase();

    setIsCreating(true);
    try {
      const workspace = await createWorkspace({
        projectName: name,
        ...(description ? { description } : {}),
        ...(normalizedClassCode ? { classCode: normalizedClassCode } : {}),
      });

      if (normalizedClassCode) {
        const membership = await joinGroup(normalizedClassCode, {
          workspaceCode: workspace.code,
          projectName: workspace.projectName,
          // participantName intentionally omitted; captured from workspace when available
          joinedAt: new Date().toISOString(),
          lastActivity: workspace.lastModified,
          status: "active",
        });
        if (!membership) {
          toast.warning(
            "Workspace created, but we could not verify that class code. You can try again from the dashboard.",
          );
        }
      }

      setPendingGroupCode(null);
      setStartDialogOpen(false);
      setProjectName("");
      setProjectDescription("");
      setClassCode("");
      toast.success("Workspace created. You can start building right away.");
      void navigate(`/workspace/${workspace.code}`);
    } catch (error) {
      console.error(error);
      toast.error("Unable to create workspace. Please try again.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoinGroup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isJoining) {
      return;
    }

    const normalizedCode = joinCode.trim().toUpperCase();
    if (!normalizedCode) {
      toast.error("Enter a valid class or group code");
      return;
    }

    setIsJoining(true);
    try {
      setPendingGroupCode(normalizedCode);
      setClassCode(normalizedCode);
      setJoinSuccessMessage(
        `Group code ${normalizedCode} saved. Create your workspace to join your class.`,
      );
      setStartDialogOpen(true);
      toast.success(
        `Saved ${normalizedCode}. Create a workspace to finish joining.`,
      );
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="bg-background text-foreground">
      <Dialog
        open={startDialogOpen}
        onOpenChange={(open) => {
          setStartDialogOpen(open);
          if (!open) {
            setJoinSuccessMessage(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg border-white/10 bg-[#0b0d0f]/90">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-foreground">
              Create your Buffalo workspace
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="project-name">Project name</Label>
              <Input
                id="project-name"
                placeholder="Local Food Delivery"
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-description">
                Project focus (optional)
              </Label>
              <Textarea
                id="project-description"
                placeholder="Add a quick note about what you’re building so suggestions feel on-brand."
                value={projectDescription}
                onChange={(event) => setProjectDescription(event.target.value)}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="class-code">Class or group code (optional)</Label>
              <Input
                id="class-code"
                placeholder="BUF-CLASS-SPRING24"
                value={classCode}
                onChange={(event) =>
                  setClassCode(event.target.value.toUpperCase())
                }
              />
              <p className="text-xs text-muted-foreground">
                Attach your workspace to a class now, or add it later from the
                dashboard once you have the code.
              </p>
            </div>
          </div>
          <DialogFooter className="flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setStartDialogOpen(false);
                setJoinSuccessMessage(null);
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                void handleStartWorkspace();
              }}
              disabled={isCreating}
              className="rounded-full px-4 text-sm font-semibold"
            >
              {isCreating ? "Creating…" : "Create workspace"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <section className="relative overflow-hidden border-b border-white/10">
        <div
          className="pointer-events-none absolute inset-0 bg-hero-grid opacity-70"
          aria-hidden="true"
        />
        <div className="pointer-events-none absolute left-1/2 top-[-10%] h-[340px] w-[340px] -translate-x-1/2 rounded-full bg-primary/40 blur-[160px]" />

        <motion.div
          className="relative mx-auto flex max-w-6xl flex-col items-center px-4 pt-28 pb-24 text-center sm:px-6 lg:px-8"
          {...(!shouldReduceMotion ? { initial: "hidden" as const } : {})}
          {...(!shouldReduceMotion ? { animate: "show" as const } : {})}
          {...(!shouldReduceMotion ? { variants: heroVariants } : {})}
        >
          <motion.div
            {...(!shouldReduceMotion ? { variants: heroChildVariants } : {})}
          >
            <Badge
              variant="secondary"
              className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs tracking-[0.28em] text-muted-foreground"
            >
              Buffalo-made platform
            </Badge>
          </motion.div>

          <motion.h1
            {...(!shouldReduceMotion ? { variants: heroChildVariants } : {})}
            className="mt-6 font-display text-4xl leading-tight text-foreground sm:text-5xl md:text-6xl"
          >
            Build smarter with the Buffalo Projects workspace.
          </motion.h1>

          <motion.p
            {...(!shouldReduceMotion ? { variants: heroChildVariants } : {})}
            className="mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg"
          >
            A unified HQ for canvases, interviews, AI insights, and publishable
            updates. Designed with the polish of a modern AI startup, built for
            the grit of Buffalo.
          </motion.p>

          <motion.div
            {...(!shouldReduceMotion ? { variants: heroChildVariants } : {})}
            className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4"
          >
            <Button
              onClick={() => {
                setJoinSuccessMessage(null);
                setStartDialogOpen(true);
              }}
              className="h-12 rounded-full px-8 text-sm font-semibold tracking-wide shadow-soft"
            >
              Start a workspace
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                void navigate("/resources");
              }}
              className="h-12 rounded-full px-6 text-sm text-muted-foreground hover:text-foreground"
            >
              Explore resource hub
            </Button>
          </motion.div>

          <motion.form
            onSubmit={(e) => {
              handleJoinGroup(e);
            }}
            {...(!shouldReduceMotion ? { variants: heroChildVariants } : {})}
            className="mt-6 w-full max-w-xl rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xl"
          >
            <div className="flex flex-col gap-3 sm:flex-row">
              <Input
                value={joinCode}
                onChange={(event) =>
                  setJoinCode(event.target.value.toUpperCase())
                }
                placeholder="Enter class or group code"
                aria-label="Class or group code"
                className="h-12 rounded-full border-white/10 bg-transparent px-4 text-sm uppercase tracking-[0.28em] text-foreground"
              />
              <Button
                type="submit"
                disabled={isJoining}
                className="h-12 rounded-full px-6 text-sm font-semibold"
              >
                {isJoining ? "Checking…" : "Join group"}
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Already have a class code? Save it here and we&apos;ll link your
              workspace automatically.
            </p>
            {joinSuccessMessage && (
              <p className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-100">
                {joinSuccessMessage}
              </p>
            )}
          </motion.form>

          <motion.div
            className="mt-14 grid w-full gap-4 sm:grid-cols-3"
            {...(!shouldReduceMotion
              ? { variants: statsContainerVariants }
              : {})}
          >
            {stats.map((stat) => (
              <motion.div
                key={stat.label}
                className="flex flex-col items-center rounded-2xl border border-white/10 bg-white/5 px-6 py-5 text-center backdrop-blur-xl"
                {...(!shouldReduceMotion ? { variants: statItemVariants } : {})}
              >
                <span className="font-display text-3xl font-semibold text-foreground">
                  {stat.value}
                </span>
                <span className="mt-2 text-xs uppercase tracking-[0.28em] text-muted-foreground">
                  {stat.label}
                </span>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </section>

      <motion.section
        className="border-b border-white/10"
        {...(!shouldReduceMotion ? { initial: "hidden" as const } : {})}
        {...(!shouldReduceMotion ? { whileInView: "show" as const } : {})}
        {...(!shouldReduceMotion ? { variants: staggerContainer } : {})}
        {...(!shouldReduceMotion
          ? { viewport: { once: true, amount: 0.2 } }
          : {})}
      >
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:px-8">
          <motion.div
            className="mx-auto flex max-w-3xl flex-col items-center gap-4 text-center"
            {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
          >
            <Badge
              variant="outline"
              className="border-white/10 text-xs tracking-[0.28em] text-muted-foreground"
            >
              Platform toolkit
            </Badge>
            <h2 className="font-display text-3xl text-foreground sm:text-4xl">
              Everything you need to go from idea to launch
            </h2>
            <p className="text-base text-muted-foreground">
              Ship faster with tools that understand Buffalo’s syllabus
              deadlines and real-world investor expectations.
            </p>
          </motion.div>

          <motion.div
            className="mt-14 grid gap-6 md:grid-cols-3"
            {...(!shouldReduceMotion ? { variants: staggerContainer } : {})}
          >
            {tools.map((tool) => (
              <motion.div
                key={tool.title}
                {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
              >
                <Card
                  variant="ghost"
                  className="group relative h-full border border-white/10 bg-white/5 backdrop-blur-xl transition duration-300 hover:border-white/30 hover:shadow-soft"
                >
                  <CardHeader className="pb-4">
                    <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
                      {tool.icon}
                    </div>
                    <CardTitle className="text-lg text-foreground">
                      {tool.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                      {tool.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </motion.section>

      <motion.section
        className="border-b border-white/10"
        {...(!shouldReduceMotion ? { initial: "hidden" as const } : {})}
        {...(!shouldReduceMotion ? { whileInView: "show" as const } : {})}
        {...(!shouldReduceMotion ? { variants: staggerContainer } : {})}
        {...(!shouldReduceMotion
          ? { viewport: { once: true, amount: 0.2 } }
          : {})}
      >
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <motion.div
              className="space-y-6"
              {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
            >
              <Badge
                variant="outline"
                className="border-white/10 text-xs tracking-[0.28em] text-muted-foreground"
              >
                Buffalo ecosystem
              </Badge>
              <h3 className="font-display text-3xl text-foreground sm:text-4xl">
                The only workspace tuned to the momentum of Western New York.
              </h3>
              <p className="text-base text-muted-foreground">
                Whether you’re pitching at UB Blackstone LaunchPad or sharing
                progress with your professor, Buffalo Projects keeps every
                stakeholder aligned.
              </p>

              <motion.div
                className="grid gap-5"
                {...(!shouldReduceMotion ? { variants: staggerContainer } : {})}
              >
                {communityHighlights.map((item) => (
                  <motion.div
                    key={item.title}
                    className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-md"
                    {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
                  >
                    <span className="mt-1 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                      {item.icon}
                    </span>
                    <div className="space-y-1">
                      <h4 className="font-display text-lg text-foreground">
                        {item.title}
                      </h4>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>

            <motion.div
              {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
            >
              <Card
                variant="ghost"
                className="relative overflow-hidden border border-white/10 bg-frost p-0 backdrop-blur-2xl"
              >
                <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary/20 blur-[120px]" />
                <CardHeader className="space-y-3 pb-0">
                  <span className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                    Buffalo Projects workflow
                  </span>
                  <CardTitle className="text-foreground">
                    Weekly snapshot
                  </CardTitle>
                  <CardDescription className="text-sm text-muted-foreground">
                    See how teams move from first canvas to published project in
                    under eight weeks.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5 pt-6">
                  <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-4 py-3 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">Monday</span>
                    <span>
                      AI-assisted customer discovery prompts generated
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-4 py-3 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">
                      Wednesday
                    </span>
                    <span>Pivot timeline updated with latest experiments</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-4 py-3 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">Friday</span>
                    <span>Public progress note published to community</span>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      </motion.section>

      <section>
        <div className="mx-auto max-w-6xl px-4 py-24 text-center sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] px-8 py-16 backdrop-blur-xl">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-primary/5" />
            <div className="relative mx-auto max-w-2xl space-y-6">
              <Badge
                variant="outline"
                className="border-white/10 text-xs tracking-[0.28em] text-muted-foreground"
              >
                Ready when you are
              </Badge>
              <h3 className="font-display text-3xl text-foreground sm:text-4xl">
                Launch your next Buffalo venture today.
              </h3>
              <p className="text-base text-muted-foreground">
                Create a free workspace, invite collaborators, and document
                every pivot with tooling crafted for the new wave of AI-native
                founders.
              </p>
              <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button
                  onClick={() => {
                    void navigate("/signup");
                  }}
                  className="h-12 rounded-full px-8 text-sm font-semibold tracking-wide shadow-soft"
                >
                  Claim your workspace
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    void navigate("/projects");
                  }}
                  className="h-12 rounded-full px-6 text-sm text-muted-foreground hover:text-foreground"
                >
                  Explore live projects
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
