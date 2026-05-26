"use client";

import { Search, ShieldCheck } from "lucide-react";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardMeta,
  CardTitle,
  Switch,
} from "@/components/ui-next";
import type {
  BuilderDiscoverySettings,
  DiscoveryOrgType,
} from "@/types/domain";

export const DEFAULT_DISCOVERY_SETTINGS: BuilderDiscoverySettings = {
  enabled: false,
  allowedOrgTypes: ["recruiter", "accelerator"],
  searchableFields: {
    skills: true,
    school: true,
    location: true,
    graduationYear: true,
    metrics: false,
  },
};

export interface DiscoveryContactRequestSummary {
  id: string;
  orgName?: string;
  orgType?: string;
  message: string;
  status: "pending" | "accepted" | "declined";
}

export interface DiscoverySearchImpressionSummary {
  id: string;
  orgName?: string;
  orgType?: string;
  query?: string;
}

const ORG_OPTIONS: Array<{
  value: DiscoveryOrgType;
  label: string;
  description: string;
}> = [
  {
    value: "recruiter",
    label: "Recruiters and employers",
    description: "Hiring teams looking for proof-backed builders.",
  },
  {
    value: "accelerator",
    label: "Accelerators and programs",
    description: "Programs scouting for shipped work and founder signals.",
  },
  {
    value: "investor",
    label: "Investors",
    description: "Early-stage funders looking for traction evidence.",
  },
  {
    value: "grant",
    label: "Grant programs",
    description: "Funders looking for mission or research-aligned projects.",
  },
  {
    value: "mentor",
    label: "Mentors and collaborators",
    description: "Operators, advisors, and peers who can help.",
  },
];

const FIELD_OPTIONS: Array<{
  value: keyof BuilderDiscoverySettings["searchableFields"];
  label: string;
  description: string;
}> = [
  {
    value: "skills",
    label: "Skills and project categories",
    description: "Languages, tools, tags, and the kinds of products you ship.",
  },
  {
    value: "school",
    label: "School",
    description: "Your school or program affiliation.",
  },
  {
    value: "graduationYear",
    label: "Graduation year",
    description: "Useful for internships, fellowships, and cohort timing.",
  },
  {
    value: "location",
    label: "Location",
    description: "City or region when you have shared one.",
  },
  {
    value: "metrics",
    label: "Metrics",
    description: "Revenue, users, growth, and similar traction signals.",
  },
];

export function normalizeDiscoverySettings(
  discovery?: Partial<BuilderDiscoverySettings>,
): BuilderDiscoverySettings {
  return {
    ...DEFAULT_DISCOVERY_SETTINGS,
    ...discovery,
    allowedOrgTypes:
      discovery?.allowedOrgTypes ?? DEFAULT_DISCOVERY_SETTINGS.allowedOrgTypes,
    searchableFields: {
      ...DEFAULT_DISCOVERY_SETTINGS.searchableFields,
      ...discovery?.searchableFields,
    },
  };
}

function ToggleOption({
  checked,
  label,
  description,
  disabled,
  onChange,
}: {
  checked: boolean;
  label: string;
  description: string;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Card
      variant="panel"
      padding="sm"
      className="flex items-start justify-between gap-4"
    >
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium text-foreground">{label}</p>
        <p className="mt-1 text-[12px] leading-5 text-foreground-secondary">
          {description}
        </p>
      </div>
      <Switch
        checked={checked}
        onChange={onChange}
        label={label}
        disabled={disabled}
      />
    </Card>
  );
}

