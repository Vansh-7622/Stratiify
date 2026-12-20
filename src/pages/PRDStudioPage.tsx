import * as React from "react";
import {
  Check,
  Copy,
  FileText,
  Pencil,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/context/WorkspaceContext";
import { aiService } from "@/services/ai/aiService";
import { aiStudioStorage } from "@/services/aiStudioStorage";
import { formatRelativeTimestamp } from "@/lib/formatters";
import type { GeneratedPRD, PRDInput, SavedPRDDocument } from "@/types/ai";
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
  Textarea,
  toast,
} from "@/components/ui";
import { MockProviderBanner } from "@/components/ai/MockProviderBanner";
import { ProjectContextSelector } from "@/components/ai/ProjectContextSelector";

interface PRDFormErrors {
  productIdea?: string;
  problemStatement?: string;
  targetAudience?: string;
  productGoals?: string;
}

const EMPTY_INPUT: PRDInput = {
  projectId: null,
  productIdea: "",
  problemStatement: "",
  targetAudience: "",
  productGoals: "",
  keyFeatures: "",
};

const PRD_SECTION_FIELDS: { key: keyof Omit<GeneratedPRD, "title">; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "problemStatement", label: "Problem Statement" },
  { key: "objectives", label: "Objectives" },
  { key: "targetUsers", label: "Target Users" },
  { key: "userStories", label: "User Stories" },
  { key: "functionalRequirements", label: "Functional Requirements" },
  { key: "nonFunctionalRequirements", label: "Non-Functional Requirements" },
  { key: "acceptanceCriteria", label: "Acceptance Criteria" },
  { key: "successMetrics", label: "Success Metrics" },
];

