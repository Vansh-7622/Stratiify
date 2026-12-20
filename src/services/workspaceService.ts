export {
  exportLocalStorageBackup,
  type WorkspaceBackupPayload,
} from "@/services/backupService";

import {
  ApiClientError,
  apiDelete,
  apiPatch,
  apiPost,
  apiPut,
  assertMinText,
  assertValidId,
  fetchAllPaginated,
} from "@/lib/apiClient";
import type {
  ActivityItem,
  Competitor,
  CreateCompetitorInput,
  CreateFeatureInput,
  CreateMilestoneInput,
  CreateProjectInput,
  CreateReleaseInput,
  CreateRoadmapItemInput,
  CreateTaskInput,
  Feature,
  Milestone,
  Project,
  Release,
  RoadmapHorizon,
  RoadmapItem,
  Task,
  UpdateCompetitorInput,
  UpdateFeatureInput,
  UpdateProjectInput,
  UpdateReleaseInput,
  UpdateRoadmapItemInput,
  UpdateTaskInput,
  WorkspaceSnapshot,
} from "@/types/workspace";

const CURRENT_SCHEMA_VERSION = 2;

const entityWorkspaceMap = new Map<string, string>();
const milestoneStatusMap = new Map<string, Milestone["status"]>();

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const item of items) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }
  return unique;
}

function rememberWorkspace<T extends { id: string; workspaceId: string }>(
  items: T[]
): void {
  for (const item of items) {
    if (item?.id && item?.workspaceId) {
      entityWorkspaceMap.set(item.id, item.workspaceId);
    }
  }
}

function resolveWorkspaceId(
  entityId: string,
  explicitWorkspaceId?: string
): string | undefined {
  return explicitWorkspaceId?.trim() || entityWorkspaceMap.get(entityId);
}

/**
 * Centralized workspace data-access service connected to the Express + MongoDB API.
 * LocalStorage keys (stratiify-workspace-store-v2 / v1) remain untouched as read-only backup.
 */
