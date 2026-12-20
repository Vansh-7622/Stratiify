import type { ActorContext } from "../middleware/workspaceContext.js";
import { ActivityModel, makeExternalId } from "../models/index.js";

export const ACTIVITY_TYPES = [
  "project_created",
  "project_updated",
  "task_created",
  "task_completed",
  "milestone_completed",
  "feature_updated",
  "roadmap_updated",
  "release_updated",
  "competitor_updated",
] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export async function recordActivity(params: {
  actor: ActorContext;
  projectId?: string | null;
  projectName?: string | null;
  type: ActivityType;
  title: string;
  detail: string;
  actorName?: string;
}): Promise<void> {
  try {
    await ActivityModel.create({
      externalId: makeExternalId("act"),
      workspaceId: params.actor.workspaceId,
      ownerId: params.actor.userId,
      ownershipStatus: params.actor.ownershipStatus,
      projectId: params.projectId ?? null,
      projectName: params.projectName ?? null,
      type: params.type,
      title: params.title,
      detail: params.detail,
      actor: params.actorName?.trim() || "Workspace User",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.warn(
      "[activity] Failed to record activity:",
      err instanceof Error ? err.message : err
    );
  }
}
