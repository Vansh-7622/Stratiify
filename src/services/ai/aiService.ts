import type {
  AIModelId,
  AIModelOption,
  AIUsageRecord,
  CopilotMessage,
  GeneratedPRD,
  GeneratedResearch,
  GeneratedStrategy,
  PRDInput,
  ProjectContextPayload,
  ResearchInput,
  StrategyInput,
} from "@/types/ai";
import type { Project, Task } from "@/types/workspace";
import {
  AIProviderError,
  type AIProvider,
  type AIProviderResult,
} from "./AIProvider";
import { MockAIProvider } from "./MockAIProvider";
import { OpenAIProvider } from "./OpenAIProvider";

export const AI_MODEL_OPTIONS: AIModelOption[] = [
  {
    id: "mock-stratiify-1",
    label: "STRATIIFY Mock (Phase 3)",
    provider: "mock",
    description: "Deterministic local mock synthesis for Phase 3 workflows.",
  },
  {
    id: "gpt-4o",
    label: "OpenAI GPT-4o (Backend Future)",
    provider: "openai_backend",
    description: "Prepared for backend-only proxy integration in a later phase.",
  },
];

class CentralizedAIService {
  private readonly mockProvider: MockAIProvider;
  private readonly openAIProvider: OpenAIProvider;
  private selectedModel: AIModelId = "mock-stratiify-1";
  private usageLog: AIUsageRecord[] = [];

  constructor() {
    this.mockProvider = new MockAIProvider();
    this.openAIProvider = new OpenAIProvider({ enabled: false });
  }

  getActiveProvider(): AIProvider {
    if (
      this.selectedModel !== "mock-stratiify-1" &&
      this.openAIProvider.isAvailable
    ) {
      return this.openAIProvider;
    }
    return this.mockProvider;
  }

  getSelectedModel(): AIModelId {
    return this.selectedModel;
  }

  setSelectedModel(model: AIModelId): void {
    const option = AI_MODEL_OPTIONS.find((m) => m.id === model);
    if (option?.provider === "openai_backend" && !this.openAIProvider.isAvailable) {
      throw new AIProviderError(
        "OpenAI backend proxy is prepared for a future phase. Using STRATIIFY Mock Provider.",
        "BACKEND_REQUIRED"
      );
    }
    this.selectedModel = model;
  }

  getUsageCount(): number {
    return this.usageLog.length;
  }

  buildProjectContext(
    project: Project | null | undefined,
    allTasks: Task[]
  ): ProjectContextPayload | null {
    if (!project) return null;
    const projectTasks = allTasks
      .filter((t) => t.projectId === project.id)
      .map((t) => ({
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate,
      }));

    return {
      id: project.id,
      name: project.name,
      description: project.description,
      goals: project.overview,
      status: project.status,
      progress: project.progress,
      documentation: project.documentation,
      tasks: projectTasks,
    };
  }

  private trackUsage(
    feature: AIUsageRecord["feature"],
    result: AIProviderResult<unknown>,
    projectContextId: string | null
  ): void {
    this.usageLog = [
      {
        id: `usage-${Date.now().toString(36)}`,
        feature,
        providerId: this.getActiveProvider().id,
        model: result.model,
        timestamp: result.generatedAt,
        projectContextId,
      },
      ...this.usageLog,
    ].slice(0, 100);
  }

  async sendCopilotPrompt(params: {
    prompt: string;
    history: CopilotMessage[];
    workspaceName: string;
    project?: Project | null;
    tasks?: Task[];
  }): Promise<AIProviderResult<string>> {
    const trimmed = params.prompt.trim();
    if (!trimmed) {
      throw new AIProviderError(
        "Please enter a message before sending.",
        "VALIDATION_ERROR"
      );
    }

    const projectContext = this.buildProjectContext(
      params.project,
      params.tasks ?? []
    );
    const provider = this.getActiveProvider();
    const result = await provider.generateCopilotResponse({
      prompt: trimmed,
      history: params.history,
      workspaceName: params.workspaceName,
      projectContext,
      model: this.selectedModel,
    });
    this.trackUsage("copilot", result, projectContext?.id ?? null);
    return result;
  }

  async generatePRD(params: {
    input: PRDInput;
    project?: Project | null;
    tasks?: Task[];
  }): Promise<AIProviderResult<GeneratedPRD>> {
    const { input } = params;
    if (
      input.productIdea.trim().length < 3 ||
      input.problemStatement.trim().length < 5 ||
      input.targetAudience.trim().length < 2 ||
      input.productGoals.trim().length < 5
    ) {
      throw new AIProviderError(
        "Complete product idea, problem statement, target audience, and goals before generating a PRD.",
        "VALIDATION_ERROR"
      );
    }

    const projectContext = this.buildProjectContext(
      params.project,
      params.tasks ?? []
    );
    const result = await this.getActiveProvider().generatePRD({
      input,
      projectContext,
      model: this.selectedModel,
    });
    this.trackUsage("prd", result, projectContext?.id ?? null);
    return result;
  }

  async generateStrategy(params: {
    input: StrategyInput;
    project?: Project | null;
    tasks?: Task[];
  }): Promise<AIProviderResult<GeneratedStrategy>> {
    const { input } = params;
    if (
      input.productName.trim().length < 2 ||
      input.targetSegment.trim().length < 2 ||
      input.primaryGoal.trim().length < 5
    ) {
      throw new AIProviderError(
        "Enter product name, target segment, and primary goal to generate strategy templates.",
        "VALIDATION_ERROR"
      );
    }

    const projectContext = this.buildProjectContext(
      params.project,
      params.tasks ?? []
    );
    const result = await this.getActiveProvider().generateStrategy({
      input,
      projectContext,
      model: this.selectedModel,
    });
    this.trackUsage("strategy", result, projectContext?.id ?? null);
    return result;
  }

  async generateResearch(params: {
    input: ResearchInput;
    project?: Project | null;
    tasks?: Task[];
  }): Promise<AIProviderResult<GeneratedResearch>> {
    const { input } = params;
    if (
      input.researchTopic.trim().length < 3 ||
      input.targetPersona.trim().length < 2 ||
      input.coreHypotheses.trim().length < 5
    ) {
      throw new AIProviderError(
        "Enter a research topic, target persona, and core hypotheses first.",
        "VALIDATION_ERROR"
      );
    }

    const projectContext = this.buildProjectContext(
      params.project,
      params.tasks ?? []
    );
    const result = await this.getActiveProvider().generateResearch({
      input,
      projectContext,
      model: this.selectedModel,
    });
    this.trackUsage("research", result, projectContext?.id ?? null);
    return result;
  }
}

export const aiService = new CentralizedAIService();
export { AIProviderError };