export const workspaceService = {
  async getSnapshot(workspaceId: string): Promise<WorkspaceSnapshot> {
    const wsId = assertValidId(workspaceId, "Workspace ID");

    const [
      rawProjects,
      rawTasks,
      rawMilestones,
      rawFeatures,
      rawRoadmapItems,
      rawReleases,
      rawCompetitors,
      rawActivities,
    ] = await Promise.all([
      fetchAllPaginated<Project>("/projects", { workspaceId: wsId }),
      fetchAllPaginated<Task>("/tasks", { workspaceId: wsId }),
      fetchAllPaginated<Milestone>("/milestones", { workspaceId: wsId }),
      fetchAllPaginated<Feature>("/features", { workspaceId: wsId }),
      fetchAllPaginated<RoadmapItem>("/roadmap-items", { workspaceId: wsId }),
      fetchAllPaginated<Release>("/releases", { workspaceId: wsId }),
      fetchAllPaginated<Competitor>("/competitors", { workspaceId: wsId }),
      fetchAllPaginated<ActivityItem>("/activities", { workspaceId: wsId }),
    ]);

    const projects = dedupeById(rawProjects);
    const tasks = dedupeById(rawTasks);
    const milestones = dedupeById(rawMilestones);
    const features = dedupeById(rawFeatures);
    const roadmapItems = dedupeById(rawRoadmapItems).sort(
      (a, b) => a.order - b.order
    );
    const releases = dedupeById(rawReleases).sort(
      (a, b) =>
        new Date(a.plannedDate).getTime() - new Date(b.plannedDate).getTime()
    );
    const competitors = dedupeById(rawCompetitors);
    const activities = dedupeById(rawActivities).sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    rememberWorkspace(projects);
    rememberWorkspace(tasks);
    rememberWorkspace(milestones);
    rememberWorkspace(features);
    rememberWorkspace(roadmapItems);
    rememberWorkspace(releases);
    rememberWorkspace(competitors);

    milestoneStatusMap.clear();
    milestones.forEach((m) => milestoneStatusMap.set(m.id, m.status));

    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      projects,
      tasks,
      milestones,
      features,
      roadmapItems,
      releases,
      competitors,
      activities,
    };
  },

  async createProject(input: CreateProjectInput): Promise<Project> {
    const wsId = assertValidId(input.workspaceId, "Workspace ID");
    const name = assertMinText(input.name, "Project name", 3);
    const description = assertMinText(input.description, "Description", 5);
    const targetDate = assertMinText(input.targetDate, "Target date", 4);

    const payload: CreateProjectInput = {
      workspaceId: wsId,
      name,
      description,
      overview:
        input.overview?.trim() ||
        `${description} Initialized in the workspace for cross-functional alignment.`,
      documentation:
        input.documentation?.trim() ||
        `## Overview\n${description}\n\n## Objectives\n- Define measurable product outcomes\n- Align engineering milestones and launch readiness`,
      status: input.status,
      priority: input.priority,
      targetDate,
      ownerName: input.ownerName?.trim() || "Unassigned",
    };

    const res = await apiPost<{ item: Project }>("/projects", payload, {
      workspaceId: wsId,
      dedupeKey: `create-project:${wsId}:${name.toLowerCase()}`,
    });
    rememberWorkspace([res.item]);
    return res.item;
  },

  async updateProject(
    projectId: string,
    updates: UpdateProjectInput,
    workspaceId?: string
  ): Promise<Project> {
    const id = assertValidId(projectId, "Project ID");
    if (updates.name !== undefined) {
      assertMinText(updates.name, "Project name", 3);
    }
    if (updates.description !== undefined) {
      assertMinText(updates.description, "Description", 5);
    }
    const res = await apiPatch<{ item: Project }>(`/projects/${id}`, updates, {
      workspaceId: resolveWorkspaceId(id, workspaceId),
    });
    rememberWorkspace([res.item]);
    return res.item;
  },

  async deleteProject(projectId: string, workspaceId?: string): Promise<void> {
    const id = assertValidId(projectId, "Project ID");
    await apiDelete(`/projects/${id}`, {
      workspaceId: resolveWorkspaceId(id, workspaceId),
    });
  },

  async createTask(input: CreateTaskInput): Promise<Task> {
    const wsId = assertValidId(input.workspaceId, "Workspace ID");
    const projectId = assertValidId(input.projectId, "Project ID");
    const title = assertMinText(input.title, "Task title", 3);
    const dueDate = assertMinText(input.dueDate, "Due date", 4);

    const res = await apiPost<{ item: Task }>(
      "/tasks",
      {
        workspaceId: wsId,
        projectId,
        title,
        description: input.description?.trim() || "",
        status: input.status,
        priority: input.priority,
        dueDate,
        assignee: input.assignee?.trim() || "Unassigned",
      },
      {
        workspaceId: wsId,
        dedupeKey: `create-task:${wsId}:${projectId}:${title.toLowerCase()}`,
      }
    );
    rememberWorkspace([res.item]);
    return res.item;
  },

  async updateTask(
    taskId: string,
    updates: UpdateTaskInput,
    workspaceId?: string
  ): Promise<Task> {
    const id = assertValidId(taskId, "Task ID");
    if (updates.title !== undefined) {
      assertMinText(updates.title, "Task title", 3);
    }
    const res = await apiPatch<{ item: Task }>(`/tasks/${id}`, updates, {
      workspaceId: resolveWorkspaceId(id, workspaceId),
    });
    rememberWorkspace([res.item]);
    return res.item;
  },

  async deleteTask(taskId: string, workspaceId?: string): Promise<void> {
    const id = assertValidId(taskId, "Task ID");
    await apiDelete(`/tasks/${id}`, {
      workspaceId: resolveWorkspaceId(id, workspaceId),
    });
  },

  async createMilestone(input: CreateMilestoneInput): Promise<Milestone> {
    const wsId = assertValidId(input.workspaceId, "Workspace ID");
    const projectId = assertValidId(input.projectId, "Project ID");
    const title = assertMinText(input.title, "Milestone title", 3);
    const targetDate = assertMinText(input.targetDate, "Target date", 4);

    const res = await apiPost<{ item: Milestone }>(
      "/milestones",
      {
        workspaceId: wsId,
        projectId,
        title,
        targetDate,
        status: "upcoming",
        owner: input.owner?.trim() || "Unassigned",
      },
      {
        workspaceId: wsId,
        dedupeKey: `create-milestone:${wsId}:${projectId}:${title.toLowerCase()}`,
      }
    );
    rememberWorkspace([res.item]);
    milestoneStatusMap.set(res.item.id, res.item.status);
    return res.item;
  },

  async toggleMilestoneStatus(
    milestoneId: string,
    workspaceId?: string,
    currentStatus?: Milestone["status"]
  ): Promise<Milestone> {
    const id = assertValidId(milestoneId, "Milestone ID");
    const knownStatus = currentStatus ?? milestoneStatusMap.get(id);
    const nextStatus: Milestone["status"] =
      knownStatus === "completed" ? "in_progress" : "completed";

    const res = await apiPatch<{ item: Milestone }>(
      `/milestones/${id}`,
      { status: nextStatus },
      { workspaceId: resolveWorkspaceId(id, workspaceId) }
    );
    rememberWorkspace([res.item]);
    milestoneStatusMap.set(res.item.id, res.item.status);
    return res.item;
  },

  async createFeature(input: CreateFeatureInput): Promise<Feature> {
    const wsId = assertValidId(input.workspaceId, "Workspace ID");
    const projectId = assertValidId(input.projectId, "Project ID");
    const title = assertMinText(input.title, "Feature title", 3);

    const res = await apiPost<{ item: Feature }>(
      "/features",
      {
        ...input,
        workspaceId: wsId,
        projectId,
        title,
        description: input.description.trim(),
      },
      {
        workspaceId: wsId,
        dedupeKey: `create-feature:${wsId}:${projectId}:${title.toLowerCase()}`,
      }
    );
    rememberWorkspace([res.item]);
    return res.item;
  },

  async updateFeature(
    featureId: string,
    updates: UpdateFeatureInput,
    workspaceId?: string
  ): Promise<Feature> {
    const id = assertValidId(featureId, "Feature ID");
    if (updates.title !== undefined) {
      assertMinText(updates.title, "Feature title", 3);
    }
    const res = await apiPatch<{ item: Feature }>(`/features/${id}`, updates, {
      workspaceId: resolveWorkspaceId(id, workspaceId),
    });
    rememberWorkspace([res.item]);
    return res.item;
  },

  async deleteFeature(featureId: string, workspaceId?: string): Promise<void> {
    const id = assertValidId(featureId, "Feature ID");
    await apiDelete(`/features/${id}`, {
      workspaceId: resolveWorkspaceId(id, workspaceId),
    });
  },

  async createRoadmapItem(input: CreateRoadmapItemInput): Promise<RoadmapItem> {
    const wsId = assertValidId(input.workspaceId, "Workspace ID");
    const projectId = assertValidId(input.projectId, "Project ID");
    const title = assertMinText(input.title, "Roadmap item title", 3);
    const targetDate = assertMinText(input.targetDate, "Target date", 4);

    const res = await apiPost<{ item: RoadmapItem }>(
      "/roadmap-items",
      {
        ...input,
        workspaceId: wsId,
        projectId,
        title,
        description: input.description.trim(),
        targetDate,
      },
      {
        workspaceId: wsId,
        dedupeKey: `create-roadmap:${wsId}:${projectId}:${title.toLowerCase()}`,
      }
    );
    rememberWorkspace([res.item]);
    return res.item;
  },

  async updateRoadmapItem(
    itemId: string,
    updates: UpdateRoadmapItemInput,
    workspaceId?: string
  ): Promise<RoadmapItem> {
    const id = assertValidId(itemId, "Roadmap item ID");
    if (updates.title !== undefined) {
      assertMinText(updates.title, "Roadmap item title", 3);
    }
    const res = await apiPatch<{ item: RoadmapItem }>(
      `/roadmap-items/${id}`,
      updates,
      { workspaceId: resolveWorkspaceId(id, workspaceId) }
    );
    rememberWorkspace([res.item]);
    return res.item;
  },

  async moveRoadmapItem(params: {
    itemId: string;
    targetHorizon: RoadmapHorizon;
    targetOrder?: number;
    workspaceId?: string;
  }): Promise<void> {
    const id = assertValidId(params.itemId, "Roadmap item ID");
    await apiPut<{ items: RoadmapItem[] }>(
      "/roadmap-items/reorder",
      {
        itemId: id,
        targetHorizon: params.targetHorizon,
        targetOrder: params.targetOrder,
      },
      { workspaceId: resolveWorkspaceId(id, params.workspaceId) }
    );
  },

  async deleteRoadmapItem(itemId: string, workspaceId?: string): Promise<void> {
    const id = assertValidId(itemId, "Roadmap item ID");
    await apiDelete(`/roadmap-items/${id}`, {
      workspaceId: resolveWorkspaceId(id, workspaceId),
    });
  },

  async createRelease(input: CreateReleaseInput): Promise<Release> {
    const wsId = assertValidId(input.workspaceId, "Workspace ID");
    const version = assertMinText(input.version, "Release version", 2);
    const name = assertMinText(input.name, "Release name", 3);
    const plannedDate = assertMinText(input.plannedDate, "Planned date", 4);

    const res = await apiPost<{ item: Release }>(
      "/releases",
      {
        ...input,
        workspaceId: wsId,
        version,
        name,
        description: input.description.trim(),
        plannedDate,
      },
      {
        workspaceId: wsId,
        dedupeKey: `create-release:${wsId}:${version.toLowerCase()}:${name.toLowerCase()}`,
      }
    );
    rememberWorkspace([res.item]);
    return res.item;
  },

  async updateRelease(
    releaseId: string,
    updates: UpdateReleaseInput,
    workspaceId?: string
  ): Promise<Release> {
    const id = assertValidId(releaseId, "Release ID");
    if (updates.version !== undefined) {
      assertMinText(updates.version, "Release version", 2);
    }
    if (updates.name !== undefined) {
      assertMinText(updates.name, "Release name", 3);
    }
    const res = await apiPatch<{ item: Release }>(`/releases/${id}`, updates, {
      workspaceId: resolveWorkspaceId(id, workspaceId),
    });
    rememberWorkspace([res.item]);
    return res.item;
  },

  async deleteRelease(releaseId: string, workspaceId?: string): Promise<void> {
    const id = assertValidId(releaseId, "Release ID");
    await apiDelete(`/releases/${id}`, {
      workspaceId: resolveWorkspaceId(id, workspaceId),
    });
  },

  async createCompetitor(input: CreateCompetitorInput): Promise<Competitor> {
    const wsId = assertValidId(input.workspaceId, "Workspace ID");
    const companyName = assertMinText(input.companyName, "Company name", 2);
    const productDescription = assertMinText(
      input.productDescription,
      "Product description",
      5
    );

    const res = await apiPost<{ item: Competitor }>(
      "/competitors",
      {
        ...input,
        workspaceId: wsId,
        companyName,
        productDescription,
      },
      {
        workspaceId: wsId,
        dedupeKey: `create-competitor:${wsId}:${companyName.toLowerCase()}`,
      }
    );
    rememberWorkspace([res.item]);
    return res.item;
  },

  async updateCompetitor(
    competitorId: string,
    updates: UpdateCompetitorInput,
    workspaceId?: string
  ): Promise<Competitor> {
    const id = assertValidId(competitorId, "Competitor ID");
    if (updates.companyName !== undefined) {
      assertMinText(updates.companyName, "Company name", 2);
    }
    const res = await apiPatch<{ item: Competitor }>(
      `/competitors/${id}`,
      updates,
      { workspaceId: resolveWorkspaceId(id, workspaceId) }
    );
    rememberWorkspace([res.item]);
    return res.item;
  },

  async deleteCompetitor(
    competitorId: string,
    workspaceId?: string
  ): Promise<void> {
    const id = assertValidId(competitorId, "Competitor ID");
    await apiDelete(`/competitors/${id}`, {
      workspaceId: resolveWorkspaceId(id, workspaceId),
    });
  },

  async resetDemoData(): Promise<void> {
    throw new ApiClientError(
      "Sample data reset is disabled while connected to MongoDB so imported and saved database records are never overwritten.",
      {
        status: 409,
        code: "MONGODB_PRESERVATION_GUARD",
      }
    );
  },
};
