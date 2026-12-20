import * as React from "react";
import {
  Check,
  Copy,
  Eraser,
  History,
  MessageSquare,
  Pencil,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/context/WorkspaceContext";
import { aiService, AI_MODEL_OPTIONS } from "@/services/ai/aiService";
import { aiStudioStorage } from "@/services/aiStudioStorage";
import { formatRelativeTimestamp } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type {
  AIModelId,
  CopilotConversation,
  CopilotMessage,
} from "@/types/ai";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  Select,
  Skeleton,
  Textarea,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  toast,
} from "@/components/ui";
import { MockProviderBanner } from "@/components/ai/MockProviderBanner";
import { ProjectContextSelector } from "@/components/ai/ProjectContextSelector";

interface AICopilotPageProps {
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
}

export function AICopilotPage({
  initialPrompt,
  onConsumeInitialPrompt,
}: AICopilotPageProps) {
  const { activeWorkspace, projects, tasks } = useWorkspace();

  const [conversations, setConversations] = React.useState<
    CopilotConversation[]
  >([]);
  const [activeConversationId, setActiveConversationId] = React.useState<
    string | null
  >(null);
  const [isLoadingHistory, setIsLoadingHistory] = React.useState(true);

  const [promptInput, setPromptInput] = React.useState("");
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = React.useState<string | null>(
    null
  );
  const [selectedModel, setSelectedModel] = React.useState<AIModelId>(
    aiService.getSelectedModel()
  );

  // Mobile history drawer toggle
  const [showMobileHistory, setShowMobileHistory] = React.useState(false);

  // Rename / Delete / Clear dialogs
  const [renameTarget, setRenameTarget] =
    React.useState<CopilotConversation | null>(null);
  const [renameDraft, setRenameDraft] = React.useState("");
  const [renameError, setRenameError] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<CopilotConversation | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = React.useState(false);

  const messagesEndRef = React.useRef<HTMLDivElement | null>(null);

  const activeConversation = React.useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const attachedProject = React.useMemo(
    () =>
      activeConversation?.projectId
        ? projects.find((p) => p.id === activeConversation.projectId) ?? null
        : null,
    [activeConversation?.projectId, projects]
  );

  const suggestedPrompts = React.useMemo(() => {
    if (attachedProject) {
      return [
        `Summarize delivery risks for ${attachedProject.name}`,
        `Draft specification priorities for ${attachedProject.name}`,
        `Review open tasks and progress blockers`,
      ];
    }
    return [
      "Summarize delivery risks across active initiatives",
      "Draft an executive status update for this workspace",
      "Identify milestones due in the next 14 days",
    ];
  }, [attachedProject]);

  // Load workspace conversations
  React.useEffect(() => {
    let cancelled = false;
    setIsLoadingHistory(true);
    setErrorMessage(null);
    void aiStudioStorage
      .listConversations(activeWorkspace.id)
      .then((list) => {
        if (cancelled) return;
        setConversations(list);
        setActiveConversationId((prev) =>
          prev && list.some((c) => c.id === prev) ? prev : list[0]?.id ?? null
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Unable to load saved conversations."
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeWorkspace.id]);

  // Scroll to bottom when messages or typing state update
  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages.length, isGenerating]);

  const handleNewConversation = React.useCallback(async () => {
    try {
      const created = await aiStudioStorage.createConversation({
        workspaceId: activeWorkspace.id,
        projectId: projects[0]?.id ?? null,
      });
      setConversations((prev) => [created, ...prev]);
      setActiveConversationId(created.id);
      setShowMobileHistory(false);
      setErrorMessage(null);
      return created;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to create conversation.";
      setErrorMessage(message);
      toast({
        title: "Conversation creation failed",
        description: message,
        variant: "destructive",
      });
      return null;
    }
  }, [activeWorkspace.id, projects]);

  const sendMessageText = React.useCallback(
    async (rawText: string, targetConversation?: CopilotConversation | null) => {
      const text = rawText.trim();
      if (!text) {
        setErrorMessage("Enter a prompt before sending.");
        return;
      }

      setErrorMessage(null);
      try {
        let conv = targetConversation ?? activeConversation;
        if (!conv) {
          conv = await aiStudioStorage.createConversation({
            workspaceId: activeWorkspace.id,
            projectId: null,
          });
          setConversations((prev) => [conv!, ...prev]);
          setActiveConversationId(conv.id);
        }

        const convProject = conv.projectId
          ? projects.find((p) => p.id === conv!.projectId) ?? null
          : null;

        const userMessage: CopilotMessage = {
          id: `msg-${Date.now().toString(36)}-u`,
          role: "user",
          content: text,
          timestamp: new Date().toISOString(),
          projectContextName: convProject?.name,
        };

        const afterUser = await aiStudioStorage.appendMessages(
          conv.id,
          [userMessage],
          text
        );
        setConversations((prev) =>
          prev.map((c) => (c.id === afterUser.id ? afterUser : c))
        );
        setPromptInput("");
        setIsGenerating(true);

        const result = await aiService.sendCopilotPrompt({
          prompt: text,
          history: afterUser.messages,
          workspaceName: activeWorkspace.name,
          project: convProject,
          tasks,
        });

        const assistantMessage: CopilotMessage = {
          id: `msg-${Date.now().toString(36)}-a`,
          role: "assistant",
          content: result.data,
          timestamp: result.generatedAt,
          isMockOutput: result.isMock,
          projectContextName: convProject?.name,
        };

        const afterAssistant = await aiStudioStorage.appendMessages(conv.id, [
          assistantMessage,
        ]);
        setConversations((prev) =>
          prev.map((c) => (c.id === afterAssistant.id ? afterAssistant : c))
        );
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Unable to send or save conversation message."
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [activeConversation, activeWorkspace.id, activeWorkspace.name, projects, tasks]
  );

  // Handle initialPrompt passed from Overview AI Copilot quick-access bar
  const consumedPromptRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!initialPrompt || isLoadingHistory) return;
    if (consumedPromptRef.current === initialPrompt) return;
    consumedPromptRef.current = initialPrompt;

    void (async () => {
      try {
        const fresh = await aiStudioStorage.createConversation({
          workspaceId: activeWorkspace.id,
          projectId: projects[0]?.id ?? null,
        });
        setConversations((prev) => [fresh, ...prev]);
        setActiveConversationId(fresh.id);
        onConsumeInitialPrompt?.();
        await sendMessageText(initialPrompt, fresh);
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Unable to start Copilot conversation."
        );
      }
    })();
  }, [
    initialPrompt,
    isLoadingHistory,
    activeWorkspace.id,
    projects,
    onConsumeInitialPrompt,
    sendMessageText,
  ]);

  const handleProjectChange = async (projectId: string | null) => {
    if (!activeConversation) return;
    try {
      const updated = await aiStudioStorage.setConversationProject(
        activeConversation.id,
        projectId
      );
      setConversations((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
    } catch (err) {
      toast({
        title: "Unable to update project context",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleModelChange = (nextModel: AIModelId) => {
    try {
      aiService.setSelectedModel(nextModel);
      setSelectedModel(nextModel);
    } catch (err) {
      toast({
        title: "Model not yet active",
        description:
          err instanceof Error
            ? err.message
            : "Backend proxy required for live OpenAI models.",
      });
    }
  };

  const handleCopyMessage = async (msg: CopilotMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement("textarea");
      textarea.value = msg.content;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedMessageId(msg.id);
    toast({
      title: "Copied response",
      description: "Assistant message copied to clipboard.",
    });
    setTimeout(() => {
      setCopiedMessageId((curr) => (curr === msg.id ? null : curr));
    }, 1800);
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    if (renameDraft.trim().length < 2) {
      setRenameError("Title must be at least 2 characters.");
      return;
    }
    try {
      const updated = await aiStudioStorage.renameConversation(
        renameTarget.id,
        renameDraft
      );
      setConversations((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
      setRenameTarget(null);
      toast({ title: "Conversation renamed", description: updated.title });
    } catch (err) {
      setRenameError(
        err instanceof Error ? err.message : "Unable to rename conversation."
      );
    }
  };

  const handleDeleteConversation = async () => {
    if (!deleteTarget) return;
    const removedTitle = deleteTarget.title;
    const removedId = deleteTarget.id;
    try {
      await aiStudioStorage.deleteConversation(removedId);
      setConversations((prev) => {
        const remaining = prev.filter((c) => c.id !== removedId);
        if (activeConversationId === removedId) {
          setActiveConversationId(remaining[0]?.id ?? null);
        }
        return remaining;
      });
      toast({ title: "Conversation deleted", description: removedTitle });
    } catch (err) {
      toast({
        title: "Unable to delete conversation",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleClearConversation = async () => {
    if (!activeConversation) return;
    try {
      const cleared = await aiStudioStorage.clearConversation(
        activeConversation.id
      );
      setConversations((prev) =>
        prev.map((c) => (c.id === cleared.id ? cleared : c))
      );
      toast({
        title: "Conversation cleared",
        description: "Message history has been reset for this thread.",
      });
    } catch (err) {
      toast({
        title: "Unable to clear conversation",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  const renderConversationList = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 pb-3">
        <span className="text-supporting font-semibold uppercase tracking-[0.06em] text-muted-foreground">
          Conversations
        </span>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void handleNewConversation()}
        >
          <Plus className="h-3.5 w-3.5" />
          New
        </Button>
      </div>

      {isLoadingHistory ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : conversations.length === 0 ? (
        <p className="rounded-md border border-dashed border-border p-4 text-center text-supporting text-muted-foreground">
          No saved conversations yet. Start a new thread below.
        </p>
      ) : (
        <ul className="space-y-1 overflow-y-auto pr-0.5 scrollbar-calm">
          {conversations.map((conv) => {
            const active = conv.id === activeConversationId;
            return (
              <li
                key={conv.id}
                className={cn(
                  "group flex items-center justify-between gap-1 rounded-md border px-2.5 py-2 transition-colors",
                  active
                    ? "border-accent/35 bg-accent/10"
                    : "border-transparent hover:border-border hover:bg-surface-secondary"
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveConversationId(conv.id);
                    setShowMobileHistory(false);
                    setErrorMessage(null);
                  }}
                  className="min-w-0 flex-1 text-left focus-visible:outline-none"
                >
                  <p className="truncate text-body font-medium text-foreground">
                    {conv.title}
                  </p>
                  <p className="text-supporting text-muted-foreground">
                    {conv.messages.length}{" "}
                    {conv.messages.length === 1 ? "msg" : "msgs"} ·{" "}
                    {formatRelativeTimestamp(conv.updatedAt)}
                  </p>
                </button>

                <div className="flex shrink-0 items-center gap-0.5 opacity-80 group-hover:opacity-100">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Rename conversation ${conv.title}`}
                        onClick={() => {
                          setRenameTarget(conv);
                          setRenameDraft(conv.title);
                          setRenameError(null);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Rename</TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete conversation ${conv.title}`}
                        onClick={() => setDeleteTarget(conv)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Delete</TooltipContent>
                  </Tooltip>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="accent">AI Studio</Badge>
            <span className="text-supporting text-muted-foreground">
              {activeWorkspace.name}
            </span>
          </div>
          <h1 className="text-page-heading text-foreground">AI Copilot</h1>
          <p className="text-body text-muted-foreground">
            Project-aware conversational synthesis grounded in your STRATIIFY
            initiatives.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowMobileHistory((prev) => !prev)}
            className="lg:hidden"
          >
            <History className="h-3.5 w-3.5" />
            History ({conversations.length})
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleNewConversation()}
          >
            <Plus className="h-3.5 w-3.5" />
            New Chat
          </Button>
        </div>
      </header>

      <MockProviderBanner />

      {/* Mobile Conversation History Panel */}
      {showMobileHistory && (
        <Card className="p-4 lg:hidden">{renderConversationList()}</Card>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Desktop Conversation History Sidebar */}
        <Card className="hidden p-4 lg:col-span-4 lg:block xl:col-span-3">
          {renderConversationList()}
        </Card>

        {/* Active Conversation Panel */}
        <Card className="flex min-h-[540px] flex-col lg:col-span-8 xl:col-span-9">
          {/* Context & Thread Controls */}
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
              <ProjectContextSelector
                projects={projects}
                selectedProjectId={activeConversation?.projectId ?? null}
                onSelectProject={(pid) => void handleProjectChange(pid)}
              />
              <Select
                label="Provider Model"
                aria-label="Select AI model"
                value={selectedModel}
                onChange={(e) =>
                  handleModelChange(e.target.value as AIModelId)
                }
                options={AI_MODEL_OPTIONS.map((m) => ({
                  value: m.id,
                  label: m.label,
                }))}
              />
            </div>

            {activeConversation && activeConversation.messages.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setClearConfirmOpen(true)}
                className="shrink-0 text-muted-foreground hover:text-foreground"
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear Chat
              </Button>
            )}
          </div>

          {/* Messages Stream */}
          <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6 scrollbar-calm max-h-[480px]">
            {!activeConversation || activeConversation.messages.length === 0 ? (
              <div className="flex h-full flex-col justify-center py-6">
                <EmptyState
                  icon={<MessageSquare className="h-5 w-5" />}
                  title={
                    attachedProject
                      ? `Ask about ${attachedProject.name}`
                      : "Start a product conversation"
                  }
                  description="Select a suggested prompt below or ask a question about project risks, specifications, or milestones."
                  className="border-none bg-transparent py-6"
                />
                <div className="mx-auto flex max-w-2xl flex-wrap justify-center gap-2">
                  {suggestedPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isGenerating}
                      onClick={() => void sendMessageText(prompt)}
                      className="rounded-full border border-border bg-background px-3.5 py-1.5 text-supporting text-foreground transition-colors hover:border-accent/40 hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {activeConversation.messages.map((msg) => {
                  const isUser = msg.role === "user";
                  const isCopied = copiedMessageId === msg.id;

                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        "flex flex-col gap-1.5",
                        isUser ? "items-end" : "items-start"
                      )}
                    >
                      <div className="flex items-center gap-2 text-supporting text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {isUser ? "You" : "STRATIIFY Copilot"}
                        </span>
                        {!isUser && msg.isMockOutput && (
                          <Badge
                            variant="neutral"
                            className="px-1.5 py-0 text-[10px]"
                          >
                            Mock Output
                          </Badge>
                        )}
                        {msg.projectContextName && (
                          <span className="hidden sm:inline">
                            · {msg.projectContextName}
                          </span>
                        )}
                        <span>· {formatRelativeTimestamp(msg.timestamp)}</span>
                      </div>

                      <div
                        className={cn(
                          "relative max-w-3xl rounded-lg border px-4 py-3 text-body",
                          isUser
                            ? "border-accent/25 bg-accent/10 text-foreground"
                            : "border-border bg-background text-foreground"
                        )}
                      >
                        <pre className="whitespace-pre-wrap font-sans leading-relaxed">
                          {msg.content}
                        </pre>

                        {!isUser && (
                          <div className="mt-2.5 flex justify-end border-t border-border/60 pt-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label="Copy assistant response"
                              onClick={() => void handleCopyMessage(msg)}
                              className="h-7 px-2 text-supporting text-muted-foreground hover:text-foreground"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-success" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Typing Indicator */}
                {isGenerating && (
                  <div
                    role="status"
                    aria-label="Assistant is composing a response"
                    className="flex flex-col items-start gap-1.5"
                  >
                    <div className="flex items-center gap-2 text-supporting text-muted-foreground">
                      <Sparkles className="h-3.5 w-3.5 text-accent" />
                      <span className="font-medium text-foreground">
                        STRATIIFY Copilot
                      </span>
                      <span>is synthesizing...</span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-4 py-3">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent [animation-delay:150ms]" />
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent [animation-delay:300ms]" />
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          {/* Composer */}
          <div className="border-t border-border p-4">
            {errorMessage && (
              <div
                role="alert"
                className="mb-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-supporting text-destructive"
              >
                {errorMessage}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessageText(promptInput);
              }}
              className="flex flex-col gap-2.5 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <Textarea
                  aria-label="Message AI Copilot"
                  placeholder={
                    attachedProject
                      ? `Ask about "${attachedProject.name}"... (Enter to send, Shift+Enter for new line)`
                      : "Ask STRATIIFY Copilot... (Enter to send, Shift+Enter for new line)"
                  }
                  value={promptInput}
                  onChange={(e) => {
                    setPromptInput(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessageText(promptInput);
                    }
                  }}
                  disabled={isGenerating}
                  className="min-h-[64px] resize-none"
                />
              </div>
              <Button
                type="submit"
                disabled={isGenerating}
                className="shrink-0 sm:h-10"
              >
                <Send className="h-4 w-4" />
                {isGenerating ? "Sending..." : "Send"}
              </Button>
            </form>
          </div>
        </Card>
      </div>

      {/* Rename Conversation Modal */}
      <Modal
        open={Boolean(renameTarget)}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null);
        }}
      >
        <ModalContent className="max-w-md">
          <ModalHeader>
            <ModalTitle>Rename Conversation</ModalTitle>
            <ModalDescription>
              Give this thread a clear title for future reference.
            </ModalDescription>
          </ModalHeader>
          <form onSubmit={(e) => void handleRenameSubmit(e)} className="mt-4 space-y-4">
            <Input
              label="Conversation Title"
              value={renameDraft}
              onChange={(e) => {
                setRenameDraft(e.target.value);
                if (renameError) setRenameError(null);
              }}
              error={renameError ?? undefined}
              required
            />
            <ModalFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenameTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Title</Button>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>

      {/* Delete Conversation Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete conversation?"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}" and its message history?`
            : ""
        }
        confirmLabel="Delete"
        onConfirm={handleDeleteConversation}
      />

      {/* Clear Conversation Confirmation */}
      <ConfirmDialog
        open={clearConfirmOpen}
        onOpenChange={setClearConfirmOpen}
        title="Clear conversation messages?"
        description="This removes all messages in the current thread while keeping the conversation open."
        confirmLabel="Clear Messages"
        onConfirm={handleClearConversation}
      />
    </div>
  );
}

