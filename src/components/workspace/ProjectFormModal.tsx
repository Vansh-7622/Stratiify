import * as React from "react";
import type {
  CreateProjectInput,
  PriorityLevel,
  Project,
  ProjectStatus,
  UpdateProjectInput,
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

const STATUS_OPTIONS: { value: ProjectStatus; label: string }[] = [
  { value: "planning", label: "Planning" },
  { value: "in_progress", label: "In Progress" },
  { value: "in_review", label: "In Review" },
  { value: "completed", label: "Completed" },
  { value: "on_hold", label: "On Hold" },
];

const PRIORITY_OPTIONS: { value: PriorityLevel; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

interface FormErrors {
  name?: string;
  description?: string;
  targetDate?: string;
  ownerName?: string;
}

interface ProjectFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project?: Project | null;
  onCreate?: (input: Omit<CreateProjectInput, "workspaceId">) => Promise<void>;
  onUpdate?: (projectId: string, updates: UpdateProjectInput) => Promise<void>;
}

export function ProjectFormModal({
  open,
  onOpenChange,
  project,
  onCreate,
  onUpdate,
}: ProjectFormModalProps) {
  const isEditing = Boolean(project);

  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [overview, setOverview] = React.useState("");
  const [status, setStatus] = React.useState<ProjectStatus>("planning");
  const [priority, setPriority] = React.useState<PriorityLevel>("medium");
  const [targetDate, setTargetDate] = React.useState("2027-01-15");
  const [ownerName, setOwnerName] = React.useState("Kavya Patel");
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setErrors({});
    setSubmitError(null);
    if (project) {
      setName(project.name);
      setDescription(project.description);
      setOverview(project.overview);
      setStatus(project.status);
      setPriority(project.priority);
      setTargetDate(project.targetDate);
      setOwnerName(project.owner.name);
    } else {
      setName("");
      setDescription("");
      setOverview("");
      setStatus("planning");
      setPriority("medium");
      setTargetDate("2027-01-15");
      setOwnerName("Kavya Patel");
    }
  }, [open, project]);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (name.trim().length < 3) {
      next.name = "Project name must be at least 3 characters.";
    }
    if (description.trim().length < 10) {
      next.description = "Provide a concise summary of at least 10 characters.";
    }
    if (!targetDate) {
      next.targetDate = "Select a target completion date.";
    }
    if (!isEditing && ownerName.trim().length < 2) {
      next.ownerName = "Enter a project owner name.";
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
      if (isEditing && project && onUpdate) {
        await onUpdate(project.id, {
          name,
          description,
          overview,
          status,
          priority,
          targetDate,
        });
      } else if (onCreate) {
        await onCreate({
          name,
          description,
          overview,
          status,
          priority,
          targetDate,
          ownerName,
        });
      }
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Unable to save project."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent className="max-w-xl max-h-[90vh] overflow-y-auto scrollbar-calm">
        <ModalHeader>
          <ModalTitle>
            {isEditing ? "Edit Project" : "Create New Project"}
          </ModalTitle>
          <ModalDescription>
            {isEditing
              ? "Update initiative scope, priority, or delivery timeline."
              : "Define a new product initiative inside the active workspace."}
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
            label="Project Name"
            placeholder="e.g., Enterprise Role Permissions v2"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            error={errors.name}
            required
          />

          <Textarea
            label="Description"
            placeholder="Summarize the customer problem and expected product outcome..."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errors.description) {
                setErrors((prev) => ({ ...prev, description: undefined }));
              }
            }}
            error={errors.description}
            required
          />

          <Textarea
            label="Project Overview (Optional)"
            placeholder="Add scope boundaries, strategic rationale, or key dependencies..."
            value={overview}
            onChange={(e) => setOverview(e.target.value)}
            className="min-h-[76px]"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              options={STATUS_OPTIONS}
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
              label="Target Date"
              type="date"
              value={targetDate}
              onChange={(e) => {
                setTargetDate(e.target.value);
                if (errors.targetDate) {
                  setErrors((prev) => ({ ...prev, targetDate: undefined }));
                }
              }}
              error={errors.targetDate}
              required
            />
            {!isEditing && (
              <Input
                label="Owner"
                placeholder="e.g., Kavya Patel"
                value={ownerName}
                onChange={(e) => {
                  setOwnerName(e.target.value);
                  if (errors.ownerName) {
                    setErrors((prev) => ({ ...prev, ownerName: undefined }));
                  }
                }}
                error={errors.ownerName}
                required
              />
            )}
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
                  ? "Save Changes"
                  : "Create Project"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}

