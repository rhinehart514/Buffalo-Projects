"use client";
/* eslint-disable @typescript-eslint/no-misused-promises, @typescript-eslint/no-floating-promises, @typescript-eslint/require-await, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, no-alert, no-undef */

import { Github, Check } from "lucide-react";
import { useState, useEffect } from "react";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/unified";
import { cn } from "@/lib/utils";
import type { GitHubConnection } from "@/services/githubOAuthService";

interface GitHubConnectionCardProps {
  userId: string;
  connection: GitHubConnection | null;
  onConnect: () => void;
  onDisconnect: () => void;
}

export function GitHubConnectionCard({
  connection,
  onConnect,
  onDisconnect,
}: GitHubConnectionCardProps) {
  const [rateLimit, setRateLimit] = useState<{
    limit: number;
    remaining: number;
    resetAt: Date | null;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const isConnected = Boolean(connection);

  // Fetch rate limit info if connected
  useEffect(() => {
    if (connection?.accessToken) {
      fetchRateLimit(connection.accessToken);
    }
  }, [connection]);

  async function fetchRateLimit(accessToken: string) {
    try {
      const response = await fetch("https://api.github.com/rate_limit", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const data = await response.json();
      setRateLimit({
        limit: data.rate.limit,
        remaining: data.rate.remaining,
        resetAt: data.rate.reset ? new Date(data.rate.reset * 1000) : null,
      });
    } catch (error) {
      console.error("Failed to fetch rate limit:", error);
    }
  }

  const handleDisconnect = async () => {
    const confirmed = confirm(
      "Disconnect GitHub? You'll need to reconnect to import private repositories.",
    );

    if (!confirmed) {
      return;
    }

    try {
      setIsLoading(true);
      onDisconnect();
    } finally {
      setIsLoading(false);
    }
  };

  const ratePercentage = rateLimit
    ? (rateLimit.remaining / rateLimit.limit) * 100
    : 0;

  return (
    <Card
      className={cn(
        "transition-all duration-200",
        isConnected
          ? "border-primary/30 bg-card/50"
          : "border-border/50 bg-card/50",
      )}
    >
      <CardHeader className="p-4 pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Github
              className={cn(
                "h-4 w-4",
                isConnected ? "text-primary" : "text-muted-foreground",
              )}
            />
            <div>
              <CardTitle className="text-sm font-semibold">
                {isConnected ? `@${connection?.githubUsername}` : "GitHub"}
              </CardTitle>
              <CardDescription className="text-xs">
                {isConnected ? "Connected" : "Not connected"}
              </CardDescription>
            </div>
          </div>
          {isConnected && <Check className="h-4 w-4 text-primary" />}
        </div>
      </CardHeader>

      <CardContent className="p-4 pt-0 space-y-3">
        {!isConnected ? (
          // Disconnected State - Coming Soon
          <>
            <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-blue-500/10 border border-blue-500/20">
              <span className="text-xs font-medium text-blue-400">
                Coming Soon
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              GitHub OAuth connection will allow private repository imports.
            </p>

            <Button
              onClick={onConnect}
              size="sm"
              className="w-full"
              leftIcon={<Github className="h-4 w-4" />}
              disabled={true}
            >
              Connect GitHub
            </Button>
          </>
        ) : (
          // Connected State
          <>
            {/* Rate Limit Info - Only show if approaching limit */}
            {rateLimit && ratePercentage < 50 && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">API Requests</span>
                <span className="font-mono tabular-nums">
                  {rateLimit.remaining.toLocaleString()} /{" "}
                  {rateLimit.limit.toLocaleString()}
                </span>
              </div>
            )}

            <Button
              onClick={handleDisconnect}
              variant="outline"
              size="sm"
              className="w-full"
              disabled={isLoading}
            >
              {isLoading ? "..." : "Disconnect"}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
