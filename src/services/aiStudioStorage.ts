import {
  apiDelete,
  apiPatch,
  apiPost,
  apiPut,
  assertMinText,
  assertValidId,
  fetchAllPaginated,
} from "@/lib/apiClient";
import type {
  CopilotConversation,
  CopilotMessage,
  GeneratedPRD,
  GeneratedResearch,
  GeneratedStrategy,
  PRDInput,
  ResearchInput,
  SavedPRDDocument,
  SavedResearchDocument,
  SavedStrategyDocument,
  StrategyInput,
} from "@/types/ai";

const entityWorkspaceMap = new Map<string, string>();
const conversationStateMap = new Map<
  string,
  { title: string; messageCount: number }
>();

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

function rememberConversation(conv: CopilotConversation): void {
  if (!conv?.id) return;
  if (conv.workspaceId) {
    entityWorkspaceMap.set(conv.id, conv.workspaceId);
  }
  conversationStateMap.set(conv.id, {
    title: conv.title,
    messageCount: conv.messages.length,
  });
}

function rememberDocs<T extends { id: string; workspaceId: string }>(
  items: T[]
): void {
  for (const item of items) {
    if (item?.id && item?.workspaceId) {
      entityWorkspaceMap.set(item.id, item.workspaceId);
    }
  }
}

function resolveWorkspaceId(
  id: string,
  explicitWorkspaceId?: string
): string | undefined {
  return explicitWorkspaceId?.trim() || entityWorkspaceMap.get(id);
}

/**
 * MongoDB-backed persistence layer for AI Copilot conversations and Studio artifacts.
 * Existing browser localStorage keys remain untouched as read-only backup.
 */
