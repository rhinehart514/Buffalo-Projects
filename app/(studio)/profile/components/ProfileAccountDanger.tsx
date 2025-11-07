"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/unified";
import { Button } from "@/components/unified";

interface ProfileAccountDangerProps {
  onPasswordReset: () => void;
  onAccountDelete: () => void;
}

export function ProfileAccountDanger({
  onPasswordReset,
  onAccountDelete,
}: ProfileAccountDangerProps) {
  return (
    <Card className="rounded-lg border border-border bg-card">
      <CardHeader>
        <CardTitle className="text-lg text-foreground">
          Account Management
        </CardTitle>
        <CardDescription className="text-xs text-muted-foreground">
          Manage your account security and data
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-col gap-2 rounded border border-border bg-background/50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <div className="text-sm font-medium text-foreground">Password</div>
            <p className="text-xs text-muted-foreground">
              Reset your password via email
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={onPasswordReset}>
            Reset Password
          </Button>
        </div>

        <div className="flex flex-col gap-2 rounded border border-red-600/30 bg-red-950/10 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <div className="text-sm font-medium text-red-500">Danger Zone</div>
            <p className="text-xs text-muted-foreground">
              Permanently delete your account and all associated data
            </p>
          </div>
          <Button variant="destructive" size="sm" onClick={onAccountDelete}>
            Delete Account
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
