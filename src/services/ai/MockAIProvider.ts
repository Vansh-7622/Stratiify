import type {
  GeneratedPRD,
  GeneratedResearch,
  GeneratedStrategy,
  ProjectContextPayload,
} from "@/types/ai";
import { PROJECT_STATUS_META } from "@/lib/formatters";
import type {
  AIProvider,
  AIProviderResult,
  CopilotGenerationRequest,
  PRDGenerationRequest,
  ResearchGenerationRequest,
  StrategyGenerationRequest,
} from "./AIProvider";

const MOCK_DELAY_MS = 450;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function summarizeTasks(project: ProjectContextPayload): string {
  if (project.tasks.length === 0) {
    return "No tasks are currently logged on this project.";
  }
  const done = project.tasks.filter((t) => t.status === "done").length;
  const inProgress = project.tasks.filter((t) => t.status === "in_progress");
  const todo = project.tasks.filter((t) => t.status === "todo");
  const highPriority = project.tasks.filter(
    (t) =>
      t.status !== "done" &&
      (t.priority === "critical" || t.priority === "high")
  );

  const lines = [
    `Task completion: ${done}/${project.tasks.length} tasks done (${inProgress.length} in progress, ${todo.length} to do).`,
  ];

  if (highPriority.length > 0) {
    lines.push(
      `High-priority open deliverables:\n${highPriority
        .map((t) => `- ${t.title} (${t.priority}, due ${t.dueDate})`)
        .join("\n")}`
    );
  }

  return lines.join("\n");
}

function buildCopilotMockReply(request: CopilotGenerationRequest): string {
  const { prompt, projectContext, workspaceName } = request;
  const lower = prompt.toLowerCase();

  if (projectContext) {
    const statusLabel = PROJECT_STATUS_META[projectContext.status].label;
    const taskBlock = summarizeTasks(projectContext);

    if (lower.includes("risk") || lower.includes("block")) {
      return [
        `Sample AI Synthesis (Mock Provider) — Risk & Delivery Review for "${projectContext.name}"`,
        "",
        `Current Status: ${statusLabel} (${projectContext.progress}% complete)`,
        `Project Focus: ${projectContext.description}`,
        "",
        "Key Risk Areas to Validate:",
        "1. Open critical/high-priority dependencies before target milestones.",
        "2. Alignment between documented requirements and active task owners.",
        "",
        taskBlock,
        "",
        `Documentation Reference:\n${projectContext.documentation.slice(0, 260)}${projectContext.documentation.length > 260 ? "..." : ""}`,
        "",
        "Note: This response is a local mock synthesis for Phase 3 UI workflows, not a live LLM evaluation.",
      ].join("\n");
    }

    if (lower.includes("prd") || lower.includes("spec") || lower.includes("requirement")) {
      return [
        `Sample AI Outline (Mock Provider) — Specification Draft for "${projectContext.name}"`,
        "",
        `1. Objective: ${projectContext.goals}`,
        `2. Current Context (${statusLabel}): ${projectContext.description}`,
        "",
        "Recommended Next Sections:",
        "- Clarify measurable adoption metrics and rollout gates.",
        "- Confirm acceptance criteria for remaining open tasks.",
        "",
        taskBlock,
        "",
        "Tip: Open PRD Studio to generate and save a full 9-section structured PRD from this project.",
      ].join("\n");
    }

    return [
      `Sample AI Response (Mock Provider) — Workspace: ${workspaceName} | Project: "${projectContext.name}"`,
      "",
      `Prompt received: "${prompt}"`,
      "",
      `Project Summary (${statusLabel} · ${projectContext.progress}% progress):`,
      `${projectContext.description}`,
      "",
      `Goals & Scope:\n${projectContext.goals}`,
      "",
      taskBlock,
      "",
      "Recommended Next Actions:",
      "- Review the highest-priority open tasks and confirm target dates.",
      "- Keep project documentation aligned with recent scope decisions.",
      "",
      "Note: Generated locally by MockAIProvider for Phase 3 testing.",
    ].join("\n");
  }

  if (lower.includes("milestone") || lower.includes("14 days")) {
    return [
      `Sample AI Briefing (Mock Provider) — ${workspaceName} Milestone Check`,
      "",
      "Suggested Review Checklist:",
      "- Confirm owners and readiness criteria for milestones due in the next two weeks.",
      "- Select a specific project from the context selector above to include its tasks, status, and documentation in this thread.",
      "",
      "Note: Generated locally by MockAIProvider; no external AI API is active.",
    ].join("\n");
  }

  return [
    `Sample AI Response (Mock Provider) — ${workspaceName}`,
    "",
    `Regarding "${prompt}":`,
    "",
    "Here is a structured product management framing you can refine:",
    "1. Problem Clarity — Anchor the initiative on a specific customer friction and measurable baseline.",
    "2. Scope Discipline — Separate must-have launch requirements from post-GA enhancements.",
    "3. Execution Cadence — Tie milestones to concrete task ownership and clear acceptance criteria.",
    "",
    "Tip: Attach a STRATIIFY project using the context selector above so Copilot references its live tasks, status, and documentation.",
    "",
    "Note: This is a clearly labelled mock response from MockAIProvider.",
  ].join("\n");
}

