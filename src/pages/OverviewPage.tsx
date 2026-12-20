import * as React from "react";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  FolderKanban,
  Plus,
  Sparkles,
} from "lucide-react";
import type { NavRouteId } from "@/config/navigation";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  formatRelativeTimestamp,
  formatShortDate,
  MILESTONE_STATUS_META,
  PRIORITY_META,
  PROJECT_STATUS_META,
} from "@/lib/formatters";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Progress,
  Skeleton,
  toast,
} from "@/components/ui";
import { WorkspaceSelector } from "@/components/shell/WorkspaceSelector";
import { ActivityFeed } from "@/components/workspace/ActivityFeed";
import { ProjectFormModal } from "@/components/workspace/ProjectFormModal";

interface OverviewPageProps {
  onNavigate: (route: NavRouteId) => void;
  onOpenProject: (projectId: string) => void;
  onLaunchCopilot: (prompt: string) => void;
}

const COPILOT_SUGGESTIONS = [
  "Summarize delivery risks across active initiatives",
  "Draft an executive status update for this workspace",
  "Identify milestones due in the next 14 days",
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function OverviewPage({
  onNavigate,
  onOpenProject,
  onLaunchCopilot,
}: OverviewPageProps) {
  const {
    activeWorkspace,
    setActiveWorkspace,
    projects,
    tasks,
    milestones,
    activities,
    isLoading,
    createProject,
    toggleMilestoneStatus,
  } = useWorkspace();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [copilotPrompt, setCopilotPrompt] = React.useState("");

  const activeProjects = React.useMemo(
    () =>
      projects.filter(
        (p) =>
          p.status === "in_progress" ||
          p.status === "in_review" ||
          p.status === "planning"
      ),
    [projects]
  );

  const recentProjects = React.useMemo(
    () =>
      [...projects]
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        )
        .slice(0, 4),
    [projects]
  );

  const openTasksCount = React.useMemo(
    () => tasks.filter((t) => t.status !== "done").length,
    [tasks]
  );

  const upcomingMilestones = React.useMemo(
    () =>
      [...milestones]
        .filter((m) => m.status !== "completed")
        .sort(
          (a, b) =>
            new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime()
        )
        .slice(0, 4),
    [milestones]
  );

  const projectNameById = React.useMemo(() => {
    const map = new Map<string, string>();
    projects.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [projects]);

  const handleCopilotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = copilotPrompt.trim();
    if (!prompt) {
      toast({
        title: "Enter a prompt",
        description: "Type a question or pick one of the workspace starters.",
      });
      return;
    }
    onLaunchCopilot(prompt);
  };

  const handleMilestoneToggle = async (milestoneId: string, title: string) => {
    try {
      const updated = await toggleMilestoneStatus(milestoneId);
      toast({
        title:
          updated.status === "completed"
            ? "Milestone completed"
            : "Milestone reopened",
        description: title,
        variant: updated.status === "completed" ? "accent" : "default",
      });
    } catch (err) {
      toast({
        title: "Unable to update milestone",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome Header + Workspace Selector + Quick Actions */}
      <header className="flex flex-col gap-5 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <WorkspaceSelector
              activeWorkspace={activeWorkspace}
              onSelectWorkspace={setActiveWorkspace}
            />
            <span className="text-supporting text-muted-foreground">
              {activeWorkspace.plan} Workspace
            </span>
          </div>
          <h1 className="text-page-heading text-foreground">
            {getGreeting()}, Kavya
          </h1>
          <p className="text-body text-muted-foreground">
            {isLoading
              ? "Loading workspace initiatives..."
              : `${activeProjects.length} active initiatives, ${openTasksCount} open tasks, and ${upcomingMilestones.length} upcoming milestones in ${activeWorkspace.name}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onNavigate("projects")}
          >
            <FolderKanban className="h-3.5 w-3.5" />
            All Projects
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New Project
          </Button>
        </div>
      </header>

      {/* AI Copilot Quick-Access Section */}
      <Card>
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" />
                <h2 className="text-component-heading text-foreground">
                  AI Copilot
                </h2>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onNavigate("ai-copilot")}
                className="text-muted-foreground hover:text-foreground"
              >
                Open Studio
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>

            <form
              onSubmit={handleCopilotSubmit}
              className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
            >
              <div className="flex-1">
                <Input
                  aria-label="Ask STRATIIFY AI Copilot"
                  placeholder={`Ask Copilot about ${activeWorkspace.name} projects, risks, or milestones...`}
                  value={copilotPrompt}
                  onChange={(e) => setCopilotPrompt(e.target.value)}
                />
              </div>
              <Button type="submit" variant="primary" className="shrink-0">
                <Sparkles className="h-4 w-4" />
                Ask Copilot
              </Button>
            </form>

            <div className="flex flex-wrap gap-2">
              {COPILOT_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => onLaunchCopilot(suggestion)}
                  className="rounded-full border border-border bg-background px-3 py-1 text-supporting text-muted-foreground transition-colors hover:border-accent/40 hover:bg-surface-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Content Grid: Active & Recent Projects + Milestones / Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Active & Recent Projects */}
        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-section-heading text-foreground">
                Active & Recent Projects
              </h2>
              <p className="text-supporting text-muted-foreground">
                Select any initiative to inspect tasks, milestones, and
                documentation.
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate("projects")}
              className="text-muted-foreground hover:text-foreground"
            >
              View all ({projects.length})
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Card key={idx}>
                  <CardContent className="space-y-3 p-5">
                    <Skeleton className="h-5 w-1/2" />
                    <Skeleton className="h-4 w-4/5" />
                    <Skeleton className="h-2 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : recentProjects.length === 0 ? (
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" />}
              title="No projects in this workspace"
              description="Create your first product initiative to track tasks, milestones, and documentation."
              action={
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Create Project
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {recentProjects.map((project) => {
                const statusMeta = PROJECT_STATUS_META[project.status];
                const priorityMeta = PRIORITY_META[project.priority];
                const projectTasks = tasks.filter(
                  (t) => t.projectId === project.id
                );
                const doneTasks = projectTasks.filter(
                  (t) => t.status === "done"
                ).length;

                return (
                  <Card
                    key={project.id}
                    className="transition-colors hover:border-accent/40"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="block w-full rounded-lg p-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h3 className="text-component-heading text-foreground">
                            {project.name}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-body text-muted-foreground">
                            {project.description}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Badge variant={statusMeta.badgeVariant}>
                            {statusMeta.label}
                          </Badge>
                          <Badge variant={priorityMeta.badgeVariant}>
                            {priorityMeta.label}
                          </Badge>
                        </div>
                      </div>

                      <div className="mt-4 space-y-2">
                        <div className="flex items-center justify-between text-supporting text-muted-foreground">
                          <span>
                            {projectTasks.length > 0
                              ? `${doneTasks} of ${projectTasks.length} tasks done`
                              : "No tasks yet"}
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

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-supporting text-muted-foreground">
                        <span>Owner: {project.owner.name}</span>
                        <span>
                          Updated {formatRelativeTimestamp(project.updatedAt)}
                        </span>
                      </div>
                    </button>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Upcoming Milestones & Recent Activity */}
        <div className="space-y-6 lg:col-span-5">
          {/* Upcoming Milestones */}
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Milestones</CardTitle>
              <CardDescription>
                Next scheduled checkpoints across {activeWorkspace.name}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : upcomingMilestones.length === 0 ? (
                <p className="text-body text-muted-foreground">
                  No upcoming milestones scheduled.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {upcomingMilestones.map((ms) => {
                    const msMeta = MILESTONE_STATUS_META[ms.status];
                    const projectName = projectNameById.get(ms.projectId);
                    return (
                      <li
                        key={ms.id}
                        className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handleMilestoneToggle(ms.id, ms.title)
                            }
                            aria-label={`Mark milestone ${ms.title} complete`}
                            className="mt-0.5 rounded-full text-muted-foreground transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {ms.status === "completed" ? (
                              <CheckCircle2 className="h-4 w-4 text-success" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <p className="text-body font-medium text-foreground">
                              {ms.title}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-supporting text-muted-foreground">
                              {projectName && (
                                <button
                                  type="button"
                                  onClick={() => onOpenProject(ms.projectId)}
                                  className="text-accent hover:underline focus-visible:outline-none"
                                >
                                  {projectName}
                                </button>
                              )}
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {formatShortDate(ms.targetDate)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <Badge
                          variant={msMeta.badgeVariant}
                          className="shrink-0"
                        >
                          {msMeta.label}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>
                Latest project, task, and milestone updates.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : (
                <ActivityFeed
                  activities={activities.slice(0, 5)}
                  onOpenProject={onOpenProject}
                />
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Create Project Modal */}
      <ProjectFormModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreate={async (input) => {
          const created = await createProject(input);
          toast({
            title: "Project created",
            description: `"${created.name}" added to ${activeWorkspace.name}.`,
            variant: "accent",
          });
        }}
      />
    </div>
  );
}
