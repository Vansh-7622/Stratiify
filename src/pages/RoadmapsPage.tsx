import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Flag,
  GitBranch,
  GripVertical,
  Map as MapIcon,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  formatShortDate,
  MILESTONE_STATUS_META,
  PRIORITY_META,
  ROADMAP_HORIZON_META,
  ROADMAP_STATUS_META,
} from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type {
  PriorityLevel,
  RoadmapHorizon,
  RoadmapItem,
  RoadmapStatus,
} from "@/types/workspace";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  Input,
  Select,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
} from "@/components/ui";
import { MilestoneFormModal } from "@/components/workspace/MilestoneFormModal";
import { RoadmapItemModal } from "@/components/workspace/RoadmapItemModal";

interface RoadmapsPageProps {
  onOpenProject: (projectId: string) => void;
}

const HORIZONS: RoadmapHorizon[] = ["now", "next", "later"];

export function RoadmapsPage({ onOpenProject }: RoadmapsPageProps) {
  const {
    activeWorkspace,
    projects,
    features,
    milestones,
    roadmapItems,
    isLoading,
    createRoadmapItem,
    updateRoadmapItem,
    moveRoadmapItem,
    deleteRoadmapItem,
    createMilestone,
    toggleMilestoneStatus,
  } = useWorkspace();

  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | RoadmapStatus>(
    "all"
  );
  const [priorityFilter, setPriorityFilter] = React.useState<
    "all" | PriorityLevel
  >("all");
  const [projectFilter, setProjectFilter] = React.useState<string>("all");

  const [modalOpen, setModalOpen] = React.useState(false);
  const [defaultHorizon, setDefaultHorizon] =
    React.useState<RoadmapHorizon>("now");
  const [editingItem, setEditingItem] = React.useState<RoadmapItem | null>(
    null
  );
  const [deletingItem, setDeletingItem] = React.useState<RoadmapItem | null>(
    null
  );

  const [milestoneModalOpen, setMilestoneModalOpen] = React.useState(false);
  const [milestoneProjectId, setMilestoneProjectId] = React.useState("");

  const [draggedId, setDraggedId] = React.useState<string | null>(null);
  const [dragOverHorizon, setDragOverHorizon] =
    React.useState<RoadmapHorizon | null>(null);

  const projectMap = React.useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );
  const featureMap = React.useMemo(
    () => new Map(features.map((f) => [f.id, f])),
    [features]
  );
  const roadmapMap = React.useMemo(
    () => new Map(roadmapItems.map((r) => [r.id, r])),
    [roadmapItems]
  );

  const filteredItems = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roadmapItems.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (priorityFilter !== "all" && item.priority !== priorityFilter)
        return false;
      if (projectFilter !== "all" && item.projectId !== projectFilter)
        return false;
      if (!q) return true;
      const projName = projectMap.get(item.projectId)?.name.toLowerCase() ?? "";
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        projName.includes(q)
      );
    });
  }, [
    roadmapItems,
    searchQuery,
    statusFilter,
    priorityFilter,
    projectFilter,
    projectMap,
  ]);

  const timelineItems = React.useMemo(
    () =>
      [...filteredItems].sort(
        (a, b) =>
          new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime()
      ),
    [filteredItems]
  );

  const handleOpenCreate = (horizon: RoadmapHorizon = "now") => {
    setEditingItem(null);
    setDefaultHorizon(horizon);
    setModalOpen(true);
  };

  const handleDropOnColumn = async (targetHorizon: RoadmapHorizon) => {
    setDragOverHorizon(null);
    if (!draggedId) return;
    const targetCount = roadmapItems.filter(
      (r) => r.horizon === targetHorizon
    ).length;
    try {
      await moveRoadmapItem({
        itemId: draggedId,
        targetHorizon,
        targetOrder: targetCount,
      });
      toast({
        title: "Roadmap updated",
        description: `Moved item to ${ROADMAP_HORIZON_META[targetHorizon].label}.`,
      });
    } catch (err) {
      toast({
        title: "Unable to move roadmap item",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setDraggedId(null);
    }
  };

  const handleStepOrder = async (item: RoadmapItem, delta: -1 | 1) => {
    const columnItems = roadmapItems
      .filter((r) => r.horizon === item.horizon)
      .sort((a, b) => a.order - b.order);
    const currentIdx = columnItems.findIndex((r) => r.id === item.id);
    const nextIdx = currentIdx + delta;
    if (currentIdx === -1 || nextIdx < 0 || nextIdx >= columnItems.length) {
      return;
    }
    try {
      await moveRoadmapItem({
        itemId: item.id,
        targetHorizon: item.horizon,
        targetOrder: nextIdx,
      });
    } catch (err) {
      toast({
        title: "Unable to reorder roadmap item",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  const hasFilters =
    searchQuery.trim().length > 0 ||
    statusFilter !== "all" ||
    priorityFilter !== "all" ||
    projectFilter !== "all";

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-supporting text-muted-foreground">
            <span>{activeWorkspace.name}</span>
            <span>·</span>
            <span>{roadmapItems.length} roadmap items</span>
          </div>
          <h1 className="text-page-heading text-foreground">Roadmap Studio</h1>
          <p className="text-body text-muted-foreground">
            Align Now / Next / Later horizons, timelines, milestones, and
            dependencies directly with workspace projects and features.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={projects.length === 0}
            onClick={() => {
              setMilestoneProjectId(
                projectFilter !== "all" ? projectFilter : projects[0]?.id ?? ""
              );
              setMilestoneModalOpen(true);
            }}
          >
            <Flag className="h-3.5 w-3.5" />
            Add Milestone
          </Button>
          <Button size="sm" onClick={() => handleOpenCreate("now")}>
            <Plus className="h-3.5 w-3.5" />
            New Roadmap Item
          </Button>
        </div>
      </header>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          aria-label="Search roadmap items"
          placeholder="Search items or projects..."
          leadingIcon={<Search className="h-4 w-4" />}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <Select
          aria-label="Filter roadmap by project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          options={[
            { value: "all", label: "All projects" },
            ...projects.map((p) => ({ value: p.id, label: p.name })),
          ]}
        />
        <Select
          aria-label="Filter roadmap by status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | RoadmapStatus)
          }
          options={[
            { value: "all", label: "All statuses" },
            { value: "planned", label: "Planned" },
            { value: "in_progress", label: "In Progress" },
            { value: "at_risk", label: "At Risk" },
            { value: "completed", label: "Completed" },
          ]}
        />
        <Select
          aria-label="Filter roadmap by priority"
          value={priorityFilter}
          onChange={(e) =>
            setPriorityFilter(e.target.value as "all" | PriorityLevel)
          }
          options={[
            { value: "all", label: "All priorities" },
            { value: "critical", label: "Critical" },
            { value: "high", label: "High" },
            { value: "medium", label: "Medium" },
            { value: "low", label: "Low" },
          ]}
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {HORIZONS.map((h) => (
            <Skeleton key={h} className="h-64 w-full" />
          ))}
        </div>
      ) : (
        <Tabs defaultValue="board" className="w-full">
          <TabsList variant="underline" className="w-full overflow-x-auto">
            <TabsTrigger value="board" variant="underline">
              Now / Next / Later
            </TabsTrigger>
            <TabsTrigger value="timeline" variant="underline">
              Timeline View
            </TabsTrigger>
            <TabsTrigger value="milestones" variant="underline">
              Project Milestones ({milestones.length})
            </TabsTrigger>
          </TabsList>

          {/* Now / Next / Later Board */}
          <TabsContent value="board" className="mt-6">
            {filteredItems.length === 0 && hasFilters ? (
              <EmptyState
                icon={<MapIcon className="h-5 w-5" />}
                title="No roadmap items match your filters"
                description="Clear or adjust filters to view items across Now, Next, and Later."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchQuery("");
                      setStatusFilter("all");
                      setPriorityFilter("all");
                      setProjectFilter("all");
                    }}
                  >
                    Clear Filters
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {HORIZONS.map((horizon) => {
                  const meta = ROADMAP_HORIZON_META[horizon];
                  const colItems = filteredItems
                    .filter((item) => item.horizon === horizon)
                    .sort((a, b) => a.order - b.order);

                  return (
                    <div
                      key={horizon}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverHorizon(horizon);
                      }}
                      onDragLeave={() => setDragOverHorizon(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        void handleDropOnColumn(horizon);
                      }}
                      className={cn(
                        "flex flex-col rounded-lg border border-border bg-surface-secondary/40 p-3.5 transition-colors",
                        dragOverHorizon === horizon &&
                          "border-accent bg-accent/5"
                      )}
                    >
                      <div className="mb-3 flex items-start justify-between gap-2 px-1">
                        <div>
                          <div className="flex items-center gap-2">
                            <h2 className="text-component-heading text-foreground">
                              {meta.label}
                            </h2>
                            <Badge variant="neutral">{colItems.length}</Badge>
                          </div>
                          <p className="text-supporting text-muted-foreground">
                            {meta.subtitle}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Add item to ${meta.label}`}
                          onClick={() => handleOpenCreate(horizon)}
                        >
                          <Plus className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </div>

                      <div className="space-y-3">
                        {colItems.length === 0 ? (
                          <div className="rounded-md border border-dashed border-border bg-surface/60 px-4 py-8 text-center text-supporting text-muted-foreground">
                            Drag an item here or click + to plan for{" "}
                            {meta.label}.
                          </div>
                        ) : (
                          colItems.map((item, idx) => {
                            const proj = projectMap.get(item.projectId);
                            const feat = item.featureId
                              ? featureMap.get(item.featureId)
                              : undefined;
                            const statusMeta = ROADMAP_STATUS_META[item.status];
                            const priorityMeta = PRIORITY_META[item.priority];

                            return (
                              <Card
                                key={item.id}
                                draggable
                                onDragStart={() => setDraggedId(item.id)}
                                onDragEnd={() => {
                                  setDraggedId(null);
                                  setDragOverHorizon(null);
                                }}
                                className={cn(
                                  "cursor-grab active:cursor-grabbing transition-colors hover:border-accent/40",
                                  draggedId === item.id && "opacity-60"
                                )}
                              >
                                <CardContent className="space-y-3 p-4">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-start gap-2 min-w-0">
                                      <GripVertical
                                        aria-hidden="true"
                                        className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/60"
                                      />
                                      <h3 className="text-body font-medium text-foreground">
                                        {item.title}
                                      </h3>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-0.5">
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={`Move ${item.title} up`}
                                        disabled={idx === 0}
                                        onClick={() =>
                                          void handleStepOrder(item, -1)
                                        }
                                      >
                                        <ArrowUp className="h-3.5 w-3.5 text-muted-foreground" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={`Move ${item.title} down`}
                                        disabled={idx === colItems.length - 1}
                                        onClick={() =>
                                          void handleStepOrder(item, 1)
                                        }
                                      >
                                        <ArrowDown className="h-3.5 w-3.5 text-muted-foreground" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={`Edit ${item.title}`}
                                        onClick={() => {
                                          setEditingItem(item);
                                          setModalOpen(true);
                                        }}
                                      >
                                        <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={`Delete ${item.title}`}
                                        onClick={() => setDeletingItem(item)}
                                      >
                                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                                      </Button>
                                    </div>
                                  </div>

                                  {item.description && (
                                    <p className="text-supporting text-muted-foreground line-clamp-2">
                                      {item.description}
                                    </p>
                                  )}

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <Badge variant={statusMeta.badgeVariant}>
                                      {statusMeta.label}
                                    </Badge>
                                    <Badge variant={priorityMeta.badgeVariant}>
                                      {priorityMeta.label}
                                    </Badge>
                                  </div>

                                  <div className="space-y-1 border-t border-border pt-2.5 text-supporting text-muted-foreground">
                                    {proj && (
                                      <div className="flex items-center justify-between gap-2">
                                        <span>Project</span>
                                        <button
                                          type="button"
                                          onClick={() => onOpenProject(proj.id)}
                                          className="truncate font-medium text-accent hover:underline"
                                        >
                                          {proj.name}
                                        </button>
                                      </div>
                                    )}
                                    {feat && (
                                      <div className="flex items-center justify-between gap-2">
                                        <span>Feature</span>
                                        <span className="truncate text-foreground">
                                          {feat.title}
                                        </span>
                                      </div>
                                    )}
                                    <div className="flex items-center justify-between gap-2">
                                      <span>Target</span>
                                      <span className="inline-flex items-center gap-1 text-foreground">
                                        <Calendar className="h-3 w-3 text-muted-foreground" />
                                        {formatShortDate(item.targetDate)}
                                      </span>
                                    </div>
                                    {item.dependsOnIds.length > 0 && (
                                      <div className="flex items-start justify-between gap-2 pt-0.5">
                                        <span className="inline-flex items-center gap-1 shrink-0">
                                          <GitBranch className="h-3 w-3" />
                                          Depends on
                                        </span>
                                        <span className="text-right text-foreground">
                                          {item.dependsOnIds
                                            .map(
                                              (depId) =>
                                                roadmapMap.get(depId)?.title ??
                                                depId
                                            )
                                            .join(", ")}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </CardContent>
                              </Card>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Timeline View */}
          <TabsContent value="timeline" className="mt-6">
            {timelineItems.length === 0 ? (
              <EmptyState
                icon={<Calendar className="h-5 w-5" />}
                title="No timeline items to display"
                description="Add roadmap items or adjust your active filters."
              />
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Chronological Delivery Timeline</CardTitle>
                </CardHeader>
                <CardContent className="divide-y divide-border">
                  {timelineItems.map((item) => {
                    const proj = projectMap.get(item.projectId);
                    const statusMeta = ROADMAP_STATUS_META[item.status];
                    const priorityMeta = PRIORITY_META[item.priority];
                    const horizonMeta = ROADMAP_HORIZON_META[item.horizon];

                    return (
                      <div
                        key={item.id}
                        className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline">{horizonMeta.label}</Badge>
                            <span className="text-body font-medium text-foreground">
                              {item.title}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-supporting text-muted-foreground">
                            {proj && (
                              <button
                                type="button"
                                onClick={() => onOpenProject(proj.id)}
                                className="text-accent hover:underline"
                              >
                                {proj.name}
                              </button>
                            )}
                            <span>
                              {formatShortDate(item.startDate)} →{" "}
                              {formatShortDate(item.targetDate)}
                            </span>
                            {item.dependsOnIds.length > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <GitBranch className="h-3 w-3" />
                                {item.dependsOnIds.length} dependency
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <Badge variant={statusMeta.badgeVariant}>
                            {statusMeta.label}
                          </Badge>
                          <Badge variant={priorityMeta.badgeVariant}>
                            {priorityMeta.label}
                          </Badge>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit timeline item ${item.title}`}
                            onClick={() => {
                              setEditingItem(item);
                              setModalOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Milestones Tab */}
          <TabsContent value="milestones" className="mt-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
                <CardTitle>Connected Project Milestones</CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={projects.length === 0}
                  onClick={() => {
                    setMilestoneProjectId(projects[0]?.id ?? "");
                    setMilestoneModalOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Milestone
                </Button>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {milestones.length === 0 ? (
                  <p className="text-body text-muted-foreground">
                    No milestones recorded in this workspace.
                  </p>
                ) : (
                  milestones.map((ms) => {
                    const proj = projectMap.get(ms.projectId);
                    const msMeta = MILESTONE_STATUS_META[ms.status];
                    return (
                      <div
                        key={ms.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="text-body font-medium text-foreground">
                            {ms.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-supporting text-muted-foreground">
                            {proj && (
                              <button
                                type="button"
                                onClick={() => onOpenProject(proj.id)}
                                className="text-accent hover:underline"
                              >
                                {proj.name}
                              </button>
                            )}
                            <span>Target {formatShortDate(ms.targetDate)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={msMeta.badgeVariant}>
                            {msMeta.label}
                          </Badge>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void toggleMilestoneStatus(ms.id)}
                          >
                            {ms.status === "completed"
                              ? "Reopen"
                              : "Mark Complete"}
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      <RoadmapItemModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        item={editingItem}
        defaultHorizon={defaultHorizon}
        projects={projects}
        features={features}
        allRoadmapItems={roadmapItems}
        onCreate={async (input) => {
          const created = await createRoadmapItem(input);
          toast({
            title: "Roadmap item added",
            description: created.title,
            variant: "accent",
          });
        }}
        onUpdate={async (id, updates) => {
          const updated = await updateRoadmapItem(id, updates);
          toast({ title: "Roadmap item updated", description: updated.title });
        }}
      />

      {milestoneProjectId && (
        <MilestoneFormModal
          open={milestoneModalOpen}
          onOpenChange={setMilestoneModalOpen}
          projectId={milestoneProjectId}
          onCreate={async (input) => {
            const created = await createMilestone(input);
            toast({
              title: "Milestone added",
              description: created.title,
              variant: "accent",
            });
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingItem)}
        onOpenChange={(open) => {
          if (!open) setDeletingItem(null);
        }}
        title="Delete roadmap item?"
        description={
          deletingItem
            ? `Remove "${deletingItem.title}" from the roadmap?`
            : ""
        }
        confirmLabel="Delete Item"
        onConfirm={async () => {
          if (!deletingItem) return;
          try {
            await deleteRoadmapItem(deletingItem.id);
            toast({
              title: "Roadmap item deleted",
              description: deletingItem.title,
            });
          } catch (err) {
            toast({
              title: "Unable to delete roadmap item",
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