export function PRDStudioPage() {
  const { activeWorkspace, projects, tasks } = useWorkspace();

  const [input, setInput] = React.useState<PRDInput>(EMPTY_INPUT);
  const [errors, setErrors] = React.useState<PRDFormErrors>({});
  const [generatedPRD, setGeneratedPRD] = React.useState<GeneratedPRD | null>(
    null
  );
  const [activeDocId, setActiveDocId] = React.useState<string | null>(null);
  const [isEditing, setIsEditing] = React.useState(false);
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [generateError, setGenerateError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  const [savedPRDs, setSavedPRDs] = React.useState<SavedPRDDocument[]>([]);
  const [deleteTarget, setDeleteTarget] =
    React.useState<SavedPRDDocument | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    void aiStudioStorage
      .listPRDs(activeWorkspace.id)
      .then((list) => {
        if (!cancelled) setSavedPRDs(list);
      })
      .catch((err) => {
        if (!cancelled) {
          setGenerateError(
            err instanceof Error ? err.message : "Unable to load saved PRDs."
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
      productIdea: prev.productIdea || proj?.name || "",
      problemStatement: prev.problemStatement || proj?.description || "",
      productGoals: prev.productGoals || proj?.overview || "",
    }));
  };

  const validate = (): PRDFormErrors => {
    const next: PRDFormErrors = {};
    if (input.productIdea.trim().length < 3) {
      next.productIdea = "Enter a product idea (at least 3 characters).";
    }
    if (input.problemStatement.trim().length < 5) {
      next.problemStatement = "Describe the problem statement.";
    }
    if (input.targetAudience.trim().length < 2) {
      next.targetAudience = "Specify the target audience.";
    }
    if (input.productGoals.trim().length < 5) {
      next.productGoals = "Outline at least one measurable goal.";
    }
    return next;
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsGenerating(true);
    setGenerateError(null);
    setIsEditing(false);
    try {
      const result = await aiService.generatePRD({
        input,
        project: selectedProject,
        tasks,
      });
      setGeneratedPRD(result.data);
      setActiveDocId(null);
      toast({
        title: "PRD draft generated",
        description: "Review, edit sections, or save to your workspace library.",
        variant: "accent",
      });
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : "Failed to generate PRD."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!generatedPRD) return;
    setIsSaving(true);
    try {
      const saved = await aiStudioStorage.savePRD({
        id: activeDocId ?? undefined,
        workspaceId: activeWorkspace.id,
        projectId: input.projectId,
        title: generatedPRD.title,
        inputs: input,
        content: generatedPRD,
      });
      setActiveDocId(saved.id);
      setIsEditing(false);
      setSavedPRDs((prev) => {
        const exists = prev.some((d) => d.id === saved.id);
        return exists
          ? prev.map((d) => (d.id === saved.id ? saved : d))
          : [saved, ...prev];
      });
      toast({
        title: "PRD saved",
        description: `"${saved.title}" stored in ${activeWorkspace.name}.`,
        variant: "accent",
      });
    } catch (err) {
      toast({
        title: "Unable to save PRD",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyPRD = async () => {
    if (!generatedPRD) return;
    const markdown = [
      `# ${generatedPRD.title}`,
      "",
      ...PRD_SECTION_FIELDS.flatMap((section) => [
        `## ${section.label}`,
        generatedPRD[section.key],
        "",
      ]),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(markdown);
    } catch {
      const el = document.createElement("textarea");
      el.value = markdown;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(true);
    toast({ title: "PRD copied", description: "Formatted Markdown copied." });
    setTimeout(() => setCopied(false), 1800);
  };

  const handleOpenSaved = (doc: SavedPRDDocument) => {
    setActiveDocId(doc.id);
    setInput(doc.inputs);
    setGeneratedPRD(doc.content);
    setIsEditing(false);
    setErrors({});
  };

  const handleDeleteSaved = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    const title = deleteTarget.title;
    try {
      await aiStudioStorage.deletePRD(id);
      setSavedPRDs((prev) => prev.filter((d) => d.id !== id));
      if (activeDocId === id) {
        setActiveDocId(null);
      }
      toast({ title: "PRD deleted", description: title });
    } catch (err) {
      toast({
        title: "Unable to delete PRD",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="space-y-1.5 border-b border-border pb-5">
        <div className="flex items-center gap-2">
          <Badge variant="accent">AI Studio</Badge>
          <span className="text-supporting text-muted-foreground">
            {activeWorkspace.name}
          </span>
        </div>
        <h1 className="text-page-heading text-foreground">PRD Studio</h1>
        <p className="text-body text-muted-foreground">
          Generate, refine, and save structured Product Requirements Documents
          with optional project context.
        </p>
      </header>

      <MockProviderBanner note="PRD drafts are structured sample templates generated locally by MockAIProvider. Review and edit before sharing." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Input Form + Saved PRDs */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>PRD Brief Inputs</CardTitle>
              <CardDescription>
                Define the core product framing to synthesize a 9-section PRD.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => void handleGenerate(e)}
                noValidate
                className="space-y-4"
              >
                {generateError && (
                  <div
                    role="alert"
                    className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-supporting text-destructive"
                  >
                    {generateError}
                  </div>
                )}

                <ProjectContextSelector
                  projects={projects}
                  selectedProjectId={input.projectId}
                  onSelectProject={handleProjectSelect}
                />

                <Input
                  label="Product Idea"
                  placeholder="e.g., Automated Usage Quota Alerts"
                  value={input.productIdea}
                  onChange={(e) => {
                    setInput((p) => ({ ...p, productIdea: e.target.value }));
                    if (errors.productIdea) {
                      setErrors((er) => ({ ...er, productIdea: undefined }));
                    }
                  }}
                  error={errors.productIdea}
                  required
                />

                <Textarea
                  label="Problem Statement"
                  placeholder="What customer friction or business bottleneck does this solve?"
                  value={input.problemStatement}
                  onChange={(e) => {
                    setInput((p) => ({
                      ...p,
                      problemStatement: e.target.value,
                    }));
                    if (errors.problemStatement) {
                      setErrors((er) => ({
                        ...er,
                        problemStatement: undefined,
                      }));
                    }
                  }}
                  error={errors.problemStatement}
                  required
                />

                <Input
                  label="Target Audience"
                  placeholder="e.g., Enterprise Finance & Product Ops Leads"
                  value={input.targetAudience}
                  onChange={(e) => {
                    setInput((p) => ({ ...p, targetAudience: e.target.value }));
                    if (errors.targetAudience) {
                      setErrors((er) => ({ ...er, targetAudience: undefined }));
                    }
                  }}
                  error={errors.targetAudience}
                  required
                />

                <Textarea
                  label="Product Goals"
                  placeholder="Measurable outcomes, adoption targets, or operational goals..."
                  value={input.productGoals}
                  onChange={(e) => {
                    setInput((p) => ({ ...p, productGoals: e.target.value }));
                    if (errors.productGoals) {
                      setErrors((er) => ({ ...er, productGoals: undefined }));
                    }
                  }}
                  error={errors.productGoals}
                  required
                />

                <Textarea
                  label="Key Features (Comma or line separated)"
                  placeholder="Threshold rules, Webhook notifications, Invoice preview reconciliation"
                  value={input.keyFeatures}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, keyFeatures: e.target.value }))
                  }
                />

                <Button
                  type="submit"
                  disabled={isGenerating}
                  className="w-full"
                >
                  <Sparkles className="h-4 w-4" />
                  {isGenerating ? "Generating PRD..." : "Generate PRD"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Saved PRDs */}
          <Card>
            <CardHeader>
              <CardTitle>Saved PRDs ({savedPRDs.length})</CardTitle>
              <CardDescription>
                Persisted locally in this workspace.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {savedPRDs.length === 0 ? (
                <p className="text-body text-muted-foreground">
                  No saved PRDs yet. Generate a draft and click Save Document.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {savedPRDs.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenSaved(doc)}
                        className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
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
                        aria-label={`Delete saved PRD ${doc.title}`}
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

        {/* Right: Structured Document Output & Editor */}
        <div className="lg:col-span-7">
          {isGenerating ? (
            <Card>
              <CardContent className="space-y-4 p-6">
                <Skeleton className="h-7 w-2/3" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          ) : !generatedPRD ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No PRD generated yet"
              description="Fill out the PRD brief inputs on the left—or attach an existing STRATIIFY project—and click Generate PRD."
            />
          ) : (
            <Card>
              <CardHeader className="flex flex-col gap-3 border-b border-border sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="neutral">Sample PRD · Mock Output</Badge>
                    {activeDocId && <Badge variant="success">Saved</Badge>}
                  </div>
                  {isEditing ? (
                    <Input
                      aria-label="PRD Document Title"
                      value={generatedPRD.title}
                      onChange={(e) =>
                        setGeneratedPRD((prev) =>
                          prev ? { ...prev, title: e.target.value } : prev
                        )
                      }
                      className="mt-2 font-semibold"
                    />
                  ) : (
                    <CardTitle className="text-section-heading pt-1">
                      {generatedPRD.title}
                    </CardTitle>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCopyPRD()}
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-success" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditing((prev) => !prev)}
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
                    {isSaving ? "Saving..." : "Save PRD"}
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="divide-y divide-border p-5 sm:p-6">
                {PRD_SECTION_FIELDS.map((section) => (
                  <section
                    key={section.key}
                    className="py-4 first:pt-0 last:pb-0 space-y-2"
                  >
                    <h2 className="text-component-heading text-foreground">
                      {section.label}
                    </h2>
                    {isEditing ? (
                      <Textarea
                        aria-label={`Edit ${section.label}`}
                        value={generatedPRD[section.key]}
                        onChange={(e) =>
                          setGeneratedPRD((prev) =>
                            prev
                              ? { ...prev, [section.key]: e.target.value }
                              : prev
                          )
                        }
                        className="min-h-[96px]"
                      />
                    ) : (
                      <pre className="whitespace-pre-wrap font-sans text-body text-foreground/90 leading-relaxed">
                        {generatedPRD[section.key]}
                      </pre>
                    )}
                  </section>
                ))}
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
        title="Delete saved PRD?"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}" from your saved PRDs?`
            : ""
        }
        confirmLabel="Delete PRD"
        onConfirm={handleDeleteSaved}
      />
    </div>
  );
}

