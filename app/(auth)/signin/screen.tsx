"use client";

import { ArrowRight, LogIn } from "lucide-react";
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
import { useAuthStore } from "@/stores/authStore";

export function SignInScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signIn, loading, error, clearError } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearError();

    try {
      await signIn(email, password);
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
      <div className="pointer-events-none absolute left-[10%] top-[20%] h-64 w-64 rounded-full bg-primary/25 blur-[140px]" />
      <div className="pointer-events-none absolute right-[5%] bottom-[15%] h-72 w-72 rounded-full bg-blue-400/20 blur-[160px]" />

      <div className="relative z-10 grid w-full max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
        <div className="hidden flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.04] p-10 backdrop-blur-2xl lg:flex">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-1 text-xs uppercase tracking-[0.28em] text-muted-foreground">
              Buffalo Projects
            </span>
            <h1 className="font-display text-4xl text-foreground">
              Welcome back to the Buffalo entrepreneur workspace.
            </h1>
            <p className="text-sm leading-6 text-muted-foreground">
              Continue documenting your pivots, sharing updates with professors,
              and collaborating with classmates. Every workspace is secured by
              Firebase and synced across devices.
            </p>
          </div>

          <div className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-6">
            <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
              What&apos;s new
            </p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>• AI prompt templates for customer discovery</li>
              <li>• Weekly timeline view to showcase milestones</li>
              <li>• Shareable public project profiles</li>
            </ul>
          </div>
        </div>

        <Card className="relative overflow-hidden border border-white/10 bg-white/[0.05] backdrop-blur-xl">
          <div className="pointer-events-none absolute -top-24 right-0 h-40 w-40 rounded-full bg-primary/30 blur-[110px]" />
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
                Sign in
              </CardTitle>
              <CardDescription className="text-sm text-muted-foreground">
                Access your Buffalo Projects workspace.
              </CardDescription>
            </div>
          </CardHeader>

          <form
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
          >
            <CardContent className="space-y-5">
              {error && (
                <Alert
                  variant="destructive"
                  className="border border-red-500/50 bg-red-500/10 text-red-100"
                >
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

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
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="password"
                    className="text-xs uppercase tracking-[0.28em] text-muted-foreground"
                  >
                    Password
                  </Label>
                  <Link
                    href="/support"
                    className="text-xs font-medium text-primary transition hover:text-primary/80"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-4 pt-2">
              <Button
                type="submit"
                className="h-11 w-full rounded-full text-sm font-semibold"
                disabled={loading}
              >
                <LogIn className="mr-2 h-4 w-4" />
                {loading ? "Signing in…" : "Sign in"}
              </Button>
              <p className="text-center text-sm text-muted-foreground">
                New to Buffalo Projects?{" "}
                <Link
                  href="/signup"
                  className="font-medium text-primary transition hover:text-primary/80"
                >
                  Create an account
                </Link>
              </p>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
}
