import {
  INITIAL_ACTIVITIES,
  INITIAL_MILESTONES,
  INITIAL_PROJECTS,
  INITIAL_TASKS,
} from "@/data/mockWorkspaceData";
import {
  INITIAL_COMPETITORS,
  INITIAL_FEATURES,
  INITIAL_RELEASES,
  INITIAL_ROADMAP_ITEMS,
} from "@/data/mockPhase4Data";
import {
  buildDeterministicAnalytics,
  type AnalyticsDataset,
} from "@/services/analyticsService";
import { WORKSPACES } from "@/config/navigation";
import type {
  CopilotConversation,
  SavedPRDDocument,
  SavedResearchDocument,
  SavedStrategyDocument,
} from "@/types/ai";
import type { WorkspaceSnapshot } from "@/types/workspace";

export const LOCAL_STORAGE_KEYS = {
  workspaceV2: "stratiify-workspace-store-v2",
  workspaceLegacyV1: "stratiify-workspace-store-v1",
  conversations: "stratiify-ai-conversations-v1",
  prds: "stratiify-ai-prds-v1",
  strategies: "stratiify-ai-strategies-v1",
  researches: "stratiify-ai-researches-v1",
  researchSingularAlias: "stratiify-ai-research-v1",
  theme: "stratiify-theme",
} as const;

export interface WorkspaceBackupPayload {
  backupVersion: 2;
  exportedAt: string;
  captureContext: "live_browser" | "node_fallback";
  sourceStorageKey: string;
  presentStorageKeys: string[];
  schemaVersion: number;
  legacyStatus: {
    hasV2Store: boolean;
    hasLegacyV1Store: boolean;
    mode: "v2_current" | "v1_legacy_migrated" | "seed_defaults";
  };
  ownership: {
    verified: false;
    status: "unverified_placeholder";
    placeholderLabel: string;
    note: string;
  };
  themePreference: string | null;
  counts: {
    projects: number;
    tasks: number;
    milestones: number;
    features: number;
    roadmapItems: number;
    releases: number;
    competitors: number;
    activities: number;
    conversations: number;
    prds: number;
    strategies: number;
    researches: number;
    analyticsDatasets: number;
  };
  integrity: {
    duplicateIds: string[];
    missingRelationships: string[];
  };
  data: {
    workspace: WorkspaceSnapshot;
    legacyWorkspaceV1: Partial<WorkspaceSnapshot> | null;
    conversations: CopilotConversation[];
    prds: SavedPRDDocument[];
    strategies: SavedStrategyDocument[];
    researches: SavedResearchDocument[];
    analyticsDatasets: Array<AnalyticsDataset & { workspaceId: string; id: string }>;
  };
}

function safeParseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function findDuplicates(items: Array<{ id?: string }>, label: string): string[] {
  const seen = new Set<string>();
  const dupes: string[] = [];
  for (const item of items) {
    const id = typeof item.id === "string" ? item.id.trim() : "";
    if (!id) continue;
    if (seen.has(id)) dupes.push(`${label}:${id}`);
    else seen.add(id);
  }
  return dupes;
}

/**
 * Read-only backup utility for exporting live browser localStorage data.
 * Never mutates, overwrites, or deletes existing localStorage records.
 */
