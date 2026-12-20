import * as React from "react";
import {
  Info,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  calculateIceScore,
  calculateRiceScore,
  FEATURE_STATUS_META,
  PRIORITY_META,
} from "@/lib/formatters";
import type { Feature } from "@/types/workspace";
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
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
} from "@/components/ui";
import { FeatureFormModal } from "@/components/workspace/FeatureFormModal";

type ScoringFramework = "rice" | "ice";

interface PrioritizationPageProps {
  onOpenProject: (projectId: string) => void;
}

export function PrioritizationPage({ onOpenProject }: PrioritizationPageProps) {
  const {
    activeWorkspace,
    projects,
    features,
    releases,
    isLoading,
    createFeature,
    updateFeature,
    deleteFeature,
  } = useWorkspace();

  const [framework, setFramework] = React.useState<ScoringFramework>("rice");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [projectFilter, setProjectFilter] = React.useState("all");
  const [compareIds, setCompareIds] = React.useState<string[]>([]);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingFeature, setEditingFeature] = React.useState<Feature | null>(
    null
  );
  const [deletingFeature, setDeletingFeature] = React.useState<Feature | null>(
    null
  );

  const projectMap = React.useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );
  const releaseMap = React.useMemo(
    () => new Map(releases.map((r) => [r.id, r])),
    [releases]
  );

  const rankedFeatures = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = features.filter((f) => {
      if (projectFilter !== "all" && f.projectId !== projectFilter) return false;
      if (!q) return true;
      const projName = projectMap.get(f.projectId)?.name.toLowerCase() ?? "";
      return (
        f.title.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        projName.includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      const scoreA =
        framework === "rice"
          ? calculateRiceScore(a.rice)
          : calculateIceScore(a.ice);
      const scoreB =
        framework === "rice"
          ? calculateRiceScore(b.rice)
          : calculateIceScore(b.ice);
      return scoreB - scoreA;
    });
  }, [features, searchQuery, projectFilter, framework, projectMap]);

  const comparedFeatures = React.useMemo(
    () =>
      features.filter((f) => compareIds.includes(f.id)).slice(0, 3),
    [features, compareIds]
  );

  const toggleCompare = (featureId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(featureId)) {
        return prev.filter((id) => id !== featureId);
      }
      if (prev.length >= 3) {
        toast({
          title: "Comparison limit",
          description: "Select up to 3 features to compare side-by-side.",
        });
        return prev;
      }
      return [...prev, featureId];
    });
  };

  const handleInlineRiceChange = async (
    feature: Feature,
    field: keyof Feature["rice"],
    rawValue: string
  ) => {
    const numeric = Number(rawValue);
    if (Number.isNaN(numeric) || numeric <= 0) return;
    try {
      await updateFeature(feature.id, {
        rice: { ...feature.rice, [field]: numeric },
      });
    } catch (err) {
      toast({
        title: "Unable to update RICE score",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleInlineIceChange = async (
    feature: Feature,
    field: keyof Feature["ice"],
    rawValue: string
  ) => {
    const numeric = Number(rawValue);
    if (Number.isNaN(numeric) || numeric < 1 || numeric > 10) return;
    try {
      await updateFeature(feature.id, {
        ice: { ...feature.ice, [field]: numeric },
      });
    } catch (err) {
      toast({
        title: "Unable to update ICE score",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  // Matrix quadrants: High Impact (rice.impact >= 2) vs Low Effort (rice.effort <= 3.5)
  const quadrants = React.useMemo(() => {
    const quickWins: Feature[] = [];
    const bigBets: Feature[] = [];
    const fillIns: Feature[] = [];
    const lowPriority: Feature[] = [];

    for (const f of rankedFeatures) {
      const highImpact = f.rice.impact >= 2;
      const lowEffort = f.rice.effort <= 3.5;
      if (highImpact && lowEffort) quickWins.push(f);
      else if (highImpact && !lowEffort) bigBets.push(f);
      else if (!highImpact && lowEffort) fillIns.push(f);
      else lowPriority.push(f);
    }

    return [
      {
        title: "Quick Wins",
        subtitle: "High Impact · Low Effort",
        badgeVariant: "success" as const,
        items: quickWins,
      },
      {
        title: "Big Bets",
        subtitle: "High Impact · High Effort",
        badgeVariant: "accent" as const,
        items: bigBets,
      },
      {
        title: "Fill-Ins",
        subtitle: "Lower Impact · Low Effort",
        badgeVariant: "neutral" as const,
        items: fillIns,
      },
      {
        title: "Reconsider",
        subtitle: "Lower Impact · High Effort",
        badgeVariant: "outline" as const,
        items: lowPriority,
      },
    ];
  }, [rankedFeatures]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-supporting text-muted-foreground">
            <span>{activeWorkspace.name}</span>
            <span>·</span>
            <span>{features.length} scored features</span>
          </div>
          <h1 className="text-page-heading text-foreground">
            Feature Prioritization
          </h1>
          <p className="text-body text-muted-foreground">
            Evaluate workspace features with live RICE and ICE scoring, Impact
            vs Effort quadrants, and side-by-side comparison.
          </p>
        </div>

        <Button
          size="sm"
          disabled={projects.length === 0}
          onClick={() => {
            setEditingFeature(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          New Feature
        </Button>
      </header>

      {/* Transparent Scoring Assumptions Callout */}
      <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-secondary/70 px-4 py-3 text-supporting text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <div className="space-y-0.5">
          <p className="font-medium text-foreground">
            Scoring Assumptions & Calibration
          </p>
          <p>
            <strong>RICE</strong> = (Reach × Impact × Confidence) / Effort
            (Impact: 0.25–3, Confidence: 0.1–1.0, Effort: person-weeks).{" "}
            <strong>ICE</strong> = (Impact × Confidence × Ease) / 3 (each 1–10).
            Scores represent structured team estimates—not objective forecasts.
          </p>
        </div>
      </div>

      {/* Filters & Model Toggle */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="w-full sm:max-w-xs">
            <Input
              aria-label="Search features"
              placeholder="Search features or projects..."
              leadingIcon={<Search className="h-4 w-4" />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="w-full sm:w-56">
            <Select
              aria-label="Filter features by project"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              options={[
                { value: "all", label: "All projects" },
                ...projects.map((p) => ({ value: p.id, label: p.name })),
              ]}
            />
          </div>
        </div>

        <div
          role="group"
          aria-label="Scoring framework"
          className="inline-flex w-fit items-center rounded-md border border-border bg-surface p-0.5"
        >
          <button
            type="button"
            aria-pressed={framework === "rice"}
            onClick={() => setFramework("rice")}
            className={
              framework === "rice"
                ? "h-8 rounded-sm bg-surface-secondary px-3 text-supporting font-medium text-foreground"
                : "h-8 rounded-sm px-3 text-supporting font-medium text-muted-foreground hover:text-foreground"
            }
          >
            RICE Ranking
          </button>
          <button
            type="button"
            aria-pressed={framework === "ice"}
            onClick={() => setFramework("ice")}
            className={
              framework === "ice"
                ? "h-8 rounded-sm bg-surface-secondary px-3 text-supporting font-medium text-foreground"
                : "h-8 rounded-sm px-3 text-supporting font-medium text-muted-foreground hover:text-foreground"
            }
          >
            ICE Ranking
          </button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : rankedFeatures.length === 0 ? (
        <EmptyState
          icon={<SlidersHorizontal className="h-5 w-5" />}
          title="No features found"
          description="Add a feature linked to a project to calculate RICE/ICE rankings."
          action={
            <Button
              size="sm"
              disabled={projects.length === 0}
              onClick={() => {
                setEditingFeature(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              New Feature
            </Button>
          }
        />
      ) : (
        <Tabs defaultValue="ranking" className="w-full">
          <TabsList variant="underline" className="w-full overflow-x-auto">
            <TabsTrigger value="ranking" variant="underline">
              Score & Ranking ({rankedFeatures.length})
            </TabsTrigger>
            <TabsTrigger value="matrix" variant="underline">
              Impact vs Effort Matrix
            </TabsTrigger>
            <TabsTrigger value="compare" variant="underline">
              Feature Comparison ({comparedFeatures.length})
            </TabsTrigger>
          </TabsList>

          {/* Ranking Table with Live Editable Inputs */}
          <TabsContent value="ranking" className="mt-6 space-y-4">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Rank</TableHead>
                  <TableHead>Compare</TableHead>
                  <TableHead>Feature & Project</TableHead>
                  <TableHead>Priority</TableHead>
                  {framework === "rice" ? (
                    <>
                      <TableHead>Reach</TableHead>
                      <TableHead>Impact</TableHead>
                      <TableHead>Conf.</TableHead>
                      <TableHead>Effort</TableHead>
                    </>
                  ) : (
                    <>
                      <TableHead>Impact</TableHead>
                      <TableHead>Conf.</TableHead>
                      <TableHead>Ease</TableHead>
                    </>
                  )}
                  <TableHead className="text-right">
                    {framework === "rice" ? "RICE Score" : "ICE Score"}
                  </TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rankedFeatures.map((feat, idx) => {
                  const proj = projectMap.get(feat.projectId);
                  const priorityMeta = PRIORITY_META[feat.priority];
                  const score =
                    framework === "rice"
                      ? calculateRiceScore(feat.rice)
                      : calculateIceScore(feat.ice);

                  return (
                    <TableRow key={feat.id}>
                      <TableCell className="font-semibold text-muted-foreground">
                        #{idx + 1}
                      </TableCell>
                      <TableCell>
                        <input
                          type="checkbox"
                          aria-label={`Compare ${feat.title}`}
                          checked={compareIds.includes(feat.id)}
                          onChange={() => toggleCompare(feat.id)}
                          className="h-4 w-4 rounded border-border accent-accent"
                        />
                      </TableCell>
                      <TableCell className="min-w-[220px]">
                        <div className="font-medium text-foreground">
                          {feat.title}
                        </div>
                        {proj && (
                          <button
                            type="button"
                            onClick={() => onOpenProject(proj.id)}
                            className="text-supporting text-accent hover:underline"
                          >
                            {proj.name}
                          </button>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={priorityMeta.badgeVariant}>
                          {priorityMeta.label}
                        </Badge>
                      </TableCell>

                      {framework === "rice" ? (
                        <>
                          <TableCell className="w-24">
                            <input
                              type="number"
                              aria-label={`Reach for ${feat.title}`}
                              min={1}
                              value={feat.rice.reach}
                              onChange={(e) =>
                                void handleInlineRiceChange(
                                  feat,
                                  "reach",
                                  e.target.value
                                )
                              }
                              className="h-8 w-20 rounded-md border border-border bg-background px-2 text-supporting text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                            />
                          </TableCell>
                          <TableCell className="w-20">
                            <input
                              type="number"
                              aria-label={`Impact for ${feat.title}`}
                              step={0.25}
                              min={0.25}
                              max={3}
                              value={feat.rice.impact}
                              onChange={(e) =>
                                void handleInlineRiceChange(
                                  feat,
                                  "impact",
                                  e.target.value
                                )
                              }
                              className="h-8 w-16 rounded-md border border-border bg-background px-2 text-supporting text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                            />
                          </TableCell>
                          <TableCell className="w-20">
                            <input
                              type="number"
                              aria-label={`Confidence for ${feat.title}`}
                              step={0.05}
                              min={0.1}
                              max={1}
                              value={feat.rice.confidence}
                              onChange={(e) =>
                                void handleInlineRiceChange(
                                  feat,
                                  "confidence",
                                  e.target.value
                                )
                              }
                              className="h-8 w-16 rounded-md border border-border bg-background px-2 text-supporting text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                            />
                          </TableCell>
                          <TableCell className="w-20">
                            <input
                              type="number"
                              aria-label={`Effort for ${feat.title}`}
                              step={0.5}
                              min={0.25}
                              value={feat.rice.effort}
                              onChange={(e) =>
                                void handleInlineRiceChange(
                                  feat,
                                  "effort",
                                  e.target.value
                                )
                              }
                              className="h-8 w-16 rounded-md border border-border bg-background px-2 text-supporting text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                            />
                          </TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell className="w-20">
                            <input
                              type="number"
                              aria-label={`ICE Impact for ${feat.title}`}
                              min={1}
                              max={10}
                              value={feat.ice.impact}
                              onChange={(e) =>
                                void handleInlineIceChange(
                                  feat,
                                  "impact",
                                  e.target.value
                                )
                              }
                              className="h-8 w-16 rounded-md border border-border bg-background px-2 text-supporting text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                            />
                          </TableCell>
                          <TableCell className="w-20">
                            <input
                              type="number"
                              aria-label={`ICE Confidence for ${feat.title}`}
                              min={1}
                              max={10}
                              value={feat.ice.confidence}
                              onChange={(e) =>
                                void handleInlineIceChange(
                                  feat,
                                  "confidence",
                                  e.target.value
                                )
                              }
                              className="h-8 w-16 rounded-md border border-border bg-background px-2 text-supporting text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                            />
                          </TableCell>
                          <TableCell className="w-20">
                            <input
                              type="number"
                              aria-label={`ICE Ease for ${feat.title}`}
                              min={1}
                              max={10}
                              value={feat.ice.ease}
                              onChange={(e) =>
                                void handleInlineIceChange(
                                  feat,
                                  "ease",
                                  e.target.value
                                )
                              }
                              className="h-8 w-16 rounded-md border border-border bg-background px-2 text-supporting text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                            />
                          </TableCell>
                        </>
                      )}

                      <TableCell className="text-right">
                        <Badge variant="accent">{score}</Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Edit feature ${feat.title}`}
                          onClick={() => {
                            setEditingFeature(feat);
                            setModalOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete feature ${feat.title}`}
                          onClick={() => setDeletingFeature(feat)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TabsContent>

          {/* Impact vs Effort Matrix */}
          <TabsContent value="matrix" className="mt-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {quadrants.map((q) => (
                <Card key={q.title}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle>{q.title}</CardTitle>
                      <Badge variant={q.badgeVariant}>{q.items.length}</Badge>
                    </div>
                    <CardDescription>{q.subtitle}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {q.items.length === 0 ? (
                      <p className="rounded-md border border-dashed border-border p-4 text-center text-supporting text-muted-foreground">
                        No features currently fall into this quadrant.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {q.items.map((item) => {
                          const proj = projectMap.get(item.projectId);
                          return (
                            <li
                              key={item.id}
                              className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2.5"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-body font-medium text-foreground">
                                  {item.title}
                                </p>
                                <p className="truncate text-supporting text-muted-foreground">
                                  {proj?.name} · Impact {item.rice.impact} ·
                                  Effort {item.rice.effort}w
                                </p>
                              </div>
                              <Badge variant="accent">
                                {calculateRiceScore(item.rice)}
                              </Badge>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Feature Comparison */}
          <TabsContent value="compare" className="mt-6">
            {comparedFeatures.length === 0 ? (
              <EmptyState
                icon={<SlidersHorizontal className="h-5 w-5" />}
                title="Select features to compare"
                description="Use the Compare checkboxes in the Score & Ranking tab to evaluate up to 3 features side-by-side."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {comparedFeatures.map((feat) => {
                  const proj = projectMap.get(feat.projectId);
                  const rel = feat.releaseId
                    ? releaseMap.get(feat.releaseId)
                    : undefined;
                  return (
                    <Card key={feat.id}>
                      <CardHeader>
                        <div className="flex items-center justify-between gap-2">
                          <Badge
                            variant={FEATURE_STATUS_META[feat.status].badgeVariant}
                          >
                            {FEATURE_STATUS_META[feat.status].label}
                          </Badge>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleCompare(feat.id)}
                          >
                            Remove
                          </Button>
                        </div>
                        <CardTitle className="pt-1">{feat.title}</CardTitle>
                        <CardDescription>{feat.description}</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-3 text-supporting">
                        <div className="flex justify-between border-t border-border pt-3">
                          <span className="text-muted-foreground">Project</span>
                          <span className="font-medium text-foreground">
                            {proj?.name ?? "—"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Release</span>
                          <span className="font-medium text-foreground">
                            {rel ? rel.version : "Unassigned"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">RICE Score</span>
                          <Badge variant="accent">
                            {calculateRiceScore(feat.rice)}
                          </Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">ICE Score</span>
                          <Badge variant="neutral">
                            {calculateIceScore(feat.ice)}
                          </Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">
                            Reach / Effort
                          </span>
                          <span className="text-foreground">
                            {feat.rice.reach} users / {feat.rice.effort}w
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      <FeatureFormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        feature={editingFeature}
        projects={projects}
        releases={releases}
        onCreate={async (input) => {
          const created = await createFeature(input);
          toast({
            title: "Feature created",
            description: created.title,
            variant: "accent",
          });
        }}
        onUpdate={async (id, updates) => {
          const updated = await updateFeature(id, updates);
          toast({ title: "Feature updated", description: updated.title });
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingFeature)}
        onOpenChange={(open) => {
          if (!open) setDeletingFeature(null);
        }}
        title="Delete feature?"
        description={
          deletingFeature
            ? `Remove "${deletingFeature.title}" from prioritization and linked releases?`
            : ""
        }
        confirmLabel="Delete Feature"
        onConfirm={async () => {
          if (!deletingFeature) return;
          const target = deletingFeature;
          try {
            await deleteFeature(target.id);
            setCompareIds((prev) =>
              prev.filter((id) => id !== target.id)
            );
            toast({
              title: "Feature deleted",
              description: target.title,
            });
          } catch (err) {
            toast({
              title: "Unable to delete feature",
              description:
                err instanceof Error ? err.message : "Please try again.",
              variant: "destructive",
            });
          }
        }}
      />
    </div>
  );
}
