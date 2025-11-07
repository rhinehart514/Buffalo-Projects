"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, type FormEvent } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthStore } from "@/stores/authStore";

export function SignInScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signIn, loading, error, clearError } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [timeoutError, setTimeoutError] = useState<string | null>(null);

  // Add timeout for loading state (5 seconds)
  useEffect(() => {
    if (loading) {
      const timeout = setTimeout(() => {
        setTimeoutError(
          "Authentication is taking longer than expected. Please check your internet connection and try again."
        );
      }, 5000);
      return () => clearTimeout(timeout);
    } else {
      setTimeoutError(null);
    }
  }, [loading]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearError();
    setTimeoutError(null);

    try {
      await signIn(email, password);
      const raw = searchParams.get("redirect") || "/workspace";
      const fallbackRoute: Route = "/workspace";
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
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md border-white/[0.08] bg-[#0a0a0a]/80 backdrop-blur-xl">
        <CardHeader className="space-y-2">
          <CardTitle className="font-display text-5xl font-bold tracking-tight">
            Sign in
          </CardTitle>
          <CardDescription className="text-[15px] text-muted-foreground/70">
            Continue building your project.
          </CardDescription>
        </CardHeader>

        <form onSubmit={(event) => { void handleSubmit(event); }}>
          <CardContent className="space-y-6">
            {/* Error Alert */}
            {(error || timeoutError) && (
              <Alert
                variant="destructive"
                className="border-red-500/30 bg-red-500/10 text-red-200"
              >
                <AlertDescription className="text-sm">
                  {error || timeoutError}
                </AlertDescription>
              </Alert>
            )}

            {/* Email Field */}
            <div className="space-y-2.5">
              <Label
                htmlFor="email"
                className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"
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
                autoComplete="email"
                disabled={loading}
                className="h-12 rounded-xl border-white/10 bg-white/[0.03] text-[15px] placeholder:text-muted-foreground/40 focus-visible:border-primary/50 focus-visible:bg-white/[0.05] focus-visible:ring-0"
              />
            </div>

            {/* Password Field */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor="password"
                  className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"
                >
                  Password
                </Label>
                <Link
                  href="/support"
                  className="text-xs font-medium text-primary transition-colors hover:text-primary/80"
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
                autoComplete="current-password"
                disabled={loading}
                className="h-12 rounded-xl border-white/10 bg-white/[0.03] text-[15px] placeholder:text-muted-foreground/40 focus-visible:border-primary/50 focus-visible:bg-white/[0.05] focus-visible:ring-0"
              />
            </div>
          </CardContent>

          {/* Footer Actions */}
          <CardFooter className="flex flex-col gap-6">
            <Button
              type="submit"
              className="h-13 w-full rounded-full text-[15px] font-semibold shadow-lg shadow-primary/20 transition-all hover:shadow-primary/30"
              disabled={loading}
            >
              {loading ? "Signing in…" : "Sign in"}
            </Button>

            <div className="flex w-full flex-col gap-4 text-center">
              <p className="text-[15px] text-muted-foreground/80">
                New to Buffalo Projects?{" "}
                <Link
                  href="/join"
                  className="font-semibold text-primary transition-colors hover:text-primary/80"
                >
                  Create an account
                </Link>
              </p>
              <Link
                href="/local"
                className="text-sm text-muted-foreground/60 transition-colors hover:text-muted-foreground"
              >
                Continue without an account
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
