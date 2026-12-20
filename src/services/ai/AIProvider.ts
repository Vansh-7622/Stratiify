import type {
  AIModelId,
  CopilotMessage,
  GeneratedPRD,
  GeneratedResearch,
  GeneratedStrategy,
  PRDInput,
  ProjectContextPayload,
  ResearchInput,
  StrategyInput,
} from "@/types/ai";

export interface CopilotGenerationRequest {
  prompt: string;
  history: CopilotMessage[];
  workspaceName: string;
  projectContext: ProjectContextPayload | null;
  model?: AIModelId;
}

export interface PRDGenerationRequest {
  input: PRDInput;
  projectContext: ProjectContextPayload | null;
  model?: AIModelId;
}

export interface StrategyGenerationRequest {
  input: StrategyInput;
  projectContext: ProjectContextPayload | null;
  model?: AIModelId;
}

export interface ResearchGenerationRequest {
  input: ResearchInput;
  projectContext: ProjectContextPayload | null;
  model?: AIModelId;
}

export interface AIProviderResult<T> {
  data: T;
  model: AIModelId;
  providerName: string;
  isMock: boolean;
  generatedAt: string;
}

export class AIProviderError extends Error {
  readonly code:
    | "VALIDATION_ERROR"
    | "PROVIDER_UNAVAILABLE"
    | "BACKEND_REQUIRED"
    | "UNKNOWN";

  constructor(
    message: string,
    code: AIProviderError["code"] = "UNKNOWN"
  ) {
    super(message);
    this.name = "AIProviderError";
    this.code = code;
  }
}

export interface AIProvider {
  readonly id: string;
  readonly name: string;
  readonly isMock: boolean;
  readonly isAvailable: boolean;
  generateCopilotResponse(
    request: CopilotGenerationRequest
  ): Promise<AIProviderResult<string>>;
  generatePRD(
    request: PRDGenerationRequest
  ): Promise<AIProviderResult<GeneratedPRD>>;
  generateStrategy(
    request: StrategyGenerationRequest
  ): Promise<AIProviderResult<GeneratedStrategy>>;
  generateResearch(
    request: ResearchGenerationRequest
  ): Promise<AIProviderResult<GeneratedResearch>>;
}

