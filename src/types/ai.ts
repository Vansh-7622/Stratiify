import type { PriorityLevel, ProjectStatus, TaskStatus } from "./workspace";

export type AIProviderMode = "mock" | "openai_backend";

export type AIModelId = "mock-stratiify-1" | "gpt-4o" | "gpt-4.1-mini";

export interface AIModelOption {
  id: AIModelId;
  label: string;
  provider: AIProviderMode;
  description: string;
}

export interface ProjectContextTaskSummary {
  title: string;
  status: TaskStatus;
  priority: PriorityLevel;
  dueDate: string;
}

export interface ProjectContextPayload {
  id: string;
  name: string;
  description: string;
  goals: string;
  status: ProjectStatus;
  progress: number;
  documentation: string;
  tasks: ProjectContextTaskSummary[];
}

export type MessageRole = "user" | "assistant";

export interface CopilotMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
  isMockOutput?: boolean;
  projectContextName?: string;
}

export interface CopilotConversation {
  id: string;
  workspaceId: string;
  title: string;
  projectId: string | null;
  messages: CopilotMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface PRDInput {
  projectId: string | null;
  productIdea: string;
  problemStatement: string;
  targetAudience: string;
  productGoals: string;
  keyFeatures: string;
}

export interface GeneratedPRD {
  title: string;
  overview: string;
  problemStatement: string;
  objectives: string;
  targetUsers: string;
  userStories: string;
  functionalRequirements: string;
  nonFunctionalRequirements: string;
  acceptanceCriteria: string;
  successMetrics: string;
}

export interface SavedPRDDocument {
  id: string;
  workspaceId: string;
  projectId: string | null;
  title: string;
  inputs: PRDInput;
  content: GeneratedPRD;
  isMockOutput: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StrategyInput {
  projectId: string | null;
  productName: string;
  targetSegment: string;
  primaryGoal: string;
  competitors: string;
  differentiator: string;
}

export interface GeneratedStrategy {
  positioning: string;
  valueProposition: string;
  productGoals: string;
  competitorAnalysisTemplate: string;
  swotAnalysis: {
    strengths: string;
    weaknesses: string;
    opportunities: string;
    threats: string;
  };
  strategySummary: string;
}

export interface SavedStrategyDocument {
  id: string;
  workspaceId: string;
  projectId: string | null;
  title: string;
  inputs: StrategyInput;
  content: GeneratedStrategy;
  isMockOutput: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ResearchInput {
  projectId: string | null;
  researchTopic: string;
  targetPersona: string;
  coreHypotheses: string;
  competitorFocus: string;
}

export interface GeneratedResearch {
  personaProfile: string;
  interviewQuestions: string;
  painPointAnalysis: string;
  researchSummary: string;
  competitorWorkspace: string;
}

export interface SavedResearchDocument {
  id: string;
  workspaceId: string;
  projectId: string | null;
  title: string;
  inputs: ResearchInput;
  content: GeneratedResearch;
  isMockOutput: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AIUsageRecord {
  id: string;
  feature: "copilot" | "prd" | "strategy" | "research";
  providerId: string;
  model: AIModelId;
  timestamp: string;
  projectContextId: string | null;
}