function buildMockPRD(request: PRDGenerationRequest): GeneratedPRD {
  const { input, projectContext } = request;
  const titleBase = input.productIdea.trim();
  const contextLine = projectContext
    ? `Anchored to STRATIIFY project "${projectContext.name}" (${PROJECT_STATUS_META[projectContext.status].label}, ${projectContext.progress}% complete).`
    : "Standalone PRD draft generated inside STRATIIFY PRD Studio.";

  const featureLines = input.keyFeatures
    .split(/\n|,/)
    .map((s) => s.trim())
    .filter(Boolean);

  const normalizedFeatures =
    featureLines.length > 0
      ? featureLines
      : ["Core workflow automation", "Role-based visibility", "Auditability"];

  return {
    title: `${titleBase} — Product Requirements Document`,
    overview: `[Sample PRD — MockAIProvider] ${contextLine}\n\n${titleBase} delivers a focused capability designed for ${input.targetAudience}. ${projectContext ? `Project context: ${projectContext.description}` : ""}`.trim(),
    problemStatement: `${input.problemStatement}\n\nWithout a structured workflow, ${input.targetAudience} face fragmented handoffs, inconsistent tracking, and delayed product decisions.`,
    objectives: `${input.productGoals}\n\nPrimary Objectives:\n- Establish a single source of truth for ${input.targetAudience}\n- Reduce manual coordination overhead across product and engineering`,
    targetUsers: `Primary Persona: ${input.targetAudience}\nSecondary Stakeholders: Engineering Leads, Design Partners, and Executive Reviewers requiring transparent status visibility.`,
    userStories: normalizedFeatures
      .map(
        (feat, idx) =>
          `${idx + 1}. As a member of ${input.targetAudience}, I want ${feat.toLowerCase()} so that I can achieve ${input.productGoals.split(".")[0].toLowerCase()}.`
      )
      .join("\n"),
    functionalRequirements: normalizedFeatures
      .map(
        (feat, idx) =>
          `FR-${idx + 1}: The system shall support ${feat} with workspace-level permissions and persistent state.`
      )
      .join("\n"),
    nonFunctionalRequirements: [
      "NFR-1 (Performance): Primary workspace interactions respond in under 200ms p95.",
      "NFR-2 (Accessibility): Keyboard navigation and WCAG AA contrast across Light and Dark themes.",
      "NFR-3 (Security & Governance): Workspace isolation, audit logging, and strict server-side validation once backend services are connected.",
    ].join("\n"),
    acceptanceCriteria: [
      `- ${input.targetAudience} can complete the primary end-to-end flow without manual workarounds.`,
      "- All form inputs validate cleanly with actionable inline feedback.",
      "- Empty, loading, and error states are handled gracefully across desktop and mobile viewports.",
    ].join("\n"),
    successMetrics: [
      "- Activation: >= 70% of target teams adopt the workflow within 14 days of enablement.",
      "- Efficiency: Measurable reduction in cycle time for key review or delivery steps.",
      "- Reliability: Zero critical regressions across core workspace flows.",
    ].join("\n"),
  };
}

