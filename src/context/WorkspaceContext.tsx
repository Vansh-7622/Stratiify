import * as React from "react";
import { WORKSPACES, type WorkspaceOption } from "@/config/navigation";
import { workspaceService } from "@/services/workspaceService";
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
} from "@/types/workspace";

interface WorkspaceContextValue {
  activeWorkspace: WorkspaceOption;
  setActiveWorkspace: (workspace: WorkspaceOption) => void;
  projects: Project[];
  tasks: Task[];
  milestones: Milestone[];
  features: Feature[];
  roadmapItems: RoadmapItem[];
  releases: Release[];
  competitors: Competitor[];
  activities: ActivityItem[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createProject: (input: Omit<CreateProjectInput, "workspaceId">) => Promise<Project>;
  updateProject: (projectId: string, updates: UpdateProjectInput) => Promise<Project>;
  deleteProject: (projectId: string) => Promise<void>;
  createTask: (input: Omit<CreateTaskInput, "workspaceId">) => Promise<Task>;
  updateTask: (taskId: string, updates: UpdateTaskInput) => Promise<Task>;
  deleteTask: (taskId: string) => Promise<void>;
  createMilestone: (input: Omit<CreateMilestoneInput, "workspaceId">) => Promise<Milestone>;
  toggleMilestoneStatus: (milestoneId: string) => Promise<Milestone>;
  createFeature: (input: Omit<CreateFeatureInput, "workspaceId">) => Promise<Feature>;
  updateFeature: (featureId: string, updates: UpdateFeatureInput) => Promise<Feature>;
  deleteFeature: (featureId: string) => Promise<void>;
  createRoadmapItem: (
    input: Omit<CreateRoadmapItemInput, "workspaceId">
  ) => Promise<RoadmapItem>;
  updateRoadmapItem: (
    itemId: string,
    updates: UpdateRoadmapItemInput
  ) => Promise<RoadmapItem>;
  moveRoadmapItem: (params: {
    itemId: string;
    targetHorizon: RoadmapHorizon;
    targetOrder?: number;
  }) => Promise<void>;
  deleteRoadmapItem: (itemId: string) => Promise<void>;
  createRelease: (input: Omit<CreateReleaseInput, "workspaceId">) => Promise<Release>;
  updateRelease: (releaseId: string, updates: UpdateReleaseInput) => Promise<Release>;
  deleteRelease: (releaseId: string) => Promise<void>;
  createCompetitor: (
    input: Omit<CreateCompetitorInput, "workspaceId">
  ) => Promise<Competitor>;
  updateCompetitor: (
    competitorId: string,
    updates: UpdateCompetitorInput
  ) => Promise<Competitor>;
  deleteCompetitor: (competitorId: string) => Promise<void>;
  resetDemoData: () => Promise<void>;
}

const WorkspaceContext = React.createContext<WorkspaceContextValue | undefined>(
  undefined
);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [activeWorkspace, setActiveWorkspace] =
    React.useState<WorkspaceOption>(WORKSPACES[0]);
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [milestones, setMilestones] = React.useState<Milestone[]>([]);
  const [features, setFeatures] = React.useState<Feature[]>([]);
  const [roadmapItems, setRoadmapItems] = React.useState<RoadmapItem[]>([]);
  const [releases, setReleases] = React.useState<Release[]>([]);
  const [competitors, setCompetitors] = React.useState<Competitor[]>([]);
  const [activities, setActivities] = React.useState<ActivityItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadSnapshot = React.useCallback(
    async (workspaceId: string, showSpinner = true) => {
      if (showSpinner) setIsLoading(true);
      setError(null);
      try {
        const snapshot = await workspaceService.getSnapshot(workspaceId);
        setProjects(snapshot.projects);
        setTasks(snapshot.tasks);
        setMilestones(snapshot.milestones);
        setFeatures(snapshot.features);
        setRoadmapItems(snapshot.roadmapItems);
        setReleases(snapshot.releases);
        setCompetitors(snapshot.competitors);
        setActivities(snapshot.activities);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load workspace data."
        );
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  React.useEffect(() => {
    void loadSnapshot(activeWorkspace.id, true);
  }, [activeWorkspace.id, loadSnapshot]);

  const refresh = React.useCallback(async () => {
    await loadSnapshot(activeWorkspace.id, false);
  }, [activeWorkspace.id, loadSnapshot]);

  const createProject = React.useCallback(
    async (input: Omit<CreateProjectInput, "workspaceId">) => {
      const created = await workspaceService.createProject({
        ...input,
        workspaceId: activeWorkspace.id,
      });
      await loadSnapshot(activeWorkspace.id, false);
      return created;
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const updateProject = React.useCallback(
    async (projectId: string, updates: UpdateProjectInput) => {
      const updated = await workspaceService.updateProject(
        projectId,
        updates,
        activeWorkspace.id
      );
      await loadSnapshot(activeWorkspace.id, false);
      return updated;
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const deleteProject = React.useCallback(
    async (projectId: string) => {
      await workspaceService.deleteProject(projectId, activeWorkspace.id);
      await loadSnapshot(activeWorkspace.id, false);
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const createTask = React.useCallback(
    async (input: Omit<CreateTaskInput, "workspaceId">) => {
      const created = await workspaceService.createTask({
        ...input,
        workspaceId: activeWorkspace.id,
      });
      await loadSnapshot(activeWorkspace.id, false);
      return created;
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const updateTask = React.useCallback(
    async (taskId: string, updates: UpdateTaskInput) => {
      const updated = await workspaceService.updateTask(
        taskId,
        updates,
        activeWorkspace.id
      );
      await loadSnapshot(activeWorkspace.id, false);
      return updated;
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const deleteTask = React.useCallback(
    async (taskId: string) => {
      await workspaceService.deleteTask(taskId, activeWorkspace.id);
      await loadSnapshot(activeWorkspace.id, false);
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const createMilestone = React.useCallback(
    async (input: Omit<CreateMilestoneInput, "workspaceId">) => {
      const created = await workspaceService.createMilestone({
        ...input,
        workspaceId: activeWorkspace.id,
      });
      await loadSnapshot(activeWorkspace.id, false);
      return created;
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const toggleMilestoneStatus = React.useCallback(
    async (milestoneId: string) => {
      const currentStatus = milestones.find((m) => m.id === milestoneId)?.status;
      const updated = await workspaceService.toggleMilestoneStatus(
        milestoneId,
        activeWorkspace.id,
        currentStatus
      );
      await loadSnapshot(activeWorkspace.id, false);
      return updated;
    },
    [activeWorkspace.id, loadSnapshot, milestones]
  );

  const createFeature = React.useCallback(
    async (input: Omit<CreateFeatureInput, "workspaceId">) => {
      const created = await workspaceService.createFeature({
        ...input,
        workspaceId: activeWorkspace.id,
      });
      await loadSnapshot(activeWorkspace.id, false);
      return created;
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const updateFeature = React.useCallback(
    async (featureId: string, updates: UpdateFeatureInput) => {
      const updated = await workspaceService.updateFeature(
        featureId,
        updates,
        activeWorkspace.id
      );
      await loadSnapshot(activeWorkspace.id, false);
      return updated;
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const deleteFeature = React.useCallback(
    async (featureId: string) => {
      await workspaceService.deleteFeature(featureId, activeWorkspace.id);
      await loadSnapshot(activeWorkspace.id, false);
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const createRoadmapItem = React.useCallback(
    async (input: Omit<CreateRoadmapItemInput, "workspaceId">) => {
      const created = await workspaceService.createRoadmapItem({
        ...input,
        workspaceId: activeWorkspace.id,
      });
      await loadSnapshot(activeWorkspace.id, false);
      return created;
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const updateRoadmapItem = React.useCallback(
    async (itemId: string, updates: UpdateRoadmapItemInput) => {
      const updated = await workspaceService.updateRoadmapItem(
        itemId,
        updates,
        activeWorkspace.id
      );
      await loadSnapshot(activeWorkspace.id, false);
      return updated;
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const moveRoadmapItem = React.useCallback(
    async (params: {
      itemId: string;
      targetHorizon: RoadmapHorizon;
      targetOrder?: number;
    }) => {
      await workspaceService.moveRoadmapItem({
        ...params,
        workspaceId: activeWorkspace.id,
      });
      await loadSnapshot(activeWorkspace.id, false);
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const deleteRoadmapItem = React.useCallback(
    async (itemId: string) => {
      await workspaceService.deleteRoadmapItem(itemId, activeWorkspace.id);
      await loadSnapshot(activeWorkspace.id, false);
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const createRelease = React.useCallback(
    async (input: Omit<CreateReleaseInput, "workspaceId">) => {
      const created = await workspaceService.createRelease({
        ...input,
        workspaceId: activeWorkspace.id,
      });
      await loadSnapshot(activeWorkspace.id, false);
      return created;
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const updateRelease = React.useCallback(
    async (releaseId: string, updates: UpdateReleaseInput) => {
      const updated = await workspaceService.updateRelease(
        releaseId,
        updates,
        activeWorkspace.id
      );
      await loadSnapshot(activeWorkspace.id, false);
      return updated;
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const deleteRelease = React.useCallback(
    async (releaseId: string) => {
      await workspaceService.deleteRelease(releaseId, activeWorkspace.id);
      await loadSnapshot(activeWorkspace.id, false);
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const createCompetitor = React.useCallback(
    async (input: Omit<CreateCompetitorInput, "workspaceId">) => {
      const created = await workspaceService.createCompetitor({
        ...input,
        workspaceId: activeWorkspace.id,
      });
      await loadSnapshot(activeWorkspace.id, false);
      return created;
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const updateCompetitor = React.useCallback(
    async (competitorId: string, updates: UpdateCompetitorInput) => {
      const updated = await workspaceService.updateCompetitor(
        competitorId,
        updates,
        activeWorkspace.id
      );
      await loadSnapshot(activeWorkspace.id, false);
      return updated;
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const deleteCompetitor = React.useCallback(
    async (competitorId: string) => {
      await workspaceService.deleteCompetitor(
        competitorId,
        activeWorkspace.id
      );
      await loadSnapshot(activeWorkspace.id, false);
    },
    [activeWorkspace.id, loadSnapshot]
  );

  const resetDemoData = React.useCallback(async () => {
    await workspaceService.resetDemoData();
    await loadSnapshot(activeWorkspace.id, true);
  }, [activeWorkspace.id, loadSnapshot]);

  const value = React.useMemo<WorkspaceContextValue>(
    () => ({
      activeWorkspace,
      setActiveWorkspace,
      projects,
      tasks,
      milestones,
      features,
      roadmapItems,
      releases,
      competitors,
      activities,
      isLoading,
      error,
      refresh,
      createProject,
      updateProject,
      deleteProject,
      createTask,
      updateTask,
      deleteTask,
      createMilestone,
      toggleMilestoneStatus,
      createFeature,
      updateFeature,
      deleteFeature,
      createRoadmapItem,
      updateRoadmapItem,
      moveRoadmapItem,
      deleteRoadmapItem,
      createRelease,
      updateRelease,
      deleteRelease,
      createCompetitor,
      updateCompetitor,
      deleteCompetitor,
      resetDemoData,
    }),
    [
      activeWorkspace,
      projects,
      tasks,
      milestones,
      features,
      roadmapItems,
      releases,
      competitors,
      activities,
      isLoading,
      error,
      refresh,
      createProject,
      updateProject,
      deleteProject,
      createTask,
      updateTask,
      deleteTask,
      createMilestone,
      toggleMilestoneStatus,
      createFeature,
      updateFeature,
      deleteFeature,
      createRoadmapItem,
      updateRoadmapItem,
      moveRoadmapItem,
      deleteRoadmapItem,
      createRelease,
      updateRelease,
      deleteRelease,
      createCompetitor,
      updateCompetitor,
      deleteCompetitor,
      resetDemoData,
    ]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = React.useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return context;
}
