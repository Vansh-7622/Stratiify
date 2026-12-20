import * as React from "react";
import {
  FolderKanban,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  formatRelativeTimestamp,
  formatShortDate,
  PRIORITY_META,
  PROJECT_STATUS_META,
} from "@/lib/formatters";
import type { Project, ProjectStatus } from "@/types/workspace";
import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  Input,
  Progress,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  toast,
} from "@/components/ui";
import { ProjectFormModal } from "@/components/workspace/ProjectFormModal";

type StatusFilter = "all" | ProjectStatus;
type SortOption = "updated" | "priority" | "progress" | "name";
type ViewMode = "grid" | "list";

const STATUS_FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "planning", label: "Planning" },
  { value: "in_progress", label: "In Progress" },
  { value: "in_review", label: "In Review" },
  { value: "completed", label: "Completed" },
  { value: "on_hold", label: "On Hold" },
];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "updated", label: "Sort: Recently Updated" },
  { value: "priority", label: "Sort: Priority" },
  { value: "progress", label: "Sort: Progress" },
  { value: "name", label: "Sort: Name (A–Z)" },
];

interface ProjectsPageProps {
  onOpenProject: (projectId: string) => void;
}

export function ProjectsPage({ onOpenProject }: ProjectsPageProps) {
  const {
    activeWorkspace,
    projects,
    tasks,
    isLoading,
    error,
    refresh,
    createProject,
    updateProject,
    deleteProject,
  } = useWorkspace();

  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");
  const [sortBy, setSortBy] = React.useState<SortOption>("updated");
  const [viewMode, setViewMode] = React.useState<ViewMode>("grid");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingProject, setEditingProject] = React.useState<Project | null>(
    null
  );
  const [deletingProject, setDeletingProject] = React.useState<Project | null>(
    null
  );

  const filteredProjects = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = projects.filter((project) => {
      if (statusFilter !== "all" && project.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      return (
        project.name.toLowerCase().includes(query) ||
        project.description.toLowerCase().includes(query) ||
        project.owner.name.toLowerCase().includes(query)
      );
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "updated":
          return (
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          );
        case "priority":
          return PRIORITY_META[b.priority].rank - PRIORITY_META[a.priority].rank;
        case "progress":
          return b.progress - a.progress;
        case "name":
          return a.name.localeCompare(b.name);
      }
    });
  }, [projects, searchQuery, statusFilter, sortBy]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== "all";

  const openCreateModal = () => {
    setEditingProject(null);
    setFormOpen(true);
  };

  const openEditModal = (project: Project) => {
    setEditingProject(project);
    setFormOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingProject) return;
    const targetName = deletingProject.name;
    try {
      await deleteProject(deletingProject.id);
      toast({
        title: "Project deleted",
        description: `"${targetName}" has been removed.`,
      });
    } catch (err) {
      toast({
        title: "Unable to delete project",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  const renderProjectActions = (project: Project) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Actions for ${project.name}`}
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onSelect={() => onOpenProject(project.id)}>
          <FolderKanban className="h-4 w-4 text-muted-foreground" />
          <span>Open Project</span>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openEditModal(project)}>
          <Pencil className="h-4 w-4 text-muted-foreground" />
          <span>Edit Project</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => setDeletingProject(project)}
          className="text-destructive focus:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
          <span>Delete Project</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-supporting text-muted-foreground">
            <span>{activeWorkspace.name}</span>
            <span>·</span>
            <span>{projects.length} total projects</span>
          </div>
          <h1 className="text-page-heading text-foreground">Projects</h1>
          <p className="text-body text-muted-foreground">
            Plan, prioritize, and track product initiatives from discovery
            through launch.
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          New Project
        </Button>
      </header>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-body text-destructive"
        >
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => void refresh()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {/* Search, Filter, Sort, and View Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="w-full sm:max-w-xs">
            <Input
              aria-label="Search projects"
              placeholder="Search projects or owners..."
              leadingIcon={<Search className="h-4 w-4" />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
            <div className="sm:w-40">
              <Select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as StatusFilter)
                }
                options={STATUS_FILTER_OPTIONS}
              />
            </div>

            <div className="sm:w-48">
              <Select
                aria-label="Sort projects"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                options={SORT_OPTIONS}
              />
            </div>
          </div>
        </div>

        {/* Grid / List View Switcher */}
        <div
          role="group"
          aria-label="Project layout view"
          className="inline-flex w-fit items-center rounded-md border border-border bg-surface p-0.5"
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className={
                  viewMode === "grid"
                    ? "inline-flex h-8 items-center gap-1.5 rounded-sm bg-surface-secondary px-2.5 text-supporting font-medium text-foreground"
                    : "inline-flex h-8 items-center gap-1.5 rounded-sm px-2.5 text-supporting font-medium text-muted-foreground hover:text-foreground"
                }
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Grid</span>
              </button>
            </TooltipTrigger>
            <TooltipContent>Grid view</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
                className={
                  viewMode === "list"
                    ? "inline-flex h-8 items-center gap-1.5 rounded-sm bg-surface-secondary px-2.5 text-supporting font-medium text-foreground"
                    : "inline-flex h-8 items-center gap-1.5 rounded-sm px-2.5 text-supporting font-medium text-muted-foreground hover:text-foreground"
                }
              >
                <List className="h-3.5 w-3.5" />
                <span>List</span>
              </button>
            </TooltipTrigger>
            <TooltipContent>List view</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Card key={idx}>
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-2 w-full" />
                <Skeleton className="h-4 w-1/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title={
            hasActiveFilters
              ? "No matching projects"
              : "No projects in this workspace"
          }
          description={
            hasActiveFilters
              ? "Try adjusting your search terms or clearing the active status filter."
              : "Create your first product initiative to begin tracking tasks and milestones."
          }
          action={
            hasActiveFilters ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("all");
                }}
              >
                Clear Filters
              </Button>
            ) : (
              <Button size="sm" onClick={openCreateModal}>
                <Plus className="h-3.5 w-3.5" />
                New Project
              </Button>
            )
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredProjects.map((project) => {
            const statusMeta = PROJECT_STATUS_META[project.status];
            const priorityMeta = PRIORITY_META[project.priority];
            const projectTasks = tasks.filter(
              (t) => t.projectId === project.id
            );

            return (
              <Card
                key={project.id}
                className="flex flex-col justify-between transition-colors hover:border-accent/40"
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                    >
                      <h2 className="text-component-heading text-foreground hover:text-accent transition-colors">
                        {project.name}
                      </h2>
                    </button>
                    {renderProjectActions(project)}
                  </div>

                  <p className="mt-1.5 line-clamp-2 text-body text-muted-foreground">
                    {project.description}
                  </p>

                  <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                    <Badge variant={statusMeta.badgeVariant}>
                      {statusMeta.label}
                    </Badge>
                    <Badge variant={priorityMeta.badgeVariant}>
                      {priorityMeta.label}
                    </Badge>
                    <span className="ml-auto text-supporting text-muted-foreground">
                      {projectTasks.length}{" "}
                      {projectTasks.length === 1 ? "task" : "tasks"}
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-supporting text-muted-foreground">
                      <span>Progress</span>
                      <span className="font-medium text-foreground">
                        {project.progress}%
                      </span>
                    </div>
                    <Progress
                      value={project.progress}
                      label={`${project.name} progress`}
                    />
                  </div>
                </CardContent>

                <CardFooter className="flex-wrap gap-y-1.5 text-supporting text-muted-foreground">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar size="sm">
                      <AvatarFallback>{project.owner.initials}</AvatarFallback>
                    </Avatar>
                    <span className="truncate">{project.owner.name}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="hidden sm:inline">
                      Created {formatShortDate(project.createdAt)}
                    </span>
                    <span>Updated {formatRelativeTimestamp(project.updatedAt)}</span>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Project</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Updated</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredProjects.map((project) => {
              const statusMeta = PROJECT_STATUS_META[project.status];
              const priorityMeta = PRIORITY_META[project.priority];
              return (
                <TableRow
                  key={project.id}
                  className="cursor-pointer"
                  onClick={() => onOpenProject(project.id)}
                >
                  <TableCell className="min-w-[240px] max-w-[340px]">
                    <div className="font-medium text-foreground">
                      {project.name}
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-supporting text-muted-foreground">
                      {project.description}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusMeta.badgeVariant}>
                      {statusMeta.label}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={priorityMeta.badgeVariant}>
                      {priorityMeta.label}
                    </Badge>
                  </TableCell>
                  <TableCell className="min-w-[140px]">
                    <div className="flex items-center gap-2.5">
                      <Progress
                        value={project.progress}
                        className="w-20"
                        label={`${project.name} progress`}
                      />
                      <span className="text-supporting font-medium text-foreground">
                        {project.progress}%
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-supporting text-muted-foreground">
                    {formatShortDate(project.createdAt)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-supporting text-muted-foreground">
                    {formatRelativeTimestamp(project.updatedAt)}
                  </TableCell>
                  <TableCell
                    className="text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {renderProjectActions(project)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {/* Create / Edit Modal */}
      <ProjectFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        project={editingProject}
        onCreate={async (input) => {
          const created = await createProject(input);
          toast({
            title: "Project created",
            description: `"${created.name}" added to ${activeWorkspace.name}.`,
            variant: "accent",
          });
        }}
        onUpdate={async (id, updates) => {
          const updated = await updateProject(id, updates);
          toast({
            title: "Project updated",
            description: `Saved changes to "${updated.name}".`,
          });
        }}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deletingProject)}
        onOpenChange={(open) => {
          if (!open) setDeletingProject(null);
        }}
        title="Delete project?"
        description={
          deletingProject
            ? `This will permanently remove "${deletingProject.name}" along with its tasks and milestones.`
            : ""
        }
        confirmLabel="Delete Project"
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