function buildMockStrategy(request: StrategyGenerationRequest): GeneratedStrategy {
  const { input, projectContext } = request;
  const competitorList = input.competitors
    .split(/\n|,/)
    .map((c) => c.trim())
    .filter(Boolean);
  const competitorsText =
    competitorList.length > 0
      ? competitorList.join(", ")
      : "Legacy spreadsheets, point roadmapping tools";

  return {
    positioning: `[Sample Positioning — MockAIProvider]\nFor ${input.targetSegment} who struggle with disconnected planning and execution, ${input.productName} is an AI-first product management workspace that ${input.differentiator}. Unlike ${competitorsText}, ${input.productName} unifies discovery, specifications, and delivery tracking in one calm system.`,
    valueProposition: `Core Value Proposition for ${input.productName}:\n- Clarity: Connect customer context directly to initiatives and tasks.\n- Speed: Accelerate structured PRD and strategy synthesis.\n- Alignment: Give leadership and delivery teams shared visibility toward "${input.primaryGoal}".`,
    productGoals: `Primary Strategic Goal: ${input.primaryGoal}\n\nSupporting Horizon Objectives:\n- H1 (Foundation): Standardize project, task, and documentation workflows for ${input.targetSegment}.\n- H2 (Intelligence): Ground product decisions in project-aware synthesis.\n- H3 (Scale): Expand enterprise governance and cross-team portfolio alignment.`,
    competitorAnalysisTemplate: [
      `Template Comparison Matrix (Populate with verified market data):`,
      `- Evaluated Alternatives: ${competitorsText}`,
      `- Key Differentiator to Validate: ${input.differentiator}`,
      `- Buyer Criteria for ${input.targetSegment}: Time-to-value, workflow cohesion, security readiness, total cost of ownership.`,
      `- Note: Replace placeholder criteria with verified primary customer interviews and win/loss evidence.`,
    ].join("\n"),
    swotAnalysis: {
      strengths: `Clear focus on ${input.differentiator} tailored for ${input.targetSegment}.${projectContext ? ` Builds on active momentum in "${projectContext.name}".` : ""}`,
      weaknesses:
        "Early-stage feature surface requires disciplined prioritization; live external integrations and analytics are still phased.",
      opportunities: `Growing demand among ${input.targetSegment} to consolidate fragmented PM tools around "${input.primaryGoal}".`,
      threats: `Incumbent suite bundling from ${competitorsText} and enterprise procurement timelines.`,
    },
    strategySummary: `[Sample Strategy Summary — MockAIProvider]\n${input.productName} targets ${input.targetSegment} with a focused wedge around ${input.differentiator}. By centering execution on "${input.primaryGoal}", teams can convert strategy into concrete projects, milestones, and verifiable outcomes.`,
  };
}

