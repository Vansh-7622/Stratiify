import * as React from "react";
import { BookOpen, Pencil, Save, Sparkles, Trash2 } from "lucide-react";
import { useWorkspace } from "@/context/WorkspaceContext";
import { aiService } from "@/services/ai/aiService";
import { aiStudioStorage } from "@/services/aiStudioStorage";
import { formatRelativeTimestamp } from "@/lib/formatters";
import type {
  GeneratedResearch,
  ResearchInput,
  SavedResearchDocument,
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

interface ResearchFormErrors {
  researchTopic?: string;
  targetPersona?: string;
  coreHypotheses?: string;
}

const EMPTY_INPUT: ResearchInput = {
  projectId: null,
  researchTopic: "",
  targetPersona: "",
  coreHypotheses: "",
  competitorFocus: "",
};

export function ResearchStudioPage() {
  const { activeWorkspace, projects, tasks } = useWorkspace();

  const [input, setInput] = React.useState<ResearchInput>(EMPTY_INPUT);
  const [errors, setErrors] = React.useState<ResearchFormErrors>({});
  const [generated, setGenerated] = React.useState<GeneratedResearch | null>(
    null
  );
  const [activeDocId, setActiveDocId] = React.useState<string | null>(null);
  const [isEditing, setIsEditing] = React.useState(false);
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [errorBanner, setErrorBanner] = React.useState<string | null>(null);

  const [savedDocs, setSavedDocs] = React.useState<SavedResearchDocument[]>([]);
  const [deleteTarget, setDeleteTarget] =
    React.useState<SavedResearchDocument | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    void aiStudioStorage
      .listResearches(activeWorkspace.id)
      .then((list) => {
        if (!cancelled) setSavedDocs(list);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorBanner(
            err instanceof Error
              ? err.message
              : "Unable to load saved research documents."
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
      researchTopic: prev.researchTopic || proj?.name || "",
      coreHypotheses: prev.coreHypotheses || proj?.description || "",
    }));
  };

  const validate = (): ResearchFormErrors => {
    const next: ResearchFormErrors = {};
    if (input.researchTopic.trim().length < 3) {
      next.researchTopic = "Enter a research topic (at least 3 characters).";
    }
    if (input.targetPersona.trim().length < 2) {
      next.targetPersona = "Specify the target customer persona.";
    }
    if (input.coreHypotheses.trim().length < 5) {
      next.coreHypotheses = "Describe at least one hypothesis to validate.";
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
      const result = await aiService.generateResearch({
        input,
        project: selectedProject,
        tasks,
      });
      setGenerated(result.data);
      setActiveDocId(null);
      toast({
        title: "Research templates generated",
        description:
          "Persona, interview guide, and synthesis templates ready for validation.",
        variant: "accent",
      });
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Unable to generate research."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!generated) return;
    setIsSaving(true);
    try {
      const saved = await aiStudioStorage.saveResearch({
        id: activeDocId ?? undefined,
        workspaceId: activeWorkspace.id,
        projectId: input.projectId,
        title: `${input.researchTopic.trim()} Research`,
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
        title: "Research workspace saved",
        description: `"${saved.title}" stored in ${activeWorkspace.name}.`,
        variant: "accent",
      });
    } catch (err) {
      toast({
        title: "Unable to save research brief",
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
      await aiStudioStorage.deleteResearch(deleteTarget.id);
      setSavedDocs((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      if (activeDocId === deleteTarget.id) setActiveDocId(null);
      toast({ title: "Research brief deleted", description: deleteTarget.title });
    } catch (err) {
      toast({
        title: "Unable to delete research brief",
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
        <h1 className="text-page-heading text-foreground">Research Studio</h1>
        <p className="text-body text-muted-foreground">
          Generate customer persona templates, interview guides, pain-point
          hypotheses, and competitor research workspaces.
        </p>
      </header>

      <MockProviderBanner
        label="Unverified Research Templates"
        note="Outputs are structured discovery templates from MockAIProvider—not empirical customer findings or verified competitor claims."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Discovery Setup</CardTitle>
              <CardDescription>
                Frame what you are validating before conducting interviews.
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
                  label="Research Topic"
                  placeholder="e.g., Enterprise Billing Transparency"
                  value={input.researchTopic}
                  onChange={(e) => {
                    setInput((p) => ({ ...p, researchTopic: e.target.value }));
                    if (errors.researchTopic) {
                      setErrors((er) => ({ ...er, researchTopic: undefined }));
                    }
                  }}
                  error={errors.researchTopic}
                  required
                />

                <Input
                  label="Target Customer Persona"
                  placeholder="e.g., FinOps Director / VP of Engineering"
                  value={input.targetPersona}
                  onChange={(e) => {
                    setInput((p) => ({ ...p, targetPersona: e.target.value }));
                    if (errors.targetPersona) {
                      setErrors((er) => ({ ...er, targetPersona: undefined }));
                    }
                  }}
                  error={errors.targetPersona}
                  required
                />

                <Textarea
                  label="Core Hypotheses & Questions"
                  placeholder="What assumptions or pain points do you need to test?"
                  value={input.coreHypotheses}
                  onChange={(e) => {
                    setInput((p) => ({ ...p, coreHypotheses: e.target.value }));
                    if (errors.coreHypotheses) {
                      setErrors((er) => ({ ...er, coreHypotheses: undefined }));
                    }
                  }}
                  error={errors.coreHypotheses}
                  required
                />

                <Input
                  label="Competitor Research Focus (Optional)"
                  placeholder="e.g., Self-serve invoicing, usage alerting UX"
                  value={input.competitorFocus}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, competitorFocus: e.target.value }))
                  }
                />

                <Button
                  type="submit"
                  disabled={isGenerating}
                  className="w-full"
                >
                  <Sparkles className="h-4 w-4" />
                  {isGenerating
                    ? "Generating Templates..."
                    : "Generate Research Kit"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Saved Research Briefs ({savedDocs.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {savedDocs.length === 0 ? (
                <p className="text-body text-muted-foreground">
                  No saved research briefs yet.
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
                        aria-label={`Delete research brief ${doc.title}`}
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
              icon={<BookOpen className="h-5 w-5" />}
              title="Research workspace ready"
              description="Define your discovery topic and persona on the left to generate structured interview guides, persona templates, and competitor notes."
            />
          ) : (
            <Card>
              <CardHeader className="flex flex-col gap-3 border-b border-border sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral">Sample Template · Mock AI</Badge>
                    {activeDocId && <Badge variant="success">Saved</Badge>}
                  </div>
                  <CardTitle>
                    {input.researchTopic || "Research Brief"}
                  </CardTitle>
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
                    {isSaving ? "Saving..." : "Save Research"}
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="p-5 sm:p-6">
                <Tabs defaultValue="persona">
                  <TabsList variant="underline" className="w-full overflow-x-auto">
                    <TabsTrigger value="persona" variant="underline">
                      Persona
                    </TabsTrigger>
                    <TabsTrigger value="interviews" variant="underline">
                      Interview Questions
                    </TabsTrigger>
                    <TabsTrigger value="pain-points" variant="underline">
                      Pain Points & Summary
                    </TabsTrigger>
                    <TabsTrigger value="competitors" variant="underline">
                      Competitor Workspace
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="persona" className="mt-5 space-y-2">
                    <h2 className="text-component-heading text-foreground">
                      Customer Persona Template
                    </h2>
                    {isEditing ? (
                      <Textarea
                        value={generated.personaProfile}
                        onChange={(e) =>
                          setGenerated((g) =>
                            g ? { ...g, personaProfile: e.target.value } : g
                          )
                        }
                        className="min-h-[180px]"
                      />
                    ) : (
                      <pre className="whitespace-pre-wrap font-sans text-body text-foreground/90 leading-relaxed">
                        {generated.personaProfile}
                      </pre>
                    )}
                  </TabsContent>

                  <TabsContent value="interviews" className="mt-5 space-y-2">
                    <h2 className="text-component-heading text-foreground">
                      Interview Question Generator
                    </h2>
                    {isEditing ? (
                      <Textarea
                        value={generated.interviewQuestions}
                        onChange={(e) =>
                          setGenerated((g) =>
                            g ? { ...g, interviewQuestions: e.target.value } : g
                          )
                        }
                        className="min-h-[180px]"
                      />
                    ) : (
                      <pre className="whitespace-pre-wrap font-sans text-body text-foreground/90 leading-relaxed">
                        {generated.interviewQuestions}
                      </pre>
                    )}
                  </TabsContent>

                  <TabsContent value="pain-points" className="mt-5 space-y-5">
                    <div className="space-y-2">
                      <h2 className="text-component-heading text-foreground">
                        Pain-Point Analysis
                      </h2>
                      {isEditing ? (
                        <Textarea
                          value={generated.painPointAnalysis}
                          onChange={(e) =>
                            setGenerated((g) =>
                              g ? { ...g, painPointAnalysis: e.target.value } : g
                            )
                          }
                        />
                      ) : (
                        <pre className="whitespace-pre-wrap font-sans text-body text-foreground/90 leading-relaxed">
                          {generated.painPointAnalysis}
                        </pre>
                      )}
                    </div>
                    <div className="space-y-2 border-t border-border pt-4">
                      <h2 className="text-component-heading text-foreground">
                        Research Summary
                      </h2>
                      {isEditing ? (
                        <Textarea
                          value={generated.researchSummary}
                          onChange={(e) =>
                            setGenerated((g) =>
                              g ? { ...g, researchSummary: e.target.value } : g
                            )
                          }
                        />
                      ) : (
                        <pre className="whitespace-pre-wrap font-sans text-body text-foreground/90 leading-relaxed">
                          {generated.researchSummary}
                        </pre>
                      )}
                    </div>
                  </TabsContent>

                  <TabsContent value="competitors" className="mt-5 space-y-2">
                    <h2 className="text-component-heading text-foreground">
                      Competitor Research Workspace
                    </h2>
                    {isEditing ? (
                      <Textarea
                        value={generated.competitorWorkspace}
                        onChange={(e) =>
                          setGenerated((g) =>
                            g
                              ? { ...g, competitorWorkspace: e.target.value }
                              : g
                          )
                        }
                        className="min-h-[180px]"
                      />
                    ) : (
                      <pre className="whitespace-pre-wrap font-sans text-body text-foreground/90 leading-relaxed">
                        {generated.competitorWorkspace}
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
        title="Delete saved research?"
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