export async function exportLocalStorageBackup(): Promise<WorkspaceBackupPayload> {
  const hasWindow = typeof window !== "undefined";
  const presentStorageKeys: string[] = [];

  if (hasWindow) {
    for (const key of Object.values(LOCAL_STORAGE_KEYS)) {
      if (window.localStorage.getItem(key) !== null) {
        presentStorageKeys.push(key);
      }
    }
  }

  const rawV2 = hasWindow
    ? safeParseJson<WorkspaceSnapshot>(
        window.localStorage.getItem(LOCAL_STORAGE_KEYS.workspaceV2)
      )
    : null;

  const rawV1 = hasWindow
    ? safeParseJson<Partial<WorkspaceSnapshot>>(
        window.localStorage.getItem(LOCAL_STORAGE_KEYS.workspaceLegacyV1)
      )
    : null;

  const sourceStorageKey = rawV2
    ? LOCAL_STORAGE_KEYS.workspaceV2
    : rawV1
      ? LOCAL_STORAGE_KEYS.workspaceLegacyV1
      : "seed-defaults";

  const workspace: WorkspaceSnapshot = rawV2 ?? {
    schemaVersion: 2,
    projects: rawV1?.projects ?? structuredClone(INITIAL_PROJECTS),
    tasks: rawV1?.tasks ?? structuredClone(INITIAL_TASKS),
    milestones: rawV1?.milestones ?? structuredClone(INITIAL_MILESTONES),
    features: structuredClone(INITIAL_FEATURES),
    roadmapItems: structuredClone(INITIAL_ROADMAP_ITEMS),
    releases: structuredClone(INITIAL_RELEASES),
    competitors: structuredClone(INITIAL_COMPETITORS),
    activities: rawV1?.activities ?? structuredClone(INITIAL_ACTIVITIES),
  };

  const conversations =
    (hasWindow
      ? safeParseJson<CopilotConversation[]>(
          window.localStorage.getItem(LOCAL_STORAGE_KEYS.conversations)
        )
      : null) ?? [];

  const prds =
    (hasWindow
      ? safeParseJson<SavedPRDDocument[]>(
          window.localStorage.getItem(LOCAL_STORAGE_KEYS.prds)
        )
      : null) ?? [];

  const strategies =
    (hasWindow
      ? safeParseJson<SavedStrategyDocument[]>(
          window.localStorage.getItem(LOCAL_STORAGE_KEYS.strategies)
        )
      : null) ?? [];

  const researchesPrimary = hasWindow
    ? safeParseJson<SavedResearchDocument[]>(
        window.localStorage.getItem(LOCAL_STORAGE_KEYS.researches)
      )
    : null;
  const researchesAlias = hasWindow
    ? safeParseJson<SavedResearchDocument[]>(
        window.localStorage.getItem(LOCAL_STORAGE_KEYS.researchSingularAlias)
      )
    : null;

  const researches =
    researchesPrimary ?? researchesAlias ?? [];

  const themePreference = hasWindow
    ? window.localStorage.getItem(LOCAL_STORAGE_KEYS.theme)
    : null;

  const analyticsDatasets: Array<
    AnalyticsDataset & { workspaceId: string; id: string }
  > = [];

  for (const ws of WORKSPACES) {
    const wsFeatures = workspace.features.filter(
      (f) => f.workspaceId === ws.id
    );
    const wsProjects = workspace.projects.filter(
      (p) => p.workspaceId === ws.id
    );
    const ds = buildDeterministicAnalytics({
      workspaceId: ws.id,
      range: "30d",
      projectId: "all",
      projects: wsProjects,
      features: wsFeatures,
    });
    analyticsDatasets.push({
      ...ds,
      id: `analytics-${ws.id}-30d-all`,
      workspaceId: ws.id,
    });
  }

  // Integrity audit
  const duplicateIds = [
    ...findDuplicates(workspace.projects, "projects"),
    ...findDuplicates(workspace.tasks, "tasks"),
    ...findDuplicates(workspace.milestones, "milestones"),
    ...findDuplicates(workspace.features, "features"),
    ...findDuplicates(workspace.roadmapItems, "roadmapItems"),
    ...findDuplicates(workspace.releases, "releases"),
    ...findDuplicates(workspace.competitors, "competitors"),
    ...findDuplicates(conversations, "conversations"),
    ...findDuplicates([...prds, ...strategies], "documents"),
    ...findDuplicates(researches, "researches"),
  ];

  const projectIds = new Set(workspace.projects.map((p) => p.id));
  const featureIds = new Set(workspace.features.map((f) => f.id));
  const releaseIds = new Set(workspace.releases.map((r) => r.id));
  const missingRelationships: string[] = [];

  for (const t of workspace.tasks) {
    if (!projectIds.has(t.projectId)) {
      missingRelationships.push(`task:${t.id} -> missing project:${t.projectId}`);
    }
  }
  for (const f of workspace.features) {
    if (!projectIds.has(f.projectId)) {
      missingRelationships.push(`feature:${f.id} -> missing project:${f.projectId}`);
    }
    if (f.releaseId && !releaseIds.has(f.releaseId)) {
      missingRelationships.push(`feature:${f.id} -> missing release:${f.releaseId}`);
    }
  }
  for (const rm of workspace.roadmapItems) {
    if (!projectIds.has(rm.projectId)) {
      missingRelationships.push(`roadmapItem:${rm.id} -> missing project:${rm.projectId}`);
    }
    if (rm.featureId && !featureIds.has(rm.featureId)) {
      missingRelationships.push(`roadmapItem:${rm.id} -> missing feature:${rm.featureId}`);
    }
  }
  for (const conv of conversations) {
    if (conv.projectId && !projectIds.has(conv.projectId)) {
      missingRelationships.push(`conversation:${conv.id} -> missing project:${conv.projectId}`);
    }
  }

  return {
    backupVersion: 2,
    exportedAt: new Date().toISOString(),
    captureContext: hasWindow ? "live_browser" : "node_fallback",
    sourceStorageKey,
    presentStorageKeys,
    schemaVersion: workspace.schemaVersion ?? 2,
    legacyStatus: {
      hasV2Store: Boolean(rawV2),
      hasLegacyV1Store: Boolean(rawV1),
      mode: rawV2
        ? "v2_current"
        : rawV1
          ? "v1_legacy_migrated"
          : "seed_defaults",
    },
    ownership: {
      verified: false,
      status: "unverified_placeholder",
      placeholderLabel: "Kavya Patel / user-kavya-patel",
      note: "Ownership is unverified until authentication is implemented. Placeholder labels must not be assigned as real user ownership.",
    },
    themePreference,
    counts: {
      projects: workspace.projects.length,
      tasks: workspace.tasks.length,
      milestones: workspace.milestones.length,
      features: workspace.features.length,
      roadmapItems: workspace.roadmapItems.length,
      releases: workspace.releases.length,
      competitors: workspace.competitors.length,
      activities: workspace.activities.length,
      conversations: conversations.length,
      prds: prds.length,
      strategies: strategies.length,
      researches: researches.length,
      analyticsDatasets: analyticsDatasets.length,
    },
    integrity: {
      duplicateIds,
      missingRelationships,
    },
    data: {
      workspace,
      legacyWorkspaceV1: rawV1,
      conversations,
      prds,
      strategies,
      researches,
      analyticsDatasets,
    },
  };
}
