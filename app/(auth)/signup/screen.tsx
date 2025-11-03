"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuthStore } from "@/stores/authStore";

type Experience = "student" | "first_time" | "serial" | "educator";

export function SignUpScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signUp, loading, error, clearError } = useAuthStore();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    firstName: "",
    lastName: "",
    buffaloConnection: "",
    entrepreneurshipExperience: "" as Experience | "",
  });
  const [passwordError, setPasswordError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearError();
    setPasswordError("");

    if (formData.password !== formData.confirmPassword) {
      setPasswordError("Passwords must match");
      return;
    }

    if (formData.password.length < 6) {
      setPasswordError("Password must be at least 6 characters long");
      return;
    }

    try {
      await signUp(formData.email, formData.password, {
        ...(formData.firstName ? { firstName: formData.firstName } : {}),
        ...(formData.lastName ? { lastName: formData.lastName } : {}),
        ...(formData.buffaloConnection
          ? { buffaloConnection: formData.buffaloConnection }
          : {}),
        ...(formData.entrepreneurshipExperience
          ? { entrepreneurshipExperience: formData.entrepreneurshipExperience }
          : {}),
      });
      const raw = searchParams.get("redirect") || "/studio";
      const fallbackRoute: Route = "/studio";
      const safeRoute =
        raw.startsWith("/") && !raw.startsWith("//")
          ? (raw as Route)
          : fallbackRoute;
      router.push(safeRoute);
    } catch {
      // handled by store
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background">
      <div
        className="pointer-events-none absolute inset-0 bg-hero-grid opacity-60"
        aria-hidden
      />
      <div className="pointer-events-none absolute left-[12%] top-[18%] h-72 w-72 rounded-full bg-primary/25 blur-[150px]" />
      <div className="pointer-events-none absolute right-[8%] bottom-[12%] h-80 w-80 rounded-full bg-blue-400/20 blur-[160px]" />

      <div className="relative z-10 grid w-full max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[0.95fr_1.05fr] lg:px-8">
        <Card className="relative overflow-hidden border border-white/10 bg-white/[0.05] backdrop-blur-xl">
          <div className="pointer-events-none absolute -left-10 top-[-80px] h-56 w-56 rounded-full bg-primary/25 blur-[120px]" />
          <CardHeader className="space-y-4">
            <Link
              href="/projects"
              className="inline-flex items-center gap-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-soft">
                B
              </span>
              Back to projects
              <ArrowRight className="h-4 w-4" />
            </Link>
            <div className="space-y-2">
              <CardTitle className="font-display text-3xl text-foreground">
                Create your account
              </CardTitle>
              <CardDescription className="text-sm text-muted-foreground">
                Join Buffalo’s community of builders and collaborators.
              </CardDescription>
            </div>
          </CardHeader>

          <form
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
          >
            <CardContent className="space-y-5">
              {(error || passwordError) && (
                <Alert
                  variant="destructive"
                  className="border border-red-500/40 bg-red-500/10 text-red-100"
                >
                  <AlertDescription>{error || passwordError}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label
                    htmlFor="firstName"
                    className="text-xs uppercase tracking-[0.28em] text-muted-foreground"
                  >
                    First name
                  </Label>
                  <Input
                    id="firstName"
                    type="text"
                    placeholder="Jordan"
                    value={formData.firstName}
                    onChange={(e) =>
                      setFormData({ ...formData, firstName: e.target.value })
                    }
                    disabled={loading}
                  />
                </div>
                <div className="space-y-2">
                  <Label
                    htmlFor="lastName"
                    className="text-xs uppercase tracking-[0.28em] text-muted-foreground"
                  >
                    Last name
                  </Label>
                  <Input
                    id="lastName"
                    type="text"
                    placeholder="Williams"
                    value={formData.lastName}
                    onChange={(e) =>
                      setFormData({ ...formData, lastName: e.target.value })
                    }
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="email"
                  className="text-xs uppercase tracking-[0.28em] text-muted-foreground"
                >
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@buffaloprojects.com"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  required
                  disabled={loading}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label
                    htmlFor="password"
                    className="text-xs uppercase tracking-[0.28em] text-muted-foreground"
                  >
                    Password
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    required
                    disabled={loading}
                  />
                </div>
                <div className="space-y-2">
                  <Label
                    htmlFor="confirmPassword"
                    className="text-xs uppercase tracking-[0.28em] text-muted-foreground"
                  >
                    Confirm password
                  </Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    placeholder="••••••"
                    value={formData.confirmPassword}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        confirmPassword: e.target.value,
                      })
                    }
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                  Buffalo connection
                </Label>
                <Input
                  placeholder="UB student, 43North founder, etc."
                  value={formData.buffaloConnection}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      buffaloConnection: e.target.value,
                    })
                  }
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                  Builder experience
                </Label>
                <Select
                  value={formData.entrepreneurshipExperience}
                  onValueChange={(value) =>
                    setFormData({
                      ...formData,
                      entrepreneurshipExperience: value as Experience,
                    })
                  }
                  disabled={loading}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose your experience" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="student">Student builder</SelectItem>
                    <SelectItem value="first_time">
                      First-time founder
                    </SelectItem>
                    <SelectItem value="serial">Serial entrepreneur</SelectItem>
                    <SelectItem value="educator">Educator / mentor</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-4 pt-2">
              <Button
                type="submit"
                className="h-11 w-full rounded-full text-sm font-semibold"
                disabled={loading}
              >
                <Sparkles className="mr-2 h-4 w-4" />
                {loading ? "Creating account…" : "Create account"}
              </Button>
              <p className="text-center text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link
                  href="/signin"
                  className="font-medium text-primary transition hover:text-primary/80"
                >
                  Sign in
                </Link>
              </p>
            </CardFooter>
          </form>
        </Card>

        <div className="hidden flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.04] p-10 backdrop-blur-2xl lg:flex">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-1 text-xs uppercase tracking-[0.28em] text-muted-foreground">
              Buffalo Projects
            </span>
            <h2 className="font-display text-4xl text-foreground">
              Builders publish credible public projects in minutes.
            </h2>
            <p className="text-sm leading-6 text-muted-foreground">
              Ship artifact-first project profiles, connect with qualified
              mentors, and stay in sync with cohorts across Buffalo.
            </p>
          </div>
          <div className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-6">
            <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
              You’ll unlock
            </p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>• Builder canvas with autosave and snapshots</li>
              <li>• Mentor Mode triage matched to your asks</li>
              <li>• Cohort nudges, digests, and checkpoint tracking</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