function buildMockResearch(request: ResearchGenerationRequest): GeneratedResearch {
  const { input, projectContext } = request;
  const contextBanner = projectContext
    ? `Project Context: "${projectContext.name}" (${PROJECT_STATUS_META[projectContext.status].label}).`
    : "Workspace Research Template.";

  return {
    personaProfile: [
      `[Sample Persona Template — MockAIProvider] ${contextBanner}`,
      `Role / Segment: ${input.targetPersona}`,
      `Focus Area: ${input.researchTopic}`,
      "",
      "Representative Profile (Template — validate via interviews):",
      "- Primary Responsibility: Translating customer signals into prioritized roadmaps and crisp product specs.",
      "- Core Motivation: Reducing ambiguity between discovery insights and engineering execution.",
      "- Constraints: Limited time for manual synthesis across fragmented docs, tickets, and spreadsheets.",
    ].join("\n"),
    interviewQuestions: [
      `Discovery Interview Guide — ${input.researchTopic}:`,
      `1. Walk me through the last time you handled ${input.researchTopic}—what took the most effort?`,
      "2. Where do handoffs or context usually break down across your team?",
      `3. How are you currently evaluating or validating: "${input.coreHypotheses}"?`,
      "4. Which existing tools or workarounds do you rely on today, and why?",
      "5. If one bottleneck disappeared next quarter, what measurable outcome would change?",
    ].join("\n"),
    painPointAnalysis: [
      `Hypothesized Pain-Point Clusters (Unverified Template — requires user interviews):`,
      `1. Context Fragmentation: Notes, tasks, and strategy documents live in separate tools during ${input.researchTopic}.`,
      `2. Prioritization Friction: Hard to trace which customer problems justify upcoming roadmap bets.`,
      `3. Hypothesis to Validate: ${input.coreHypotheses}`,
    ].join("\n"),
    researchSummary: [
      `[Sample Research Brief — MockAIProvider]`,
      `Topic: ${input.researchTopic}`,
      `Target Persona: ${input.targetPersona}`,
      "",
      "Recommended Validation Plan:",
      "- Conduct 5–8 structured interviews with representative participants.",
      "- Tag recurring friction themes against active project milestones before locking scope.",
      "- Disclaimer: This summary is a structured planning template, not empirical research findings.",
    ].join("\n"),
    competitorWorkspace: [
      `Competitor Research Workspace (Template — no live market claims):`,
      `Focus Areas: ${input.competitorFocus || "Workflow cohesion, onboarding speed, enterprise readiness"}`,
      "",
      "Structured Evaluation Prompts:",
      "- Pricing & Packaging Model: [Capture verified public pricing tiers]",
      "- Strengths Observed in Customer Calls: [Log direct user quotes]",
      "- Gaps / Switching Triggers: [Document verified friction points]",
      "- Note: Populate only with verified documentation and direct customer feedback.",
    ].join("\n"),
  };
}

export class MockAIProvider implements AIProvider {
  readonly id = "mock-ai-provider";
  readonly name = "STRATIIFY Mock AI Provider";
  readonly isMock = true;
  readonly isAvailable = true;

  async generateCopilotResponse(
    request: CopilotGenerationRequest
  ): Promise<AIProviderResult<string>> {
    await sleep(MOCK_DELAY_MS);
    return {
      data: buildCopilotMockReply(request),
      model: "mock-stratiify-1",
      providerName: this.name,
      isMock: true,
      generatedAt: new Date().toISOString(),
    };
  }

  async generatePRD(
    request: PRDGenerationRequest
  ): Promise<AIProviderResult<GeneratedPRD>> {
    await sleep(MOCK_DELAY_MS);
    return {
      data: buildMockPRD(request),
      model: "mock-stratiify-1",
      providerName: this.name,
      isMock: true,
      generatedAt: new Date().toISOString(),
    };
  }

  async generateStrategy(
    request: StrategyGenerationRequest
  ): Promise<AIProviderResult<GeneratedStrategy>> {
    await sleep(MOCK_DELAY_MS);
    return {
      data: buildMockStrategy(request),
      model: "mock-stratiify-1",
      providerName: this.name,
      isMock: true,
      generatedAt: new Date().toISOString(),
    };
  }

  async generateResearch(
    request: ResearchGenerationRequest
  ): Promise<AIProviderResult<GeneratedResearch>> {
    await sleep(MOCK_DELAY_MS);
    return {
      data: buildMockResearch(request),
      model: "mock-stratiify-1",
      providerName: this.name,
      isMock: true,
      generatedAt: new Date().toISOString(),
    };
  }
}

