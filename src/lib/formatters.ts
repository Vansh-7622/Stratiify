import type { BadgeProps } from "@/components/ui";
import type {
  ActivityType,
  CapabilitySupport,
  CompetitorSourceType,
  FeatureStatus,
  IceInputs,
  MilestoneStatus,
  PriorityLevel,
  ProjectStatus,
  ReleaseStatus,
  RiceInputs,
  RoadmapHorizon,
  RoadmapStatus,
  TaskStatus,
} from "@/types/workspace";

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; badgeVariant: NonNullable<BadgeProps["variant"]> }
> = {
  planning: { label: "Planning", badgeVariant: "neutral" },
  in_progress: { label: "In Progress", badgeVariant: "accent" },
  in_review: { label: "In Review", badgeVariant: "warning" },
  completed: { label: "Completed", badgeVariant: "success" },
  on_hold: { label: "On Hold", badgeVariant: "outline" },
};

export const PRIORITY_META: Record<
  PriorityLevel,
  { label: string; badgeVariant: NonNullable<BadgeProps["variant"]>; rank: number }
> = {
  low: { label: "Low", badgeVariant: "outline", rank: 1 },
  medium: { label: "Medium", badgeVariant: "neutral", rank: 2 },
  high: { label: "High", badgeVariant: "warning", rank: 3 },
  critical: { label: "Critical", badgeVariant: "destructive", rank: 4 },
};

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; badgeVariant: NonNullable<BadgeProps["variant"]> }
> = {
  todo: { label: "To Do", badgeVariant: "neutral" },
  in_progress: { label: "In Progress", badgeVariant: "accent" },
  done: { label: "Done", badgeVariant: "success" },
};

export const MILESTONE_STATUS_META: Record<
  MilestoneStatus,
  { label: string; badgeVariant: NonNullable<BadgeProps["variant"]> }
> = {
  upcoming: { label: "Upcoming", badgeVariant: "neutral" },
  in_progress: { label: "In Progress", badgeVariant: "accent" },
  completed: { label: "Completed", badgeVariant: "success" },
};

export const FEATURE_STATUS_META: Record<
  FeatureStatus,
  { label: string; badgeVariant: NonNullable<BadgeProps["variant"]> }
> = {
  proposed: { label: "Proposed", badgeVariant: "outline" },
  planned: { label: "Planned", badgeVariant: "neutral" },
  in_progress: { label: "In Progress", badgeVariant: "accent" },
  in_review: { label: "In Review", badgeVariant: "warning" },
  shipped: { label: "Shipped", badgeVariant: "success" },
};

export const ROADMAP_HORIZON_META: Record<
  RoadmapHorizon,
  { label: string; subtitle: string }
> = {
  now: { label: "Now", subtitle: "Active execution & near-term delivery" },
  next: { label: "Next", subtitle: "Committed upcoming horizon" },
  later: { label: "Later", subtitle: "Exploratory & strategic backlog" },
};

export const ROADMAP_STATUS_META: Record<
  RoadmapStatus,
  { label: string; badgeVariant: NonNullable<BadgeProps["variant"]> }
> = {
  planned: { label: "Planned", badgeVariant: "neutral" },
  in_progress: { label: "In Progress", badgeVariant: "accent" },
  at_risk: { label: "At Risk", badgeVariant: "destructive" },
  completed: { label: "Completed", badgeVariant: "success" },
};

export const RELEASE_STATUS_META: Record<
  ReleaseStatus,
  { label: string; badgeVariant: NonNullable<BadgeProps["variant"]> }
> = {
  planned: { label: "Planned", badgeVariant: "neutral" },
  in_progress: { label: "In Progress", badgeVariant: "accent" },
  ready: { label: "Ready for Release", badgeVariant: "warning" },
  released: { label: "Released", badgeVariant: "success" },
};

export const COMPETITOR_SOURCE_META: Record<
  CompetitorSourceType,
  { label: string; badgeVariant: NonNullable<BadgeProps["variant"]> }
> = {
  manual_entry: { label: "Manual Entry", badgeVariant: "accent" },
  sample_template: { label: "Sample Data", badgeVariant: "warning" },
  verified_research: { label: "Verified Research", badgeVariant: "success" },
};

export const CAPABILITY_SUPPORT_META: Record<
  CapabilitySupport,
  { label: string; badgeVariant: NonNullable<BadgeProps["variant"]> }
> = {
  full: { label: "Full", badgeVariant: "success" },
  partial: { label: "Partial", badgeVariant: "warning" },
  none: { label: "None", badgeVariant: "outline" },
  unknown: { label: "Unverified", badgeVariant: "neutral" },
};

export const ACTIVITY_TYPE_META: Record<
  ActivityType,
  { label: string; badgeVariant: NonNullable<BadgeProps["variant"]> }
> = {
  project_created: { label: "Project created", badgeVariant: "accent" },
  project_updated: { label: "Project updated", badgeVariant: "neutral" },
  task_created: { label: "Task created", badgeVariant: "neutral" },
  task_completed: { label: "Task completed", badgeVariant: "success" },
  milestone_completed: { label: "Milestone completed", badgeVariant: "success" },
  feature_updated: { label: "Feature updated", badgeVariant: "accent" },
  roadmap_updated: { label: "Roadmap updated", badgeVariant: "neutral" },
  release_updated: { label: "Release updated", badgeVariant: "accent" },
  competitor_updated: { label: "Competitor updated", badgeVariant: "neutral" },
};

/**
 * RICE = (Reach * Impact * Confidence) / Effort
 */
export function calculateRiceScore(rice: RiceInputs): number {
  const effort = Math.max(0.25, Number(rice.effort) || 1);
  const score = (rice.reach * rice.impact * rice.confidence) / effort;
  return Math.round(score * 10) / 10;
}

/**
 * ICE = (Impact * Confidence * Ease) / 3
 */
export function calculateIceScore(ice: IceInputs): number {
  const score = (ice.impact * ice.confidence * ice.ease) / 3;
  return Math.round(score * 10) / 10;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return "—";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

export function formatRelativeTimestamp(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;

  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.round(diffMs / 60000);

  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.round(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;

  return formatShortDate(isoTimestamp);
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
