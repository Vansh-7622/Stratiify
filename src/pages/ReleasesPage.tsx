import * as React from "react";
import {
  Calendar,
  Flag,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  FEATURE_STATUS_META,
  formatShortDate,
  MILESTONE_STATUS_META,
  RELEASE_STATUS_META,
} from "@/lib/formatters";
import type { Release, ReleaseStatus } from "@/types/workspace";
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
  Progress,
  Select,
  Skeleton,
  toast,
} from "@/components/ui";
import { ReleaseFormModal } from "@/components/workspace/ReleaseFormModal";

interface ReleasesPageProps {
  onOpenProject: (projectId: string) => void;
}

export function ReleasesPage({ onOpenProject }: ReleasesPageProps) {
  const {
    activeWorkspace,
    projects,
    features,
    milestones,
    releases,
    isLoading,
    createRelease,
    updateRelease,
    deleteRelease,
  } = useWorkspace();

  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | ReleaseStatus>(
    "all"
  );
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingRelease, setEditingRelease] = React.useState<Release | null>(
    null
  );
  const [deletingRelease, setDeletingRelease] = React.useState<Release | null>(
    null
  );

  const projectMap = React.useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );
  const milestoneMap = React.useMemo(
    () => new Map(milestones.map((m) => [m.id, m])),
    [milestones]
  );

  const filteredReleases = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return releases.filter((rel) => {
      if (statusFilter !== "all" && rel.status !== statusFilter) return false;
      if (!q) return true;
      return (
        rel.version.toLowerCase().includes(q) ||
        rel.name.toLowerCase().includes(q) ||
        rel.description.toLowerCase().includes(q)
      );
    });
  }, [releases, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-supporting text-muted-foreground">
            <span>{activeWorkspace.name}</span>
            <span>·</span>
            <span>{releases.length} releases</span>
          </div>
          <h1 className="text-page-heading text-foreground">
            Release Planning
          </h1>
          <p className="text-body text-muted-foreground">
            Coordinate versioned launches, assigned features, milestones, and
            release notes across workspace projects.
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => {
            setEditingRelease(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          New Release
        </Button>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="w-full sm:max-w-xs">
          <Input
            aria-label="Search releases"
            placeholder="Search version or release name..."
            leadingIcon={<Search className="h-4 w-4" />}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-48">
          <Select
            aria-label="Filter releases by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | ReleaseStatus)
            }
            options={[
              { value: "all", label: "All statuses" },
              { value: "planned", label: "Planned" },
              { value: "in_progress", label: "In Progress" },
              { value: "ready", label: "Ready for Release" },
              { value: "released", label: "Released" },
            ]}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : filteredReleases.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No releases found"
          description="Create a release version to bundle features, milestones, and launch notes."
          action={
            <Button
              size="sm"
              onClick={() => {
                setEditingRelease(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              New Release
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredReleases.map((rel) => {
            const statusMeta = RELEASE_STATUS_META[rel.status];
            const assignedFeatures = features.filter(
              (f) => f.releaseId === rel.id
            );
            const shippedFeatures = assignedFeatures.filter(
              (f) => f.status === "shipped"
            ).length;
            const readinessPercent =
              rel.status === "released"
                ? 100
                : assignedFeatures.length > 0
                  ? Math.round(
                      (assignedFeatures.filter(
                        (f) => f.status === "shipped" || f.status === "in_review"
                      ).length /
                        assignedFeatures.length) *
                        100
                    )
                  : 0;

            const linkedProjects = rel.projectIds
              .map((id) => projectMap.get(id))
              .filter((p): p is NonNullable<typeof p> => Boolean(p));

            const linkedMilestones = rel.milestoneIds
              .map((id) => milestoneMap.get(id))
              .filter((m): m is NonNullable<typeof m> => Boolean(m));

            return (
              <Card key={rel.id}>
                <CardHeader className="flex flex-col gap-3 border-b border-border sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="accent">{rel.version}</Badge>
                      <Badge variant={statusMeta.badgeVariant}>
                        {statusMeta.label}
                      </Badge>
                      <span className="inline-flex items-center gap-1 text-supporting text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        Planned {formatShortDate(rel.plannedDate)}
                      </span>
                    </div>
                    <CardTitle className="text-section-heading">
                      {rel.name}
                    </CardTitle>
                    <CardDescription>{rel.description}</CardDescription>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingRelease(rel);
                        setModalOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete release ${rel.version}`}
                      onClick={() => setDeletingRelease(rel)}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-5 p-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-supporting text-muted-foreground">
                      <span>
                        Release Readiness ({shippedFeatures} shipped of{" "}
                        {assignedFeatures.length} assigned features)
                      </span>
                      <span className="font-medium text-foreground">
                        {readinessPercent}%
                      </span>
                    </div>
                    <Progress
                      value={readinessPercent}
                      label={`${rel.version} completion`}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                    {/* Assigned Features */}
                    <div className="space-y-2">
                      <p className="text-supporting font-semibold text-foreground">
                        Assigned Features ({assignedFeatures.length})
                      </p>
                      {assignedFeatures.length === 0 ? (
                        <p className="text-supporting text-muted-foreground">
                          No features assigned yet.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {assignedFeatures.map((feat) => (
                            <li
                              key={feat.id}
                              className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-supporting"
                            >
                              <span className="truncate text-foreground">
                                {feat.title}
                              </span>
                              <Badge
                                variant={
                                  FEATURE_STATUS_META[feat.status].badgeVariant
                                }
                                className="shrink-0"
                              >
                                {FEATURE_STATUS_META[feat.status].label}
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Associated Projects & Milestones */}
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <p className="text-supporting font-semibold text-foreground">
                          Associated Projects ({linkedProjects.length})
                        </p>
                        {linkedProjects.length === 0 ? (
                          <p className="text-supporting text-muted-foreground">
                            None linked.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {linkedProjects.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => onOpenProject(p.id)}
                                className="rounded-md border border-border bg-background px-2.5 py-1 text-supporting font-medium text-accent hover:border-accent/40 hover:bg-surface-secondary"
                              >
                                {p.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-supporting font-semibold text-foreground">
                          Release Milestones ({linkedMilestones.length})
                        </p>
                        {linkedMilestones.length === 0 ? (
                          <p className="text-supporting text-muted-foreground">
                            No milestones attached.
                          </p>
                        ) : (
                          <ul className="space-y-1">
                            {linkedMilestones.map((ms) => (
                              <li
                                key={ms.id}
                                className="flex items-center justify-between gap-2 text-supporting"
                              >
                                <span className="inline-flex items-center gap-1.5 truncate text-foreground">
                                  <Flag className="h-3 w-3 shrink-0 text-muted-foreground" />
                                  <span className="truncate">{ms.title}</span>
                                </span>
                                <Badge
                                  variant={
                                    MILESTONE_STATUS_META[ms.status]
                                      .badgeVariant
                                  }
                                >
                                  {MILESTONE_STATUS_META[ms.status].label}
                                </Badge>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {/* Release Notes */}
                    <div className="space-y-1.5">
                      <p className="text-supporting font-semibold text-foreground">
                        Release Notes
                      </p>
                      <div className="rounded-md border border-border bg-background p-3">
                        <pre className="whitespace-pre-wrap font-sans text-supporting text-muted-foreground leading-relaxed">
                          {rel.releaseNotes || "No release notes drafted yet."}
                        </pre>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ReleaseFormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        release={editingRelease}
        projects={projects}
        features={features}
        milestones={milestones}
        onCreate={async (input) => {
          const created = await createRelease(input);
          toast({
            title: "Release created",
            description: `${created.version} — ${created.name}`,
            variant: "accent",
          });
        }}
        onUpdate={async (id, updates) => {
          const updated = await updateRelease(id, updates);
          toast({
            title: "Release updated",
            description: `${updated.version} — ${updated.name}`,
          });
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingRelease)}
        onOpenChange={(open) => {
          if (!open) setDeletingRelease(null);
        }}
        title="Delete release?"
        description={
          deletingRelease
            ? `Remove release ${deletingRelease.version} (${deletingRelease.name})? Assigned features will remain in your workspace.`
            : ""
        }
        confirmLabel="Delete Release"
        onConfirm={async () => {
          if (!deletingRelease) return;
          const target = deletingRelease;
          try {
            await deleteRelease(target.id);
            toast({
              title: "Release deleted",
              description: target.version,
            });
          } catch (err) {
            toast({
              title: "Unable to delete release",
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
