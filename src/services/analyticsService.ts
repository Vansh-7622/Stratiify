import { apiGet, apiPost, assertValidId } from "@/lib/apiClient";
import type { Feature, Project } from "@/types/workspace";

export type AnalyticsTimeRange = "7d" | "30d" | "90d";

export interface AnalyticsTrendPoint {
  label: string;
  activeUsers: number;
  engagedSessions: number;
  conversionRate: number;
}

export interface RetentionCohortRow {
  cohort: string;
  week1: number;
  week2: number;
  week4: number;
  week8: number;
}

export interface FeatureAdoptionRow {
  featureId: string;
  featureName: string;
  projectId: string;
  projectName: string;
  adoptionPercent: number;
  weeklyActiveTeams: number;
}

export interface ConversionFunnelStep {
  step: string;
  users: number;
  ratePercent: number;
}

export interface AnalyticsDataset {
  id?: string;
  workspaceId?: string;
  isDemoData: true;
  sourceLabel: string;
  range: AnalyticsTimeRange;
  projectId: string | "all";
  summary: {
    activeUsers: number;
    activeUsersDelta: string;
    engagementRate: number;
    avgSessionMinutes: number;
    retentionWeek4: number;
    conversionRate: number;
    growthPercent: number;
  };
  trends: AnalyticsTrendPoint[];
  retentionCohorts: RetentionCohortRow[];
  featureAdoption: FeatureAdoptionRow[];
  conversionFunnel: ConversionFunnelStep[];
}

function deterministicHash(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 100000;
  }
  return hash;
}

export function buildDeterministicAnalytics(params: {
  workspaceId: string;
  range: AnalyticsTimeRange;
  projectId: string | "all";
  projects: Project[];
  features: Feature[];
}): AnalyticsDataset {
  const { workspaceId, range, projectId, projects, features } = params;

  const rangeMultiplier = range === "7d" ? 0.42 : range === "30d" ? 1 : 2.35;
  const projectScopeFactor =
    projectId === "all"
      ? 1
      : 0.35 + ((deterministicHash(projectId) % 35) / 100);
  const wsHash = deterministicHash(`${workspaceId}-${projectId}`);

  const baseActive = Math.round(
    (1840 + (wsHash % 620)) * rangeMultiplier * projectScopeFactor
  );

  const labels =
    range === "7d"
      ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
      : range === "30d"
        ? ["Wk 1", "Wk 2", "Wk 3", "Wk 4", "Wk 5"]
        : ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const trends: AnalyticsTrendPoint[] = labels.map((label, idx) => {
    const wave = Math.sin(idx * 0.9 + (wsHash % 5)) * 0.06;
    const growthSlope = 1 + idx * 0.055;
    const activeUsers = Math.max(
      60,
      Math.round((baseActive / labels.length) * (growthSlope + wave))
    );
    const engagedSessions = Math.round(activeUsers * (2.4 + (idx % 3) * 0.18));
    const conversionRate =
      Math.round((14.2 + idx * 0.9 + (wsHash % 3)) * 10) / 10;
    return {
      label,
      activeUsers,
      engagedSessions,
      conversionRate,
    };
  });

  const scopedFeatures =
    projectId === "all"
      ? features
      : features.filter((f) => f.projectId === projectId);

  const projectNameMap = new Map(projects.map((p) => [p.id, p.name]));

  const featureAdoption: FeatureAdoptionRow[] = scopedFeatures.map(
    (feat, idx) => {
      const seed = deterministicHash(feat.id);
      const statusBonus =
        feat.status === "shipped"
          ? 34
          : feat.status === "in_review"
            ? 18
            : feat.status === "in_progress"
              ? 9
              : 0;
      const adoptionPercent = Math.min(
        94,
        18 + (seed % 38) + statusBonus - idx * 2
      );
      return {
        featureId: feat.id,
        featureName: feat.title,
        projectId: feat.projectId,
        projectName: projectNameMap.get(feat.projectId) ?? "Unassigned Project",
        adoptionPercent: Math.max(6, adoptionPercent),
        weeklyActiveTeams: Math.max(
          4,
          Math.round((adoptionPercent / 100) * 140 * projectScopeFactor)
        ),
      };
    }
  );

  const retentionCohorts: RetentionCohortRow[] = [
    { cohort: "Oct Wk 1", week1: 82, week2: 69, week4: 58, week8: 49 },
    { cohort: "Oct Wk 3", week1: 84, week2: 72, week4: 61, week8: 53 },
    { cohort: "Nov Wk 1", week1: 86, week2: 75, week4: 65, week8: 56 },
    { cohort: "Nov Wk 3", week1: 88, week2: 78, week4: 68, week8: 59 },
  ];

  const funnelBase = Math.max(240, baseActive);
  const conversionFunnel: ConversionFunnelStep[] = [
    { step: "Workspace Signups", users: funnelBase, ratePercent: 100 },
    {
      step: "Created First Project",
      users: Math.round(funnelBase * 0.72),
      ratePercent: 72,
    },
    {
      step: "Prioritized Features",
      users: Math.round(funnelBase * 0.48),
      ratePercent: 48,
    },
    {
      step: "Active Weekly Team",
      users: Math.round(funnelBase * 0.29),
      ratePercent: 29,
    },
  ];

  return {
    id: `analytics-${workspaceId}-${projectId}-${range}`,
    workspaceId,
    isDemoData: true,
    sourceLabel: "DEMO DATA (Simulated Sample Dataset)",
    range,
    projectId,
    summary: {
      activeUsers: baseActive,
      activeUsersDelta:
        range === "7d" ? "+6.4% vs prior 7d" : "+14.2% vs prior period",
      engagementRate: 68.4,
      avgSessionMinutes: 14.6,
      retentionWeek4: 65,
      conversionRate: trends[trends.length - 1]?.conversionRate ?? 18.4,
      growthPercent: range === "90d" ? 28.5 : range === "30d" ? 14.2 : 6.4,
    },
    trends,
    retentionCohorts,
    featureAdoption,
    conversionFunnel,
  };
}

/**
 * MongoDB-backed workspace analytics service.
 * Reads existing datasets from GET /api/analytics and materializes deterministic
 * baseline datasets via POST /api/analytics when a slice is accessed for the first time.
 */
export const analyticsService = {
  async getWorkspaceAnalytics(params: {
    workspaceId: string;
    range: AnalyticsTimeRange;
    projectId: string | "all";
    projects: Project[];
    features: Feature[];
  }): Promise<AnalyticsDataset> {
    const wsId = assertValidId(params.workspaceId, "Workspace ID");
    const existing = await apiGet<{ items: AnalyticsDataset[] }>("/analytics", {
      workspaceId: wsId,
      params: {
        range: params.range,
        projectId: params.projectId,
      },
    });

    if (existing.items && existing.items.length > 0) {
      return existing.items[0];
    }

    const generated = buildDeterministicAnalytics({
      ...params,
      workspaceId: wsId,
    });

    const saved = await apiPost<{ item: AnalyticsDataset }>(
      "/analytics",
      generated,
      {
        workspaceId: wsId,
        dedupeKey: `analytics-upsert:${wsId}:${params.projectId}:${params.range}`,
      }
    );

    return saved.item;
  },
};
