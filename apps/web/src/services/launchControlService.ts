import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type {
  Campaign,
  CampaignChannel,
  DistributionAsset,
  Launch,
  LaunchGoal,
  LaunchStatus,
  ProjectUpdate,
  ProjectUpdateStatus,
  ReadinessSnapshot,
  ResponseEvent,
  ResponseEventType,
} from "@/types/accelerator";

function launchesRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("launches");
}

function campaignsRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("campaigns");
}

function responseEventsRef(builderId: string) {
  return adminDb
    .collection("builders")
    .doc(builderId)
    .collection("responseEvents");
}

function updatesRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("updates");
}

function toDate(value: unknown): Date {
  if (value instanceof Date) {
    return value;
  }
  if (value && typeof value === "object" && "toDate" in value) {
    const maybeTimestamp = value as { toDate?: unknown };
    if (typeof maybeTimestamp.toDate === "function") {
      return (maybeTimestamp.toDate as () => Date)();
    }
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date();
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function toOptionalDate(value: unknown): Date | undefined {
  if (!value) {
    return undefined;
  }
  return toDate(value);
}

function toReadinessSnapshot(value: unknown): ReadinessSnapshot | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const data = value as Record<string, unknown>;
  return {
    score: typeof data["score"] === "number" ? data["score"] : 0,
    label: typeof data["label"] === "string" ? data["label"] : "Draft",
    strengths: Array.isArray(data["strengths"])
      ? data["strengths"].filter(
          (item): item is string => typeof item === "string",
        )
      : [],
    gaps: Array.isArray(data["gaps"])
      ? data["gaps"].filter((item): item is string => typeof item === "string")
      : [],
    nextAction:
      typeof data["nextAction"] === "string"
        ? data["nextAction"]
        : "Choose the next launch action.",
    capturedAt: toDate(data["capturedAt"]),
  };
}

function toDistributionAsset(item: unknown): DistributionAsset | null {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return null;
  }
  const data = item as Record<string, unknown>;
  if (typeof data["id"] !== "string" || typeof data["label"] !== "string") {
    return null;
  }
  return {
    id: data["id"],
    builderId: stringValue(data["builderId"]),
    projectId: stringValue(data["projectId"]),
    launchId:
      typeof data["launchId"] === "string" ? data["launchId"] : undefined,
    campaignId:
      typeof data["campaignId"] === "string" ? data["campaignId"] : undefined,
    type:
      typeof data["type"] === "string"
        ? (data["type"] as DistributionAsset["type"])
        : "tracked_link",
    channel:
      typeof data["channel"] === "string"
        ? (data["channel"] as CampaignChannel)
        : undefined,
    label: data["label"],
    value: typeof data["value"] === "string" ? data["value"] : "",
    createdAt: toDate(data["createdAt"]),
  };
}

function toLaunch(doc: DocumentSnapshot, builderId: string): Launch {
  const data = (doc.data() ?? {}) as Record<string, unknown>;
  const shareAssets = Array.isArray(data["shareAssets"])
    ? data["shareAssets"]
        .map((item) => toDistributionAsset(item))
        .filter((item): item is DistributionAsset => item !== null)
    : [];

  return {
    id: doc.id,
    builderId,
    projectId: stringValue(data["projectId"]),
    goal: (data["goal"] as LaunchGoal | undefined) ?? "mentor",
    status: (data["status"] as LaunchStatus | undefined) ?? "draft",
    artifactUrl:
      typeof data["artifactUrl"] === "string" ? data["artifactUrl"] : undefined,
    shareAssets,
    targetAudience: Array.isArray(data["targetAudience"])
      ? data["targetAudience"].filter(
          (item): item is string => typeof item === "string",
        )
      : [],
    readinessSnapshot: toReadinessSnapshot(data["readinessSnapshot"]),
    createdAt: toDate(data["createdAt"]),
    updatedAt: toDate(data["updatedAt"]),
    launchedAt: toOptionalDate(data["launchedAt"]),
  };
}

function toCampaign(doc: DocumentSnapshot, builderId: string): Campaign {
  const data = (doc.data() ?? {}) as Record<string, unknown>;
  return {
    id: doc.id,
    builderId,
    projectId: stringValue(data["projectId"]),
    launchId: stringValue(data["launchId"]),
    channel: (data["channel"] as CampaignChannel | undefined) ?? "direct",
    target: stringValue(data["target"]),
    trackingUrl: stringValue(data["trackingUrl"]),
    message: stringValue(data["message"]),
    opens: typeof data["opens"] === "number" ? data["opens"] : 0,
    clicks: typeof data["clicks"] === "number" ? data["clicks"] : 0,
    replies: typeof data["replies"] === "number" ? data["replies"] : 0,
    conversions:
      typeof data["conversions"] === "number" ? data["conversions"] : 0,
    createdAt: toDate(data["createdAt"]),
    updatedAt: toDate(data["updatedAt"]),
    sentAt: toOptionalDate(data["sentAt"]),
  };
}

