import * as React from "react";
import {
  Calendar,
  CheckCircle2,
  Circle,
  ListChecks,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  formatShortDate,
  PRIORITY_META,
  TASK_STATUS_META,
} from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Task, TaskStatus } from "@/types/workspace";
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  Select,
  toast,
} from "@/components/ui";
import { TaskFormModal } from "./TaskFormModal";

type TaskStatusFilter = "all" | TaskStatus;

const TASK_FILTER_OPTIONS: { value: TaskStatusFilter; label: string }[] = [
  { value: "all", label: "All tasks" },
  { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" },
  { value: "done", label: "Done" },
];

interface TaskListPanelProps {
  projectId: string;
}

export function TaskListPanel({ projectId }: TaskListPanelProps) {
  const { tasks, createTask, updateTask, deleteTask } = useWorkspace();

  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] =
    React.useState<TaskStatusFilter>("all");
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = React.useState<Task | null>(null);

  const projectTasks = React.useMemo(
    () => tasks.filter((t) => t.projectId === projectId),
    [tasks, projectId]
  );

  const filteredTasks = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projectTasks.filter((task) => {
      if (statusFilter !== "all" && task.status !== statusFilter) return false;
      if (!q) return true;
      return (
        task.title.toLowerCase().includes(q) ||
        task.description.toLowerCase().includes(q) ||
        task.assignee.toLowerCase().includes(q)
      );
    });
  }, [projectTasks, searchQuery, statusFilter]);

  const hasFilters = searchQuery.trim().length > 0 || statusFilter !== "all";

  const handleToggleDone = async (task: Task) => {
    const nextStatus: TaskStatus = task.status === "done" ? "todo" : "done";
    try {
      await updateTask(task.id, { status: nextStatus });
      toast({
        title:
          nextStatus === "done" ? "Task marked complete" : "Task reopened",
        description: task.title,
        variant: nextStatus === "done" ? "accent" : "default",
      });
    } catch (err) {
      toast({
        title: "Unable to update task",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTask) return;
    const title = deletingTask.title;
    try {
      await deleteTask(deletingTask.id);
      toast({
        title: "Task deleted",
        description: title,
      });
    } catch (err) {
      toast({
        title: "Unable to delete task",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="w-full sm:max-w-xs">
            <Input
              aria-label="Search project tasks"
              placeholder="Search tasks..."
              leadingIcon={<Search className="h-4 w-4" />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="w-full sm:w-40">
            <Select
              aria-label="Filter tasks by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as TaskStatusFilter)
              }
              options={TASK_FILTER_OPTIONS}
            />
          </div>
        </div>

        <Button
          size="sm"
          onClick={() => {
            setEditingTask(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Add Task
        </Button>
      </div>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-5 w-5" />}
          title={hasFilters ? "No matching tasks" : "No tasks created yet"}
          description={
            hasFilters
              ? "Try clearing your search or status filter to see all project tasks."
              : "Break this project down into actionable tasks with priorities and due dates."
          }
          action={
            hasFilters ? (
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
              <Button
                size="sm"
                onClick={() => {
                  setEditingTask(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add First Task
              </Button>
            )
          }
        />
      ) : (
        <div className="divide-y divide-border rounded-lg border border-border bg-surface">
          {filteredTasks.map((task) => {
            const isDone = task.status === "done";
            const statusMeta = TASK_STATUS_META[task.status];
            const priorityMeta = PRIORITY_META[task.priority];

            return (
              <div
                key={task.id}
                className="flex flex-col gap-3 p-4 transition-colors hover:bg-surface-secondary/40 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <button
                    type="button"
                    onClick={() => void handleToggleDone(task)}
                    aria-label={
                      isDone
                        ? `Mark "${task.title}" incomplete`
                        : `Mark "${task.title}" complete`
                    }
                    className="mt-0.5 shrink-0 rounded-full text-muted-foreground transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4.5 w-4.5 text-success" />
                    ) : (
                      <Circle className="h-4.5 w-4.5" />
                    )}
                  </button>

                  <div className="min-w-0 space-y-1">
                    <p
                      className={cn(
                        "text-body font-medium text-foreground",
                        isDone && "line-through text-muted-foreground"
                      )}
                    >
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="text-supporting text-muted-foreground">
                        {task.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-supporting text-muted-foreground">
                      <span>Assignee: {task.assignee}</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Due {formatShortDate(task.dueDate)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-2 pl-7 sm:justify-end sm:pl-0">
                  <div className="flex items-center gap-1.5">
                    <Badge variant={statusMeta.badgeVariant}>
                      {statusMeta.label}
                    </Badge>
                    <Badge variant={priorityMeta.badgeVariant}>
                      {priorityMeta.label}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit task ${task.title}`}
                      onClick={() => {
                        setEditingTask(task);
                        setModalOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete task ${task.title}`}
                      onClick={() => setDeletingTask(task)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Task Modal */}
      <TaskFormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        projectId={projectId}
        task={editingTask}
        onCreate={async (input) => {
          const created = await createTask(input);
          toast({
            title: "Task created",
            description: created.title,
            variant: "accent",
          });
        }}
        onUpdate={async (id, updates) => {
          const updated = await updateTask(id, updates);
          toast({
            title: "Task updated",
            description: updated.title,
          });
        }}
      />

      {/* Delete Task Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingTask)}
        onOpenChange={(open) => {
          if (!open) setDeletingTask(null);
        }}
        title="Delete task?"
        description={
          deletingTask
            ? `Are you sure you want to delete "${deletingTask.title}"?`
            : ""
        }
        confirmLabel="Delete Task"
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

