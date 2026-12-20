import * as React from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Circle,
  FileText,
  Flag,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import type { NavRouteId } from "@/config/navigation";
import { useWorkspace } from "@/context/WorkspaceContext";
import { aiStudioStorage } from "@/services/aiStudioStorage";
import {
  formatRelativeTimestamp,
  formatShortDate,
  MILESTONE_STATUS_META,
  PRIORITY_META,
  PROJECT_STATUS_META,
} from "@/lib/formatters";
import { cn } from "@/lib/utils";
import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  Progress,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "@/components/ui";
import { ActivityFeed } from "@/components/workspace/ActivityFeed";
import { MilestoneFormModal } from "@/components/workspace/MilestoneFormModal";
import { ProjectFormModal } from "@/components/workspace/ProjectFormModal";
import { TaskListPanel } from "@/components/workspace/TaskListPanel";

interface ProjectDetailPageProps {
  projectId: string;
  onBackToProjects: () => void;
  onNavigate?: (route: NavRouteId) => void;
}

export function ProjectDetailPage({
  projectId,
  onBackToProjects,
  onNavigate,
}: ProjectDetailPageProps) {
  const {
    activeWorkspace,
    projects,
    tasks,
    milestones,
    features,
    roadmapItems,
    releases,
    competitors,
    activities,
    updateProject,
    deleteProject,
    createMilestone,
    toggleMilestoneStatus,
  } = useWorkspace();

  const [linkedPrdCount, setLinkedPrdCount] = React.useState(0);
  const [linkedResearchCount, setLinkedResearchCount] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    void Promise.all([
      aiStudioStorage.listPRDs(activeWorkspace.id),
      aiStudioStorage.listResearches(activeWorkspace.id),
    ])
      .then(([prds, researches]) => {
        if (cancelled) return;
        setLinkedPrdCount(prds.filter((d) => d.projectId === projectId).length);
        setLinkedResearchCount(
          researches.filter((d) => d.projectId === projectId).length
        );
      })
      .catch(() => {
        // Primary workspace error banner surfaces backend unavailability cleanly
      });
    return () => {
      cancelled = true;
    };
  }, [activeWorkspace.id, projectId]);

  const project = projects.find((p) => p.id === projectId);

  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [milestoneModalOpen, setMilestoneModalOpen] = React.useState(false);

  const [editingDocs, setEditingDocs] = React.useState(false);
  const [docDraft, setDocDraft] = React.useState("");
  const [savingDocs, setSavingDocs] = React.useState(false);

  React.useEffect(() => {
    if (project) {
      setDocDraft(project.documentation);
      setEditingDocs(false);
    }
  }, [project?.id, project?.documentation]);

  if (!project) {
    return (
      <EmptyState
        title="Project not found"
        description="This project may have been deleted or belongs to a different workspace."
        action={
          <Button variant="outline" size="sm" onClick={onBackToProjects}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Projects
          </Button>
        }
      />
    );
  }

  const projectTasks = tasks.filter((t) => t.projectId === project.id);
  const completedTasks = projectTasks.filter((t) => t.status === "done").length;
  const projectMilestones = milestones.filter(
    (m) => m.projectId === project.id
  );
  const projectFeatures = features.filter((f) => f.projectId === project.id);
  const projectRoadmapItems = roadmapItems.filter(
    (r) => r.projectId === project.id
  );
  const projectReleases = releases.filter((rel) =>
    rel.projectIds.includes(project.id)
  );
  const projectCompetitors = competitors.filter((c) =>
    c.projectIds.includes(project.id)
  );
  const projectActivities = activities.filter(
    (a) => a.projectId === project.id
  );

  const statusMeta = PROJECT_STATUS_META[project.status];
  const priorityMeta = PRIORITY_META[project.priority];

  const handleSaveDocs = async () => {
    setSavingDocs(true);
    try {
      await updateProject(project.id, { documentation: docDraft });
      setEditingDocs(false);
      toast({
        title: "Documentation saved",
        description: `Updated specification notes for "${project.name}".`,
        variant: "accent",
      });
    } catch (err) {
      toast({
        title: "Unable to save documentation",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSavingDocs(false);
    }
  };

  const handleDeleteProject = async () => {
    const name = project.name;
    try {
      await deleteProject(project.id);
      toast({
        title: "Project deleted",
        description: `"${name}" has been removed.`,
      });
      onBackToProjects();
    } catch (err) {
      toast({
        title: "Unable to delete project",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBackToProjects}
          className="-ml-2 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Projects
        </Button>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditOpen(true)}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit Project
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDeleteOpen(true)}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        </div>
      </div>

      {/* Project Header */}
      <header className="space-y-4 border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={statusMeta.badgeVariant}>{statusMeta.label}</Badge>
          <Badge variant={priorityMeta.badgeVariant}>
            {priorityMeta.label} Priority
          </Badge>
          <span className="text-supporting text-muted-foreground">
            Target {formatShortDate(project.targetDate)}
          </span>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-page-heading text-foreground">{project.name}</h1>
          <p className="max-w-3xl text-body text-muted-foreground">
            {project.description}
          </p>
        </div>

        {/* Progress + Ownership Summary */}
        <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-12 md:items-center">
          <div className="space-y-1.5 md:col-span-7">
            <div className="flex items-center justify-between text-supporting text-muted-foreground">
              <span>
                Overall Progress ({completedTasks} of {projectTasks.length}{" "}
                tasks completed)
              </span>
              <span className="font-medium text-foreground">
                {project.progress}%
              </span>
            </div>
            <Progress
              value={project.progress}
              label={`${project.name} progress`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-supporting text-muted-foreground md:col-span-5 md:justify-end">
            <div className="flex items-center gap-2">
              <Avatar size="sm">
                <AvatarFallback>{project.owner.initials}</AvatarFallback>
              </Avatar>
              <span className="text-foreground font-medium">
                {project.owner.name}
              </span>
            </div>
            <span>Updated {formatRelativeTimestamp(project.updatedAt)}</span>
          </div>
        </div>
      </header>

      {/* Detail Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList variant="underline" className="w-full overflow-x-auto">
          <TabsTrigger value="overview" variant="underline">
            Overview
          </TabsTrigger>
          <TabsTrigger value="tasks" variant="underline">
            Tasks ({projectTasks.length})
          </TabsTrigger>
          <TabsTrigger value="milestones" variant="underline">
            Milestones ({projectMilestones.length})
          </TabsTrigger>
          <TabsTrigger value="documentation" variant="underline">
            Documentation
          </TabsTrigger>
          <TabsTrigger value="activity" variant="underline">
            Activity ({projectActivities.length})
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Project Overview</CardTitle>
                <CardDescription>
                  Strategic context, scope, and delivery framing.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="whitespace-pre-line text-body text-foreground/90">
                  {project.overview}
                </p>

                <div className="grid grid-cols-2 gap-4 border-t border-border pt-4 sm:grid-cols-4">
                  <div>
                    <p className="text-supporting text-muted-foreground">
                      Created
                    </p>
                    <p className="mt-0.5 text-body font-medium text-foreground">
                      {formatShortDate(project.createdAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-supporting text-muted-foreground">
                      Updated
                    </p>
                    <p className="mt-0.5 text-body font-medium text-foreground">
                      {formatRelativeTimestamp(project.updatedAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-supporting text-muted-foreground">
                      Tasks
                    </p>
                    <p className="mt-0.5 text-body font-medium text-foreground">
                      {completedTasks}/{projectTasks.length} done
                    </p>
                  </div>
                  <div>
                    <p className="text-supporting text-muted-foreground">
                      Milestones
                    </p>
                    <p className="mt-0.5 text-body font-medium text-foreground">
                      {
                        projectMilestones.filter(
                          (m) => m.status === "completed"
                        ).length
                      }
                      /{projectMilestones.length} done
                    </p>
                  </div>
                </div>

                {/* Unified Connected Modules */}
                <div className="border-t border-border pt-4 space-y-2.5">
                  <p className="text-supporting font-medium text-muted-foreground">
                    Connected Workspace Context
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[
                      {
                        label: "Features",
                        count: projectFeatures.length,
                        route: "prioritization" as NavRouteId,
                      },
                      {
                        label: "Roadmap Items",
                        count: projectRoadmapItems.length,
                        route: "product-roadmaps" as NavRouteId,
                      },
                      {
                        label: "Releases",
                        count: projectReleases.length,
                        route: "releases" as NavRouteId,
                      },
                      {
                        label: "PRDs",
                        count: linkedPrdCount,
                        route: "prd-studio" as NavRouteId,
                      },
                      {
                        label: "Research",
                        count: linkedResearchCount,
                        route: "research-studio" as NavRouteId,
                      },
                      {
                        label: "Competitors",
                        count: projectCompetitors.length,
                        route: "competitor-intelligence" as NavRouteId,
                      },
                    ].map((link) => (
                      <button
                        key={link.label}
                        type="button"
                        onClick={() => onNavigate?.(link.route)}
                        className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-left transition-colors hover:border-accent/40 hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <div>
                          <p className="text-supporting text-muted-foreground">
                            {link.label}
                          </p>
                          <p className="text-body font-medium text-foreground">
                            {link.count}
                          </p>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Recent Project Activity</CardTitle>
                <CardDescription>
                  Latest changes recorded for this initiative.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ActivityFeed
                  activities={projectActivities.slice(0, 4)}
                  emptyTitle="No project activity yet"
                  emptyDescription="Task and milestone changes will appear here."
                />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tasks Tab */}
        <TabsContent value="tasks" className="mt-6">
          <TaskListPanel projectId={project.id} />
        </TabsContent>

        {/* Milestones Tab */}
        <TabsContent value="milestones" className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-section-heading text-foreground">
                Milestones
              </h2>
              <p className="text-supporting text-muted-foreground">
                Track key checkpoints and mark milestones complete as they
                ship.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => setMilestoneModalOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Milestone
            </Button>
          </div>

          {projectMilestones.length === 0 ? (
            <EmptyState
              icon={<Flag className="h-5 w-5" />}
              title="No milestones yet"
              description="Add target milestones to track major delivery gates for this project."
              action={
                <Button size="sm" onClick={() => setMilestoneModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Milestone
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border bg-surface">
              {projectMilestones.map((ms) => {
                const msMeta = MILESTONE_STATUS_META[ms.status];
                const isComplete = ms.status === "completed";
                return (
                  <div
                    key={ms.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          void toggleMilestoneStatus(ms.id).then((updated) => {
                            toast({
                              title:
                                updated.status === "completed"
                                  ? "Milestone completed"
                                  : "Milestone reopened",
                              description: ms.title,
                              variant:
                                updated.status === "completed"
                                  ? "accent"
                                  : "default",
                            });
                          })
                        }
                        aria-label={`Toggle milestone ${ms.title}`}
                        className="mt-0.5 rounded-full text-muted-foreground transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {isComplete ? (
                          <CheckCircle2 className="h-4.5 w-4.5 text-success" />
                        ) : (
                          <Circle className="h-4.5 w-4.5" />
                        )}
                      </button>

                      <div>
                        <p
                          className={cn(
                            "text-body font-medium text-foreground",
                            isComplete && "line-through text-muted-foreground"
                          )}
                        >
                          {ms.title}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-3 text-supporting text-muted-foreground">
                          <span>Owner: {ms.owner}</span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            Target {formatShortDate(ms.targetDate)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <Badge variant={msMeta.badgeVariant}>{msMeta.label}</Badge>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Documentation Tab */}
        <TabsContent value="documentation" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
              <div>
                <CardTitle>Project Documentation</CardTitle>
                <CardDescription>
                  Working specification, architecture notes, and alignment
                  criteria.
                </CardDescription>
              </div>
              {!editingDocs && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingDocs(true)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Notes
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {editingDocs ? (
                <div className="space-y-3">
                  <Textarea
                    aria-label="Project documentation"
                    value={docDraft}
                    onChange={(e) => setDocDraft(e.target.value)}
                    className="min-h-[220px] font-mono text-[13px]"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setDocDraft(project.documentation);
                        setEditingDocs(false);
                      }}
                      disabled={savingDocs}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => void handleSaveDocs()}
                      disabled={savingDocs}
                    >
                      {savingDocs ? "Saving..." : "Save Documentation"}
                    </Button>
                  </div>
                </div>
              ) : project.documentation.trim() ? (
                <div className="rounded-md border border-border bg-background p-4">
                  <pre className="whitespace-pre-wrap font-sans text-body text-foreground leading-relaxed">
                    {project.documentation}
                  </pre>
                </div>
              ) : (
                <EmptyState
                  icon={<FileText className="h-5 w-5" />}
                  title="No documentation added"
                  description="Capture requirements, rollout criteria, and key decisions here."
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingDocs(true)}
                    >
                      Add Documentation
                    </Button>
                  }
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Activity Tab */}
        <TabsContent value="activity" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Project Activity History</CardTitle>
              <CardDescription>
                Chronological log of updates, tasks, and milestones for{" "}
                {project.name}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ActivityFeed
                activities={projectActivities}
                emptyTitle="No recorded activity"
                emptyDescription="Actions taken inside this project will appear here."
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit Project Modal */}
      <ProjectFormModal
        open={editOpen}
        onOpenChange={setEditOpen}
        project={project}
        onUpdate={async (id, updates) => {
          const updated = await updateProject(id, updates);
          toast({
            title: "Project updated",
            description: `Saved changes to "${updated.name}".`,
          });
        }}
      />

      {/* Add Milestone Modal */}
      <MilestoneFormModal
        open={milestoneModalOpen}
        onOpenChange={setMilestoneModalOpen}
        projectId={project.id}
        onCreate={async (input) => {
          const created = await createMilestone(input);
          toast({
            title: "Milestone added",
            description: created.title,
            variant: "accent",
          });
        }}
      />

      {/* Delete Project Confirmation */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete project?"
        description={`This will permanently remove "${project.name}" along with ${projectTasks.length} tasks and ${projectMilestones.length} milestones.`}
        confirmLabel="Delete Project"
        onConfirm={handleDeleteProject}
      />
    </div>
  );
}

