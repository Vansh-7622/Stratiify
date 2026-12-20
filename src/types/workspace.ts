export type ProjectStatus =
  | "planning"
  | "in_progress"
  | "in_review"
  | "completed"
  | "on_hold";

export type PriorityLevel = "low" | "medium" | "high" | "critical";

export type TaskStatus = "todo" | "in_progress" | "done";

export type MilestoneStatus = "upcoming" | "in_progress" | "completed";

export type FeatureStatus =
  | "proposed"
  | "planned"
  | "in_progress"
  | "in_review"
  | "shipped";

export type RoadmapHorizon = "now" | "next" | "later";

export type RoadmapStatus =
  | "planned"
  | "in_progress"
  | "at_risk"
  | "completed";

export type ReleaseStatus = "planned" | "in_progress" | "ready" | "released";

export type CompetitorSourceType =
  | "manual_entry"
  | "sample_template"
  | "verified_research";

export type CapabilitySupport = "full" | "partial" | "none" | "unknown";

export type ActivityType =
  | "project_created"
  | "project_updated"
  | "task_created"
  | "task_completed"
  | "milestone_completed"
  | "feature_updated"
  | "roadmap_updated"
  | "release_updated"
  | "competitor_updated";

export interface ProjectOwner {
  name: string;
  initials: string;
  role: string;
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  overview: string;
  documentation: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  progress: number;
  owner: ProjectOwner;
  targetDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  workspaceId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: PriorityLevel;
  dueDate: string;
  assignee: string;
  createdAt: string;
  updatedAt: string;
}

export interface Milestone {
  id: string;
  projectId: string;
  workspaceId: string;
  title: string;
  targetDate: string;
  status: MilestoneStatus;
  owner: string;
}

export interface RiceInputs {
  reach: number;
  impact: number;
  confidence: number;
  effort: number;
}

export interface IceInputs {
  impact: number;
  confidence: number;
  ease: number;
}

export interface Feature {
  id: string;
  workspaceId: string;
  projectId: string;
  title: string;
  description: string;
  status: FeatureStatus;
  priority: PriorityLevel;
  releaseId: string | null;
  rice: RiceInputs;
  ice: IceInputs;
  createdAt: string;
  updatedAt: string;
}

export interface RoadmapItem {
  id: string;
  workspaceId: string;
  projectId: string;
  featureId: string | null;
  title: string;
  description: string;
  horizon: RoadmapHorizon;
  status: RoadmapStatus;
  priority: PriorityLevel;
  startDate: string;
  targetDate: string;
  dependsOnIds: string[];
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Release {
  id: string;
  workspaceId: string;
  version: string;
  name: string;
  description: string;
  status: ReleaseStatus;
  plannedDate: string;
  projectIds: string[];
  milestoneIds: string[];
  releaseNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompetitorSWOT {
  strengths: string;
  weaknesses: string;
  opportunities: string;
  threats: string;
}

export interface Competitor {
  id: string;
  workspaceId: string;
  projectIds: string[];
  companyName: string;
  website: string;
  productDescription: string;
  pricingNotes: string;
  targetAudience: string;
  strengths: string;
  weaknesses: string;
  featureMatrix: Record<string, CapabilitySupport>;
  swot: CompetitorSWOT;
  sourceType: CompetitorSourceType;
  researchNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityItem {
  id: string;
  workspaceId: string;
  projectId?: string;
  projectName?: string;
  type: ActivityType;
  title: string;
  detail: string;
  actor: string;
  timestamp: string;
}

export interface CreateProjectInput {
  workspaceId: string;
  name: string;
  description: string;
  overview?: string;
  documentation?: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  targetDate: string;
  ownerName?: string;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  overview?: string;
  documentation?: string;
  status?: ProjectStatus;
  priority?: PriorityLevel;
  progress?: number;
  targetDate?: string;
}

export interface CreateTaskInput {
  projectId: string;
  workspaceId: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: PriorityLevel;
  dueDate: string;
  assignee?: string;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: PriorityLevel;
  dueDate?: string;
  assignee?: string;
}

export interface CreateMilestoneInput {
  projectId: string;
  workspaceId: string;
  title: string;
  targetDate: string;
  owner?: string;
}

export interface CreateFeatureInput {
  workspaceId: string;
  projectId: string;
  title: string;
  description: string;
  status: FeatureStatus;
  priority: PriorityLevel;
  releaseId?: string | null;
  rice: RiceInputs;
  ice: IceInputs;
}

export interface UpdateFeatureInput {
  projectId?: string;
  title?: string;
  description?: string;
  status?: FeatureStatus;
  priority?: PriorityLevel;
  releaseId?: string | null;
  rice?: RiceInputs;
  ice?: IceInputs;
}

export interface CreateRoadmapItemInput {
  workspaceId: string;
  projectId: string;
  featureId?: string | null;
  title: string;
  description: string;
  horizon: RoadmapHorizon;
  status: RoadmapStatus;
  priority: PriorityLevel;
  startDate: string;
  targetDate: string;
  dependsOnIds?: string[];
}

export interface UpdateRoadmapItemInput {
  projectId?: string;
  featureId?: string | null;
  title?: string;
  description?: string;
  horizon?: RoadmapHorizon;
  status?: RoadmapStatus;
  priority?: PriorityLevel;
  startDate?: string;
  targetDate?: string;
  dependsOnIds?: string[];
  order?: number;
}

export interface CreateReleaseInput {
  workspaceId: string;
  version: string;
  name: string;
  description: string;
  status: ReleaseStatus;
  plannedDate: string;
  projectIds: string[];
  milestoneIds?: string[];
  featureIds?: string[];
  releaseNotes?: string;
}

export interface UpdateReleaseInput {
  version?: string;
  name?: string;
  description?: string;
  status?: ReleaseStatus;
  plannedDate?: string;
  projectIds?: string[];
  milestoneIds?: string[];
  featureIds?: string[];
  releaseNotes?: string;
}

export interface CreateCompetitorInput {
  workspaceId: string;
  projectIds: string[];
  companyName: string;
  website: string;
  productDescription: string;
  pricingNotes: string;
  targetAudience: string;
  strengths: string;
  weaknesses: string;
  featureMatrix?: Record<string, CapabilitySupport>;
  swot: CompetitorSWOT;
  sourceType: CompetitorSourceType;
  researchNotes?: string;
}

export interface UpdateCompetitorInput {
  projectIds?: string[];
  companyName?: string;
  website?: string;
  productDescription?: string;
  pricingNotes?: string;
  targetAudience?: string;
  strengths?: string;
  weaknesses?: string;
  featureMatrix?: Record<string, CapabilitySupport>;
  swot?: CompetitorSWOT;
  sourceType?: CompetitorSourceType;
  researchNotes?: string;
}

export interface WorkspaceSnapshot {
  schemaVersion: number;
  projects: Project[];
  tasks: Task[];
  milestones: Milestone[];
  features: Feature[];
  roadmapItems: RoadmapItem[];
  releases: Release[];
  competitors: Competitor[];
  activities: ActivityItem[];
}
