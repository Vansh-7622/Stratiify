import * as React from "react";
import {
  ExternalLink,
  Info,
  Pencil,
  Plus,
  Search,
  Swords,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/context/WorkspaceContext";
import { COMPETITOR_CAPABILITY_KEYS } from "@/data/mockPhase4Data";
import {
  CAPABILITY_SUPPORT_META,
  COMPETITOR_SOURCE_META,
  formatRelativeTimestamp,
} from "@/lib/formatters";
import type { Competitor, CompetitorSourceType } from "@/types/workspace";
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
import { CompetitorFormModal } from "@/components/workspace/CompetitorFormModal";

interface CompetitorIntelligencePageProps {
  onOpenProject: (projectId: string) => void;
}

export function CompetitorIntelligencePage({
  onOpenProject,
}: CompetitorIntelligencePageProps) {
  const {
    activeWorkspace,
    projects,
    competitors,
    isLoading,
    createCompetitor,
    updateCompetitor,
    deleteCompetitor,
  } = useWorkspace();

  const [searchQuery, setSearchQuery] = React.useState("");
  const [sourceFilter, setSourceFilter] = React.useState<
    "all" | CompetitorSourceType
  >("all");
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingCompetitor, setEditingCompetitor] =
    React.useState<Competitor | null>(null);
  const [deletingCompetitor, setDeletingCompetitor] =
    React.useState<Competitor | null>(null);

  const projectMap = React.useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const filteredCompetitors = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return competitors.filter((comp) => {
      if (sourceFilter !== "all" && comp.sourceType !== sourceFilter)
        return false;
      if (!q) return true;
      return (
        comp.companyName.toLowerCase().includes(q) ||
        comp.productDescription.toLowerCase().includes(q) ||
        comp.targetAudience.toLowerCase().includes(q)
      );
    });
  }, [competitors, searchQuery, sourceFilter]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Badge variant="accent">AI Studio</Badge>
            <span className="text-supporting text-muted-foreground">
              {activeWorkspace.name} · {competitors.length} profiles
            </span>
          </div>
          <h1 className="text-page-heading text-foreground">
            Competitor Intelligence
          </h1>
          <p className="text-body text-muted-foreground">
            Maintain structured competitor profiles, SWOT matrices, and feature
            comparisons connected to your active projects.
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => {
            setEditingCompetitor(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Add Competitor
        </Button>
      </header>

      {/* Transparent Provenance Callout */}
      <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-secondary/70 px-4 py-3 text-supporting text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <p>
          <strong className="text-foreground">Source Provenance:</strong> Every
          record is explicitly tagged as{" "}
          <span className="font-medium text-foreground">Manual Entry</span>,{" "}
          <span className="font-medium text-foreground">Sample Data</span>, or{" "}
          <span className="font-medium text-foreground">Verified Research</span>
          . Sample entries are workspace templates only and are never presented
          as live or verified competitive intelligence.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="w-full sm:max-w-xs">
          <Input
            aria-label="Search competitors"
            placeholder="Search company or audience..."
            leadingIcon={<Search className="h-4 w-4" />}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-56">
          <Select
            aria-label="Filter by source classification"
            value={sourceFilter}
            onChange={(e) =>
              setSourceFilter(e.target.value as "all" | CompetitorSourceType)
            }
            options={[
              { value: "all", label: "All source types" },
              { value: "manual_entry", label: "Manual Entry" },
              { value: "sample_template", label: "Sample Data" },
              { value: "verified_research", label: "Verified Research" },
            ]}
          />
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-60 w-full" />
      ) : filteredCompetitors.length === 0 ? (
        <EmptyState
          icon={<Swords className="h-5 w-5" />}
          title="No competitor profiles found"
          description="Add a competitor profile to track positioning, pricing notes, SWOT, and feature coverage."
          action={
            <Button
              size="sm"
              onClick={() => {
                setEditingCompetitor(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Competitor
            </Button>
          }
        />
      ) : (
        <Tabs defaultValue="profiles" className="w-full">
          <TabsList variant="underline" className="w-full overflow-x-auto">
            <TabsTrigger value="profiles" variant="underline">
              Profiles & SWOT ({filteredCompetitors.length})
            </TabsTrigger>
            <TabsTrigger value="matrix" variant="underline">
              Comparison Matrix
            </TabsTrigger>
          </TabsList>

          {/* Profiles & SWOT */}
          <TabsContent value="profiles" className="mt-6 space-y-4">
            {filteredCompetitors.map((comp) => {
              const sourceMeta = COMPETITOR_SOURCE_META[comp.sourceType];
              const linkedProjects = comp.projectIds
                .map((id) => projectMap.get(id))
                .filter((p): p is NonNullable<typeof p> => Boolean(p));

              return (
                <Card key={comp.id}>
                  <CardHeader className="flex flex-col gap-3 border-b border-border sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={sourceMeta.badgeVariant}>
                          {sourceMeta.label}
                        </Badge>
                        <span className="text-supporting text-muted-foreground">
                          Updated {formatRelativeTimestamp(comp.updatedAt)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-section-heading">
                          {comp.companyName}
                        </CardTitle>
                        {comp.website && (
                          <a
                            href={comp.website}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-supporting text-accent hover:underline"
                          >
                            <span>{comp.website}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      <CardDescription>
                        {comp.productDescription}
                      </CardDescription>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingCompetitor(comp);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete ${comp.companyName}`}
                        onClick={() => setDeletingCompetitor(comp)}
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-5 p-5">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="space-y-1">
                        <p className="text-supporting font-semibold text-foreground">
                          Target Audience
                        </p>
                        <p className="text-body text-muted-foreground">
                          {comp.targetAudience || "—"}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-supporting font-semibold text-foreground">
                          Pricing Notes
                        </p>
                        <p className="text-body text-muted-foreground">
                          {comp.pricingNotes || "—"}
                        </p>
                      </div>
                    </div>

                    {/* SWOT */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {(
                        [
                          ["Strengths", comp.swot.strengths || comp.strengths],
                          [
                            "Weaknesses",
                            comp.swot.weaknesses || comp.weaknesses,
                          ],
                          ["Opportunities", comp.swot.opportunities],
                          ["Threats", comp.swot.threats],
                        ] as const
                      ).map(([label, text]) => (
                        <div
                          key={label}
                          className="rounded-md border border-border bg-background p-3 space-y-1"
                        >
                          <p className="text-supporting font-semibold text-foreground">
                            {label}
                          </p>
                          <p className="text-supporting text-muted-foreground leading-relaxed">
                            {text || "Not yet documented."}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-supporting text-muted-foreground">
                          Linked Projects:
                        </span>
                        {linkedProjects.length === 0 ? (
                          <span className="text-supporting text-muted-foreground">
                            None
                          </span>
                        ) : (
                          linkedProjects.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => onOpenProject(p.id)}
                              className="rounded-md border border-border bg-background px-2 py-0.5 text-supporting font-medium text-accent hover:bg-surface-secondary"
                            >
                              {p.name}
                            </button>
                          ))
                        )}
                      </div>

                      {comp.researchNotes && (
                        <p className="text-supporting text-muted-foreground">
                          Notes: {comp.researchNotes}
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          {/* Competitor Comparison Matrix */}
          <TabsContent value="matrix" className="mt-6">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Capability</TableHead>
                  <TableHead>STRATIIFY (Target)</TableHead>
                  {filteredCompetitors.map((comp) => (
                    <TableHead key={comp.id}>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-foreground font-semibold">
                          {comp.companyName}
                        </span>
                        <span className="text-[11px] font-normal text-muted-foreground">
                          {COMPETITOR_SOURCE_META[comp.sourceType].label}
                        </span>
                      </div>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {COMPETITOR_CAPABILITY_KEYS.map((capability) => (
                  <TableRow key={capability}>
                    <TableCell className="font-medium text-foreground">
                      {capability}
                    </TableCell>
                    <TableCell>
                      <Badge variant="accent">Unified Workspace</Badge>
                    </TableCell>
                    {filteredCompetitors.map((comp) => {
                      const support =
                        comp.featureMatrix[capability] ?? "unknown";
                      const meta = CAPABILITY_SUPPORT_META[support];
                      return (
                        <TableCell key={comp.id}>
                          <Badge variant={meta.badgeVariant}>
                            {meta.label}
                          </Badge>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TabsContent>
        </Tabs>
      )}

      <CompetitorFormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        competitor={editingCompetitor}
        projects={projects}
        onCreate={async (input) => {
          const created = await createCompetitor(input);
          toast({
            title: "Competitor added",
            description: created.companyName,
            variant: "accent",
          });
        }}
        onUpdate={async (id, updates) => {
          const updated = await updateCompetitor(id, updates);
          toast({
            title: "Competitor updated",
            description: updated.companyName,
          });
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingCompetitor)}
        onOpenChange={(open) => {
          if (!open) setDeletingCompetitor(null);
        }}
        title="Delete competitor profile?"
        description={
          deletingCompetitor
            ? `Permanently remove "${deletingCompetitor.companyName}" from Competitor Intelligence?`
            : ""
        }
        confirmLabel="Delete Profile"
        onConfirm={async () => {
          if (!deletingCompetitor) return;
          const target = deletingCompetitor;
          try {
            await deleteCompetitor(target.id);
            toast({
              title: "Competitor deleted",
              description: target.companyName,
            });
          } catch (err) {
            toast({
              title: "Unable to delete competitor",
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
