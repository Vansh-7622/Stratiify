import * as React from "react";
import { Compass, Pencil, Save, Sparkles, Trash2 } from "lucide-react";
import { useWorkspace } from "@/context/WorkspaceContext";
import { aiService } from "@/services/ai/aiService";
import { aiStudioStorage } from "@/services/aiStudioStorage";
import { formatRelativeTimestamp } from "@/lib/formatters";
import type {
  GeneratedStrategy,
  SavedStrategyDocument,
  StrategyInput,
} from "@/types/ai";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  Input,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "@/components/ui";
import { MockProviderBanner } from "@/components/ai/MockProviderBanner";
import { ProjectContextSelector } from "@/components/ai/ProjectContextSelector";

interface StrategyFormErrors {
  productName?: string;
  targetSegment?: string;
  primaryGoal?: string;
}

const EMPTY_INPUT: StrategyInput = {
  projectId: null,
  productName: "",
  targetSegment: "",
  primaryGoal: "",
  competitors: "",
  differentiator: "",
};

export function StrategyStudioPage() {
  const { activeWorkspace, projects, tasks } = useWorkspace();

  const [input, setInput] = React.useState<StrategyInput>(EMPTY_INPUT);
  const [errors, setErrors] = React.useState<StrategyFormErrors>({});
  const [generated, setGenerated] = React.useState<GeneratedStrategy | null>(
    null
  );
  const [activeDocId, setActiveDocId] = React.useState<string | null>(null);
  const [isEditing, setIsEditing] = React.useState(false);
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [errorBanner, setErrorBanner] = React.useState<string | null>(null);

  const [savedDocs, setSavedDocs] = React.useState<SavedStrategyDocument[]>([]);
  const [deleteTarget, setDeleteTarget] =
    React.useState<SavedStrategyDocument | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    void aiStudioStorage
      .listStrategies(activeWorkspace.id)
      .then((list) => {
        if (!cancelled) setSavedDocs(list);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorBanner(
            err instanceof Error
              ? err.message
              : "Unable to load saved strategy documents."
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeWorkspace.id]);

  const selectedProject = React.useMemo(
    () =>
      input.projectId
        ? projects.find((p) => p.id === input.projectId) ?? null
        : null,
    [input.projectId, projects]
  );

  const handleProjectSelect = (projectId: string | null) => {
    const proj = projectId
      ? projects.find((p) => p.id === projectId) ?? null
      : null;
    setInput((prev) => ({
      ...prev,
      projectId,
      productName: prev.productName || proj?.name || "",
      primaryGoal: prev.primaryGoal || proj?.description || "",
    }));
  };

  const validate = (): StrategyFormErrors => {
    const next: StrategyFormErrors = {};
    if (input.productName.trim().length < 2) {
      next.productName = "Enter a product or initiative name.";
    }
    if (input.targetSegment.trim().length < 2) {
      next.targetSegment = "Specify the target market or buyer segment.";
    }
    if (input.primaryGoal.trim().length < 5) {
      next.primaryGoal = "Describe the primary strategic goal.";
    }
    return next;
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsGenerating(true);
    setErrorBanner(null);
    setIsEditing(false);
    try {
      const result = await aiService.generateStrategy({
        input: {
          ...input,
          differentiator:
            input.differentiator.trim() ||
            "unifies discovery, specifications, and delivery alignment",
        },
        project: selectedProject,
        tasks,
      });
      setGenerated(result.data);
      setActiveDocId(null);
      toast({
        title: "Strategy templates generated",
        description: "Sample positioning, SWOT, and competitor template ready.",
        variant: "accent",
      });
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Unable to generate strategy."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!generated) return;
    setIsSaving(true);
    try {
      const saved = await aiStudioStorage.saveStrategy({
        id: activeDocId ?? undefined,
        workspaceId: activeWorkspace.id,
        projectId: input.projectId,
        title: `${input.productName.trim()} Strategy`,
        inputs: input,
        content: generated,
      });
      setActiveDocId(saved.id);
      setIsEditing(false);
      setSavedDocs((prev) => {
        const exists = prev.some((d) => d.id === saved.id);
        return exists
          ? prev.map((d) => (d.id === saved.id ? saved : d))
          : [saved, ...prev];
      });
      toast({
        title: "Strategy saved",
        description: `"${saved.title}" stored in ${activeWorkspace.name}.`,
        variant: "accent",
      });
    } catch (err) {
      toast({
        title: "Unable to save strategy",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSaved = async () => {
    if (!deleteTarget) return;
    try {
      await aiStudioStorage.deleteStrategy(deleteTarget.id);
      setSavedDocs((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      if (activeDocId === deleteTarget.id) setActiveDocId(null);
      toast({ title: "Strategy deleted", description: deleteTarget.title });
    } catch (err) {
      toast({
        title: "Unable to delete strategy",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1.5 border-b border-border pb-5">
        <div className="flex items-center gap-2">
          <Badge variant="accent">AI Studio</Badge>
          <span className="text-supporting text-muted-foreground">
            {activeWorkspace.name}
          </span>
        </div>
        <h1 className="text-page-heading text-foreground">Strategy Studio</h1>
        <p className="text-body text-muted-foreground">
          Build positioning statements, value propositions, SWOT matrices, and
          competitor analysis templates.
        </p>
      </header>

      <MockProviderBanner note="All strategy frameworks below are clearly labelled sample outputs from MockAIProvider. Replace template placeholders with verified market data." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Strategy Inputs</CardTitle>
              <CardDescription>
                Anchor strategic positioning on a workspace project or new bet.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => void handleGenerate(e)}
                noValidate
                className="space-y-4"
              >
                {errorBanner && (
                  <div
                    role="alert"
                    className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-supporting text-destructive"
                  >
                    {errorBanner}
                  </div>
                )}

                <ProjectContextSelector
                  projects={projects}
                  selectedProjectId={input.projectId}
                  onSelectProject={handleProjectSelect}
                />

                <Input
                  label="Product / Initiative Name"
                  placeholder="e.g., STRATIIFY Enterprise Governance"
                  value={input.productName}
                  onChange={(e) => {
                    setInput((p) => ({ ...p, productName: e.target.value }));
                    if (errors.productName) {
                      setErrors((er) => ({ ...er, productName: undefined }));
                    }
                  }}
                  error={errors.productName}
                  required
                />

                <Input
                  label="Target Segment"
                  placeholder="e.g., B2B SaaS Product Organizations (200+ seats)"
                  value={input.targetSegment}
                  onChange={(e) => {
                    setInput((p) => ({ ...p, targetSegment: e.target.value }));
                    if (errors.targetSegment) {
                      setErrors((er) => ({ ...er, targetSegment: undefined }));
                    }
                  }}
                  error={errors.targetSegment}
                  required
                />

                <Textarea
                  label="Primary Strategic Goal"
                  placeholder="e.g., Increase enterprise multi-team expansion by 25% in H1"
                  value={input.primaryGoal}
                  onChange={(e) => {
                    setInput((p) => ({ ...p, primaryGoal: e.target.value }));
                    if (errors.primaryGoal) {
                      setErrors((er) => ({ ...er, primaryGoal: undefined }));
                    }
                  }}
                  error={errors.primaryGoal}
                  required
                />

                <Input
                  label="Core Differentiator"
                  placeholder="e.g., connects live project execution directly to AI specs"
                  value={input.differentiator}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, differentiator: e.target.value }))
                  }
                />

                <Input
                  label="Key Alternatives / Competitors (Optional)"
                  placeholder="e.g., Productboard, Jira Product Discovery, Notion"
                  value={input.competitors}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, competitors: e.target.value }))
                  }
                />

                <Button
                  type="submit"
                  disabled={isGenerating}
                  className="w-full"
                >
                  <Sparkles className="h-4 w-4" />
                  {isGenerating
                    ? "Synthesizing Strategy..."
                    : "Generate Strategy Workspace"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Saved Strategies ({savedDocs.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {savedDocs.length === 0 ? (
                <p className="text-body text-muted-foreground">
                  No saved strategy briefs yet.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {savedDocs.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDocId(doc.id);
                          setInput(doc.inputs);
                          setGenerated(doc.content);
                          setIsEditing(false);
                        }}
                        className="min-w-0 flex-1 text-left focus-visible:outline-none"
                      >
                        <p className="truncate text-body font-medium text-foreground hover:text-accent">
                          {doc.title}
                        </p>
                        <p className="text-supporting text-muted-foreground">
                          Updated {formatRelativeTimestamp(doc.updatedAt)}
                        </p>
                      </button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete strategy ${doc.title}`}
                        onClick={() => setDeleteTarget(doc)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-7">
          {isGenerating ? (
            <Card>
              <CardContent className="space-y-4 p-6">
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
          ) : !generated ? (
            <EmptyState
              icon={<Compass className="h-5 w-5" />}
              title="Strategy workspace ready"
              description="Enter your product positioning inputs on the left to generate positioning, value proposition, goals, SWOT, and competitor templates."
            />
          ) : (
            <Card>
              <CardHeader className="flex flex-col gap-3 border-b border-border sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral">Sample Output · Mock AI</Badge>
                    {activeDocId && <Badge variant="success">Saved</Badge>}
                  </div>
                  <CardTitle>{input.productName || "Product Strategy"}</CardTitle>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditing((p) => !p)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {isEditing ? "Preview" : "Edit"}
                  </Button>
                  <Button
                    size="sm"
                    disabled={isSaving}
                    onClick={() => void handleSave()}
                  >
                    <Save className="h-3.5 w-3.5" />
                    {isSaving ? "Saving..." : "Save Strategy"}
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="p-5 sm:p-6">
                <Tabs defaultValue="positioning">
                  <TabsList variant="underline" className="w-full overflow-x-auto">
                    <TabsTrigger value="positioning" variant="underline">
                      Positioning & Value
                    </TabsTrigger>
                    <TabsTrigger value="goals" variant="underline">
                      Goals & Summary
                    </TabsTrigger>
                    <TabsTrigger value="swot" variant="underline">
                      SWOT Analysis
                    </TabsTrigger>
                    <TabsTrigger value="competitors" variant="underline">
                      Competitor Template
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="positioning" className="mt-5 space-y-5">
                    <div className="space-y-2">
                      <h2 className="text-component-heading text-foreground">
                        Product Positioning
                      </h2>
                      {isEditing ? (
                        <Textarea
                          value={generated.positioning}
                          onChange={(e) =>
                            setGenerated((g) =>
                              g ? { ...g, positioning: e.target.value } : g
                            )
                          }
                        />
                      ) : (
                        <pre className="whitespace-pre-wrap font-sans text-body text-foreground/90 leading-relaxed">
                          {generated.positioning}
                        </pre>
                      )}
                    </div>
                    <div className="space-y-2 border-t border-border pt-4">
                      <h2 className="text-component-heading text-foreground">
                        Value Proposition
                      </h2>
                      {isEditing ? (
                        <Textarea
                          value={generated.valueProposition}
                          onChange={(e) =>
                            setGenerated((g) =>
                              g ? { ...g, valueProposition: e.target.value } : g
                            )
                          }
                        />
                      ) : (
                        <pre className="whitespace-pre-wrap font-sans text-body text-foreground/90 leading-relaxed">
                          {generated.valueProposition}
                        </pre>
                      )}
                    </div>
                  </TabsContent>

                  <TabsContent value="goals" className="mt-5 space-y-5">
                    <div className="space-y-2">
                      <h2 className="text-component-heading text-foreground">
                        Product Goals
                      </h2>
                      {isEditing ? (
                        <Textarea
                          value={generated.productGoals}
                          onChange={(e) =>
                            setGenerated((g) =>
                              g ? { ...g, productGoals: e.target.value } : g
                            )
                          }
                        />
                      ) : (
                        <pre className="whitespace-pre-wrap font-sans text-body text-foreground/90 leading-relaxed">
                          {generated.productGoals}
                        </pre>
                      )}
                    </div>
                    <div className="space-y-2 border-t border-border pt-4">
                      <h2 className="text-component-heading text-foreground">
                        Strategy Summary
                      </h2>
                      {isEditing ? (
                        <Textarea
                          value={generated.strategySummary}
                          onChange={(e) =>
                            setGenerated((g) =>
                              g ? { ...g, strategySummary: e.target.value } : g
                            )
                          }
                        />
                      ) : (
                        <pre className="whitespace-pre-wrap font-sans text-body text-foreground/90 leading-relaxed">
                          {generated.strategySummary}
                        </pre>
                      )}
                    </div>
                  </TabsContent>

                  <TabsContent value="swot" className="mt-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {(
                        [
                          ["strengths", "Strengths"],
                          ["weaknesses", "Weaknesses"],
                          ["opportunities", "Opportunities"],
                          ["threats", "Threats"],
                        ] as const
                      ).map(([field, title]) => (
                        <div
                          key={field}
                          className="rounded-lg border border-border bg-background p-4 space-y-2"
                        >
                          <h3 className="text-component-heading text-foreground">
                            {title}
                          </h3>
                          {isEditing ? (
                            <Textarea
                              value={generated.swotAnalysis[field]}
                              onChange={(e) =>
                                setGenerated((g) =>
                                  g
                                    ? {
                                        ...g,
                                        swotAnalysis: {
                                          ...g.swotAnalysis,
                                          [field]: e.target.value,
                                        },
                                      }
                                    : g
                                )
                              }
                            />
                          ) : (
                            <p className="text-body text-foreground/90 leading-relaxed">
                              {generated.swotAnalysis[field]}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </TabsContent>

                  <TabsContent value="competitors" className="mt-5 space-y-2">
                    <h2 className="text-component-heading text-foreground">
                      Competitor Analysis Template
                    </h2>
                    {isEditing ? (
                      <Textarea
                        value={generated.competitorAnalysisTemplate}
                        onChange={(e) =>
                          setGenerated((g) =>
                            g
                              ? {
                                  ...g,
                                  competitorAnalysisTemplate: e.target.value,
                                }
                              : g
                          )
                        }
                        className="min-h-[160px]"
                      />
                    ) : (
                      <pre className="whitespace-pre-wrap font-sans text-body text-foreground/90 leading-relaxed">
                        {generated.competitorAnalysisTemplate}
                      </pre>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete saved strategy?"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}"?`
            : ""
        }
        confirmLabel="Delete"
        onConfirm={handleDeleteSaved}
      />
    </div>
  );
}

