import * as React from "react";
import type {
  CreateTaskInput,
  PriorityLevel,
  Task,
  TaskStatus,
  UpdateTaskInput,
} from "@/types/workspace";
import {
  Button,
  Input,
  Modal,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  Select,
  Textarea,
} from "@/components/ui";

const TASK_STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" },
  { value: "done", label: "Done" },
];

const PRIORITY_OPTIONS: { value: PriorityLevel; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

interface TaskFormErrors {
  title?: string;
  dueDate?: string;
}

interface TaskFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  task?: Task | null;
  onCreate?: (input: Omit<CreateTaskInput, "workspaceId">) => Promise<void>;
  onUpdate?: (taskId: string, updates: UpdateTaskInput) => Promise<void>;
}

export function TaskFormModal({
  open,
  onOpenChange,
  projectId,
  task,
  onCreate,
  onUpdate,
}: TaskFormModalProps) {
  const isEditing = Boolean(task);

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [status, setStatus] = React.useState<TaskStatus>("todo");
  const [priority, setPriority] = React.useState<PriorityLevel>("medium");
  const [dueDate, setDueDate] = React.useState("2026-12-18");
  const [assignee, setAssignee] = React.useState("Kavya Patel");
  const [errors, setErrors] = React.useState<TaskFormErrors>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setErrors({});
    setSubmitError(null);
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setStatus(task.status);
      setPriority(task.priority);
      setDueDate(task.dueDate);
      setAssignee(task.assignee);
    } else {
      setTitle("");
      setDescription("");
      setStatus("todo");
      setPriority("medium");
      setDueDate("2026-12-18");
      setAssignee("Kavya Patel");
    }
  }, [open, task]);

  const validate = (): TaskFormErrors => {
    const next: TaskFormErrors = {};
    if (title.trim().length < 3) {
      next.title = "Task title must be at least 3 characters.";
    }
    if (!dueDate) {
      next.dueDate = "Select a due date.";
    }
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      if (isEditing && task && onUpdate) {
        await onUpdate(task.id, {
          title,
          description,
          status,
          priority,
          dueDate,
          assignee,
        });
      } else if (onCreate) {
        await onCreate({
          projectId,
          title,
          description,
          status,
          priority,
          dueDate,
          assignee,
        });
      }
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Unable to save task."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent className="max-w-lg max-h-[90vh] overflow-y-auto scrollbar-calm">
        <ModalHeader>
          <ModalTitle>{isEditing ? "Edit Task" : "Add Task"}</ModalTitle>
          <ModalDescription>
            {isEditing
              ? "Modify task scope, priority, or due date."
              : "Create an actionable deliverable linked to this project."}
          </ModalDescription>
        </ModalHeader>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-4">
          {submitError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-supporting text-destructive"
            >
              {submitError}
            </div>
          )}

          <Input
            label="Task Title"
            placeholder="e.g., Align webhook retry behavior with Platform Eng"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
            }}
            error={errors.title}
            required
          />

          <Textarea
            label="Notes (Optional)"
            placeholder="Acceptance criteria, links, or context..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="min-h-[76px]"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              options={TASK_STATUS_OPTIONS}
            />
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityLevel)}
              options={PRIORITY_OPTIONS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Due Date"
              type="date"
              value={dueDate}
              onChange={(e) => {
                setDueDate(e.target.value);
                if (errors.dueDate) {
                  setErrors((prev) => ({ ...prev, dueDate: undefined }));
                }
              }}
              error={errors.dueDate}
              required
            />
            <Input
              label="Assignee"
              placeholder="e.g., Kavya Patel"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
            />
          </div>

          <ModalFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Saving..."
                : isEditing
                  ? "Save Task"
                  : "Create Task"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}