export const aiStudioStorage = {
  async listConversations(workspaceId: string): Promise<CopilotConversation[]> {
    const wsId = assertValidId(workspaceId, "Workspace ID");
    const items = await fetchAllPaginated<CopilotConversation>(
      "/conversations",
      { workspaceId: wsId }
    );
    const deduped = dedupeById(items).sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    deduped.forEach(rememberConversation);
    return deduped;
  },

  async createConversation(params: {
    workspaceId: string;
    title?: string;
    projectId?: string | null;
  }): Promise<CopilotConversation> {
    const wsId = assertValidId(params.workspaceId, "Workspace ID");
    const title = params.title?.trim() || "New conversation";
    const res = await apiPost<{ item: CopilotConversation }>(
      "/conversations",
      {
        title,
        projectId: params.projectId ?? null,
        messages: [],
      },
      { workspaceId: wsId }
    );
    rememberConversation(res.item);
    return res.item;
  },

  async renameConversation(
    conversationId: string,
    title: string,
    workspaceId?: string
  ): Promise<CopilotConversation> {
    const id = assertValidId(conversationId, "Conversation ID");
    const nextTitle = assertMinText(title, "Conversation title", 1);
    const res = await apiPatch<{ item: CopilotConversation }>(
      `/conversations/${id}`,
      { title: nextTitle },
      { workspaceId: resolveWorkspaceId(id, workspaceId) }
    );
    rememberConversation(res.item);
    return res.item;
  },

  async setConversationProject(
    conversationId: string,
    projectId: string | null,
    workspaceId?: string
  ): Promise<CopilotConversation> {
    const id = assertValidId(conversationId, "Conversation ID");
    const res = await apiPatch<{ item: CopilotConversation }>(
      `/conversations/${id}`,
      { projectId },
      { workspaceId: resolveWorkspaceId(id, workspaceId) }
    );
    rememberConversation(res.item);
    return res.item;
  },

  async appendMessages(
    conversationId: string,
    newMessages: CopilotMessage[],
    autoTitleFromPrompt?: string,
    workspaceId?: string
  ): Promise<CopilotConversation> {
    const id = assertValidId(conversationId, "Conversation ID");
    const meta = conversationStateMap.get(id);
    const trimmedPrompt = autoTitleFromPrompt?.trim();
    const shouldAutoTitle =
      Boolean(trimmedPrompt) &&
      meta?.messageCount === 0 &&
      meta?.title === "New conversation";

    const payload: Record<string, unknown> = {
      appendMessages: newMessages,
    };
    if (shouldAutoTitle && trimmedPrompt) {
      payload.title =
        trimmedPrompt.slice(0, 48) + (trimmedPrompt.length > 48 ? "..." : "");
    }

    const res = await apiPatch<{ item: CopilotConversation }>(
      `/conversations/${id}`,
      payload,
      { workspaceId: resolveWorkspaceId(id, workspaceId) }
    );
    rememberConversation(res.item);
    return res.item;
  },

  async clearConversation(
    conversationId: string,
    workspaceId?: string
  ): Promise<CopilotConversation> {
    const id = assertValidId(conversationId, "Conversation ID");
    const res = await apiPatch<{ item: CopilotConversation }>(
      `/conversations/${id}`,
      { clear: true },
      { workspaceId: resolveWorkspaceId(id, workspaceId) }
    );
    rememberConversation(res.item);
    return res.item;
  },

  async deleteConversation(
    conversationId: string,
    workspaceId?: string
  ): Promise<void> {
    const id = assertValidId(conversationId, "Conversation ID");
    await apiDelete(`/conversations/${id}`, {
      workspaceId: resolveWorkspaceId(id, workspaceId),
    });
    conversationStateMap.delete(id);
  },

  async listPRDs(workspaceId: string): Promise<SavedPRDDocument[]> {
    const wsId = assertValidId(workspaceId, "Workspace ID");
    const items = await fetchAllPaginated<SavedPRDDocument>("/documents", {
      workspaceId: wsId,
      params: { kind: "prd" },
    });
    const deduped = dedupeById(items).sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    rememberDocs(deduped);
    return deduped;
  },

  async savePRD(params: {
    id?: string;
    workspaceId: string;
    projectId: string | null;
    title: string;
    inputs: PRDInput;
    content: GeneratedPRD;
  }): Promise<SavedPRDDocument> {
    const wsId = assertValidId(params.workspaceId, "Workspace ID");
    const title = assertMinText(
      params.title.trim() || params.content.title,
      "PRD title",
      2
    );

    if (params.id) {
      const id = assertValidId(params.id, "PRD ID");
      const res = await apiPut<{ item: SavedPRDDocument }>(
        `/documents/${id}`,
        {
          projectId: params.projectId,
          title,
          inputs: params.inputs,
          content: params.content,
        },
        { workspaceId: wsId }
      );
      rememberDocs([res.item]);
      return res.item;
    }

    const res = await apiPost<{ item: SavedPRDDocument }>(
      "/documents",
      {
        kind: "prd",
        projectId: params.projectId,
        title,
        inputs: params.inputs,
        content: params.content,
        isMockOutput: true,
      },
      {
        workspaceId: wsId,
        dedupeKey: `save-prd:${wsId}:${title.toLowerCase()}`,
      }
    );
    rememberDocs([res.item]);
    return res.item;
  },

  async deletePRD(id: string, workspaceId?: string): Promise<void> {
    const docId = assertValidId(id, "PRD ID");
    await apiDelete(`/documents/${docId}`, {
      workspaceId: resolveWorkspaceId(docId, workspaceId),
    });
  },

  async listStrategies(workspaceId: string): Promise<SavedStrategyDocument[]> {
    const wsId = assertValidId(workspaceId, "Workspace ID");
    const items = await fetchAllPaginated<SavedStrategyDocument>("/documents", {
      workspaceId: wsId,
      params: { kind: "strategy" },
    });
    const deduped = dedupeById(items).sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    rememberDocs(deduped);
    return deduped;
  },

  async saveStrategy(params: {
    id?: string;
    workspaceId: string;
    projectId: string | null;
    title: string;
    inputs: StrategyInput;
    content: GeneratedStrategy;
  }): Promise<SavedStrategyDocument> {
    const wsId = assertValidId(params.workspaceId, "Workspace ID");
    const title = assertMinText(
      params.title.trim() || `${params.inputs.productName} Strategy`,
      "Strategy title",
      2
    );

    if (params.id) {
      const id = assertValidId(params.id, "Strategy ID");
      const res = await apiPut<{ item: SavedStrategyDocument }>(
        `/documents/${id}`,
        {
          projectId: params.projectId,
          title,
          inputs: params.inputs,
          content: params.content,
        },
        { workspaceId: wsId }
      );
      rememberDocs([res.item]);
      return res.item;
    }

    const res = await apiPost<{ item: SavedStrategyDocument }>(
      "/documents",
      {
        kind: "strategy",
        projectId: params.projectId,
        title,
        inputs: params.inputs,
        content: params.content,
        isMockOutput: true,
      },
      {
        workspaceId: wsId,
        dedupeKey: `save-strategy:${wsId}:${title.toLowerCase()}`,
      }
    );
    rememberDocs([res.item]);
    return res.item;
  },

  async deleteStrategy(id: string, workspaceId?: string): Promise<void> {
    const docId = assertValidId(id, "Strategy ID");
    await apiDelete(`/documents/${docId}`, {
      workspaceId: resolveWorkspaceId(docId, workspaceId),
    });
  },

  async listResearches(workspaceId: string): Promise<SavedResearchDocument[]> {
    const wsId = assertValidId(workspaceId, "Workspace ID");
    const items = await fetchAllPaginated<SavedResearchDocument>("/research", {
      workspaceId: wsId,
    });
    const deduped = dedupeById(items).sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    rememberDocs(deduped);
    return deduped;
  },

  async saveResearch(params: {
    id?: string;
    workspaceId: string;
    projectId: string | null;
    title: string;
    inputs: ResearchInput;
    content: GeneratedResearch;
  }): Promise<SavedResearchDocument> {
    const wsId = assertValidId(params.workspaceId, "Workspace ID");
    const title = assertMinText(
      params.title.trim() || `${params.inputs.researchTopic} Research`,
      "Research title",
      2
    );

    if (params.id) {
      const id = assertValidId(params.id, "Research ID");
      const res = await apiPut<{ item: SavedResearchDocument }>(
        `/research/${id}`,
        {
          projectId: params.projectId,
          title,
          inputs: params.inputs,
          content: params.content,
        },
        { workspaceId: wsId }
      );
      rememberDocs([res.item]);
      return res.item;
    }

    const res = await apiPost<{ item: SavedResearchDocument }>(
      "/research",
      {
        projectId: params.projectId,
        title,
        inputs: params.inputs,
        content: params.content,
        isMockOutput: true,
      },
      {
        workspaceId: wsId,
        dedupeKey: `save-research:${wsId}:${title.toLowerCase()}`,
      }
    );
    rememberDocs([res.item]);
    return res.item;
  },

  async deleteResearch(id: string, workspaceId?: string): Promise<void> {
    const docId = assertValidId(id, "Research ID");
    await apiDelete(`/research/${docId}`, {
      workspaceId: resolveWorkspaceId(docId, workspaceId),
    });
  },
};
