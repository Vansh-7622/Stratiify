import type {
  AIModelId,
  GeneratedPRD,
  GeneratedResearch,
  GeneratedStrategy,
} from "@/types/ai";
import {
  AIProviderError,
  type AIProvider,
  type AIProviderResult,
  type CopilotGenerationRequest,
  type PRDGenerationRequest,
  type ResearchGenerationRequest,
  type StrategyGenerationRequest,
} from "./AIProvider";

export interface OpenAIBackendConfig {
  /** Backend proxy endpoint (never call api.openai.com directly from browser). */
  apiBaseUrl: string;
  defaultModel: AIModelId;
  enabled: boolean;
}

const DEFAULT_CONFIG: OpenAIBackendConfig = {
  apiBaseUrl: "/api/ai",
  defaultModel: "gpt-4o",
  enabled: false,
};

/**
 * Placeholder provider prepared for Phase 4+ backend integration.
 *
 * Security & Architecture Contract:
 * - All requests route to the STRATIIFY Express backend (`/api/ai/*`).
 * - OpenAI API keys remain exclusively in backend environment variables.
 * - Supports configurable model selection, centralized error mapping,
 *   and backend usage tracking once `enabled` is activated.
 */
export class OpenAIProvider implements AIProvider {
  readonly id = "openai-backend-provider";
  readonly name = "OpenAI (Backend Proxy)";
  readonly isMock = false;
  private readonly config: OpenAIBackendConfig;

  constructor(config: Partial<OpenAIBackendConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  get isAvailable(): boolean {
    return this.config.enabled;
  }

  getConfiguredModel(override?: AIModelId): AIModelId {
    return override && override !== "mock-stratiify-1"
      ? override
      : this.config.defaultModel;
  }

  private assertActivated(): never {
    throw new AIProviderError(
      `OpenAI backend provider (${this.config.apiBaseUrl}) is prepared for a future phase and is not active yet.`,
      "BACKEND_REQUIRED"
    );
  }

  async generateCopilotResponse(
    _request: CopilotGenerationRequest
  ): Promise<AIProviderResult<string>> {
    this.assertActivated();
  }

  async generatePRD(
    _request: PRDGenerationRequest
  ): Promise<AIProviderResult<GeneratedPRD>> {
    this.assertActivated();
  }

  async generateStrategy(
    _request: StrategyGenerationRequest
  ): Promise<AIProviderResult<GeneratedStrategy>> {
    this.assertActivated();
  }

  async generateResearch(
    _request: ResearchGenerationRequest
  ): Promise<AIProviderResult<GeneratedResearch>> {
    this.assertActivated();
  }
}