function toResponseEvent(
  doc: DocumentSnapshot,
  builderId: string,
): ResponseEvent {
  const data = (doc.data() ?? {}) as Record<string, unknown>;
  return {
    id: doc.id,
    builderId,
    projectId:
      typeof data["projectId"] === "string" ? data["projectId"] : undefined,
    launchId:
      typeof data["launchId"] === "string" ? data["launchId"] : undefined,
    campaignId:
      typeof data["campaignId"] === "string" ? data["campaignId"] : undefined,
    type: (data["type"] as ResponseEventType | undefined) ?? "page_view",
    channel:
      typeof data["channel"] === "string"
        ? (data["channel"] as CampaignChannel)
        : undefined,
    targetUrl:
      typeof data["targetUrl"] === "string" ? data["targetUrl"] : undefined,
    metadata:
      data["metadata"] && typeof data["metadata"] === "object"
        ? (data["metadata"] as Record<string, unknown>)
        : undefined,
    occurredAt: toDate(data["occurredAt"]),
  };
}

function toProjectUpdate(
  doc: DocumentSnapshot,
  builderId: string,
): ProjectUpdate {
  const data = (doc.data() ?? {}) as Record<string, unknown>;
  return {
    id: doc.id,
    builderId,
    projectId: stringValue(data["projectId"]),
    title: stringValue(data["title"]),
    body: stringValue(data["body"]),
    status: (data["status"] as ProjectUpdateStatus | undefined) ?? "draft",
    source: (data["source"] as ProjectUpdate["source"] | undefined) ?? "manual",
    readinessImpact:
      typeof data["readinessImpact"] === "string"
        ? data["readinessImpact"]
        : undefined,
    distributionPrompt:
      typeof data["distributionPrompt"] === "string"
        ? data["distributionPrompt"]
        : undefined,
    createdAt: toDate(data["createdAt"]),
    publishedAt: toOptionalDate(data["publishedAt"]),
  };
}

export async function getLaunches(builderId: string): Promise<Launch[]> {
  const snap = await launchesRef(builderId).get();
  return snap.docs
    .map((doc) => toLaunch(doc, builderId))
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
}

export async function createLaunch(
  builderId: string,
  data: {
    projectId: string;
    goal: LaunchGoal;
    status?: LaunchStatus;
    artifactUrl?: string;
    targetAudience?: string[];
    readinessSnapshot?: ReadinessSnapshot;
  },
): Promise<Launch> {
  const ref = launchesRef(builderId).doc();
  const now = FieldValue.serverTimestamp();
  await ref.set({
    projectId: data.projectId,
    goal: data.goal,
    status: data.status ?? "draft",
    artifactUrl: data.artifactUrl ?? null,
    targetAudience: data.targetAudience ?? [],
    readinessSnapshot: data.readinessSnapshot
      ? {
          ...data.readinessSnapshot,
          capturedAt: data.readinessSnapshot.capturedAt,
        }
      : null,
    shareAssets: [],
    createdAt: now,
    updatedAt: now,
    launchedAt: data.status === "launched" ? now : null,
  });

  await recordResponseEvent(builderId, {
    projectId: data.projectId,
    launchId: ref.id,
    type: "launch_created",
    metadata: { goal: data.goal, status: data.status ?? "draft" },
  });

  const doc = await ref.get();
  return toLaunch(doc, builderId);
}

function campaignTrackingUrl({
  artifactUrl,
  campaignId,
  channel,
}: {
  artifactUrl: string;
  campaignId: string;
  channel: CampaignChannel;
}) {
  try {
    const parsed = new URL(artifactUrl);
    parsed.searchParams.set("bp_campaign", campaignId);
    parsed.searchParams.set("bp_channel", channel);
    return parsed.toString();
  } catch {
    const joiner = artifactUrl.includes("?") ? "&" : "?";
    return `${artifactUrl}${joiner}bp_campaign=${encodeURIComponent(
      campaignId,
    )}&bp_channel=${encodeURIComponent(channel)}`;
  }
}

export async function getCampaigns(builderId: string): Promise<Campaign[]> {
  const snap = await campaignsRef(builderId).get();
  return snap.docs
    .map((doc) => toCampaign(doc, builderId))
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
}