export function DiscoverySettings({
  value,
  contactRequests = [],
  searchImpressions = [],
  disabled,
  onChange,
  onRespondToContact,
}: {
  value: BuilderDiscoverySettings;
  contactRequests?: DiscoveryContactRequestSummary[];
  searchImpressions?: DiscoverySearchImpressionSummary[];
  disabled?: boolean;
  onChange: (next: BuilderDiscoverySettings) => void;
  onRespondToContact?: (id: string, status: "accepted" | "declined") => void;
}) {
  const updateOrgType = (orgType: DiscoveryOrgType, checked: boolean) => {
    const allowedOrgTypes = checked
      ? Array.from(new Set([...value.allowedOrgTypes, orgType]))
      : value.allowedOrgTypes.filter((type) => type !== orgType);
    onChange({ ...value, allowedOrgTypes });
  };

  const updateSearchableField = (
    field: keyof BuilderDiscoverySettings["searchableFields"],
    checked: boolean,
  ) => {
    onChange({
      ...value,
      searchableFields: {
        ...value.searchableFields,
        [field]: checked,
      },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <Card variant="panel" padding="sm">
        <div className="flex items-start justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <ShieldCheck
                size={16}
                strokeWidth={1.7}
                className="text-foreground"
              />
              <p className="text-[14px] font-semibold text-foreground">
                Let organizations find me
              </p>
            </div>
            <p className="mt-2 text-[13px] leading-5 text-foreground-secondary">
              Let approved organizations find you through your project proof.
              You choose who can search and which fields they can use.
            </p>
          </div>
          <Switch
            checked={value.enabled}
            onChange={(enabled) => onChange({ ...value, enabled })}
            label="Let organizations find me"
            disabled={disabled}
          />
        </div>
      </Card>

      {value.enabled ? (
        <>
          <div>
            <p className="mb-2 text-[13px] font-medium text-foreground-secondary">
              Who can find me?
            </p>
            <div className="flex flex-col gap-2">
              {ORG_OPTIONS.map((option) => (
                <ToggleOption
                  key={option.value}
                  checked={value.allowedOrgTypes.includes(option.value)}
                  label={option.label}
                  description={option.description}
                  disabled={disabled}
                  onChange={(checked) => updateOrgType(option.value, checked)}
                />
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[13px] font-medium text-foreground-secondary">
              What is searchable?
            </p>
            <div className="flex flex-col gap-2">
              {FIELD_OPTIONS.map((option) => (
                <ToggleOption
                  key={option.value}
                  checked={value.searchableFields[option.value]}
                  label={option.label}
                  description={option.description}
                  disabled={disabled}
                  onChange={(checked) =>
                    updateSearchableField(option.value, checked)
                  }
                />
              ))}
            </div>
          </div>
        </>
      ) : (
        <Card variant="note" padding="sm" className="border-dashed">
          <div className="flex items-start gap-3">
            <Search
              size={16}
              strokeWidth={1.7}
              className="mt-1 text-foreground-secondary"
            />
            <div>
              <p className="text-[14px] font-medium text-foreground">
                Discovery is off
              </p>
              <p className="mt-1 text-[13px] leading-5 text-foreground-secondary">
                Your profile can still use normal privacy settings, but it will
                not be included in AI-native org search.
              </p>
            </div>
          </div>
        </Card>
      )}

      <Card variant="panel" padding="none">
        <CardHeader className="mb-0 px-4 py-4">
          <CardTitle className="text-[14px]">
            Recent searches that found you
          </CardTitle>
          <CardDescription>
            Organizations that surfaced this profile through discovery.
          </CardDescription>
        </CardHeader>
        <CardContent className="gap-0 divide-y divide-border px-4 pb-4">
          {searchImpressions.length === 0 && (
            <p className="pt-1 text-[13px] text-foreground-secondary">
              No one has searched for you yet.
            </p>
          )}
          {searchImpressions.map((impression) => (
            <div key={impression.id} className="py-3 first:pt-0 last:pb-0">
              <p className="text-[13px] font-semibold text-foreground">
                {impression.orgName ?? "Organization"}
              </p>
              <CardMeta className="mt-1 text-[10px]">
                {impression.orgType ?? "org"}
              </CardMeta>
              {impression.query && (
                <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-foreground-secondary">
                  &quot;{impression.query}&quot;
                </p>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card variant="panel" padding="none">
        <CardHeader className="mb-0 px-4 py-4">
          <CardTitle className="text-[14px]">Contact requests</CardTitle>
          <CardDescription>
            Review organization requests before contact details are shared.
          </CardDescription>
        </CardHeader>
        <CardContent className="gap-0 divide-y divide-border px-4 pb-4">
          {contactRequests.length === 0 && (
            <p className="pt-1 text-[13px] text-foreground-secondary">
              No contact requests yet.
            </p>
          )}
          {contactRequests.map((request) => (
            <div key={request.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-foreground">
                    {request.orgName ?? "Organization"}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <CardMeta className="text-[10px]">
                      {request.orgType ?? "org"}
                    </CardMeta>
                    <Badge
                      variant={
                        request.status === "accepted"
                          ? "success"
                          : request.status === "declined"
                            ? "destructive"
                            : "secondary"
                      }
                      appearance="light"
                      size="xs"
                    >
                      {request.status}
                    </Badge>
                  </div>
                </div>
                {request.status === "pending" && onRespondToContact && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      onClick={() => onRespondToContact(request.id, "declined")}
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-[12px]"
                    >
                      Decline
                    </Button>
                    <Button
                      type="button"
                      onClick={() => onRespondToContact(request.id, "accepted")}
                      variant="secondary"
                      size="sm"
                      className="h-7 px-2 text-[12px]"
                    >
                      Accept
                    </Button>
                  </div>
                )}
              </div>
              <p className="mt-2 line-clamp-3 text-[13px] leading-5 text-foreground-secondary">
                {request.message}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