export async function createCampaign(
  builderId: string,
  data: {
    projectId: string;
    launchId: string;
    channel: CampaignChannel;
    target: string;
    message: string;
    artifactUrl: string;
  },
): Promise<Campaign> {
  const ref = campaignsRef(builderId).doc();
  const now = FieldValue.serverTimestamp();
  const trackingUrl = campaignTrackingUrl({
    artifactUrl: data.artifactUrl,
    campaignId: ref.id,
    channel: data.channel,
  });
  await ref.set({
    projectId: data.projectId,
    launchId: data.launchId,
    channel: data.channel,
    target: data.target,
    trackingUrl,
    message: data.message,
    opens: 0,
    clicks: 0,
    replies: 0,
    conversions: 0,
    createdAt: now,
    updatedAt: now,
    sentAt: now,
  });

  const asset: DistributionAsset = {
    id: `asset_${ref.id}`,
    builderId,
    projectId: data.projectId,
    launchId: data.launchId,
    campaignId: ref.id,
    type: "tracked_link",
    channel: data.channel,
    label: `${data.channel} tracked link`,
    value: trackingUrl,
    createdAt: new Date(),
  };

  await launchesRef(builderId)
    .doc(data.launchId)
    .set(
      {
        status: "launched",
        launchedAt: now,
        updatedAt: now,
        shareAssets: FieldValue.arrayUnion(asset),
      },
      { merge: true },
    );

  await recordResponseEvent(builderId, {
    projectId: data.projectId,
    launchId: data.launchId,
    campaignId: ref.id,
    type: "campaign_created",
    channel: data.channel,
    targetUrl: trackingUrl,
    metadata: { target: data.target },
  });

  const doc = await ref.get();
  return toCampaign(doc, builderId);
}

export async function getResponseEvents(
  builderId: string,
): Promise<ResponseEvent[]> {
  const snap = await responseEventsRef(builderId).get();
  return snap.docs
    .map((doc) => toResponseEvent(doc, builderId))
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
    .slice(0, 150);
}

export async function recordResponseEvent(
  builderId: string,
  data: {
    projectId?: string;
    launchId?: string;
    campaignId?: string;
    type: ResponseEventType;
    channel?: CampaignChannel;
    targetUrl?: string;
    metadata?: Record<string, unknown>;
  },
): Promise<ResponseEvent> {
  const ref = responseEventsRef(builderId).doc();
  const now = FieldValue.serverTimestamp();
  let projectId = data.projectId;
  let launchId = data.launchId;
  let channel = data.channel;
  if (data.campaignId && (!projectId || !launchId || !channel)) {
    const campaignDoc = await campaignsRef(builderId)
      .doc(data.campaignId)
      .get();
    if (campaignDoc.exists) {
      const campaign = toCampaign(campaignDoc, builderId);
      projectId = projectId ?? campaign.projectId;
      launchId = launchId ?? campaign.launchId;
      channel = channel ?? campaign.channel;
    }
  }
  await ref.set({
    projectId: projectId ?? null,
    launchId: launchId ?? null,
    campaignId: data.campaignId ?? null,
    type: data.type,
    channel: channel ?? null,
    targetUrl: data.targetUrl ?? null,
    metadata: data.metadata ?? {},
    occurredAt: now,
  });

  if (data.campaignId) {
    const counter =
      data.type === "page_view"
        ? { opens: FieldValue.increment(1) }
        : data.type.endsWith("_click")
          ? { clicks: FieldValue.increment(1) }
          : {};
    if (Object.keys(counter).length > 0) {
      await campaignsRef(builderId)
        .doc(data.campaignId)
        .set(
          {
            ...counter,
            updatedAt: now,
          },
          { merge: true },
        );
    }
  }

  const doc = await ref.get();
  return toResponseEvent(doc, builderId);
}

export async function getProjectUpdates(
  builderId: string,
): Promise<ProjectUpdate[]> {
  const snap = await updatesRef(builderId).get();
  return snap.docs
    .map((doc) => toProjectUpdate(doc, builderId))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function createProjectUpdate(
  builderId: string,
  data: {
    projectId: string;
    title: string;
    body: string;
    status?: ProjectUpdateStatus;
    source?: ProjectUpdate["source"];
    readinessImpact?: string;
    distributionPrompt?: string;
  },
): Promise<ProjectUpdate> {
  const ref = updatesRef(builderId).doc();
  const now = FieldValue.serverTimestamp();
  const status = data.status ?? "draft";
  await ref.set({
    projectId: data.projectId,
    title: data.title,
    body: data.body,
    status,
    source: data.source ?? "manual",
    readinessImpact: data.readinessImpact ?? null,
    distributionPrompt: data.distributionPrompt ?? null,
    createdAt: now,
    publishedAt:
      status === "published" || status === "distributed" ? now : null,
  });

  if (status === "published" || status === "distributed") {
    await recordResponseEvent(builderId, {
      projectId: data.projectId,
      type: "update_published",
      metadata: { title: data.title, status },
    });
  }

  const doc = await ref.get();
  return toProjectUpdate(doc, builderId);
}
