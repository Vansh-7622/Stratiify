import * as React from "react";
import type {
  CreateRoadmapItemInput,
  Feature,
  PriorityLevel,
  Project,
  RoadmapHorizon,
  RoadmapItem,
  RoadmapStatus,
  UpdateRoadmapItemInput,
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

const HORIZON_OPTIONS: { value: RoadmapHorizon; label: string }[] = [
  { value: "now", label: "Now" },
  { value: "next", label: "Next" },
  { value: "later", label: "Later" },
];

const STATUS_OPTIONS: { value: RoadmapStatus; label: string }[] = [
  { value: "planned", label: "Planned" },
  { value: "in_progress", label: "In Progress" },
  { value: "at_risk", label: "At Risk" },
  { value: "completed", label: "Completed" },
];

const PRIORITY_OPTIONS: { value: PriorityLevel; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

interface RoadmapFormErrors {
  title?: string;
  projectId?: string;
  targetDate?: string;
}

interface RoadmapItemModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: RoadmapItem | null;
  defaultHorizon?: RoadmapHorizon;
  projects: Project[];
  features: Feature[];
  allRoadmapItems: RoadmapItem[];
  onCreate: (input: Omit<CreateRoadmapItemInput, "workspaceId">) => Promise<void>;
  onUpdate: (itemId: string, updates: UpdateRoadmapItemInput) => Promise<void>;
}

export function RoadmapItemModal({
  open,
  onOpenChange,
  item,
  defaultHorizon = "now",
  projects,
  features,
  allRoadmapItems,
  onCreate,
  onUpdate,
}: RoadmapItemModalProps) {
  const isEditing = Boolean(item);

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [projectId, setProjectId] = React.useState("");
  const [featureId, setFeatureId] = React.useState<string>("");
  const [horizon, setHorizon] = React.useState<RoadmapHorizon>(defaultHorizon);
  const [status, setStatus] = React.useState<RoadmapStatus>("planned");
  const [priority, setPriority] = React.useState<PriorityLevel>("medium");
  const [startDate, setStartDate] = React.useState("2026-12-07");
  const [targetDate, setTargetDate] = React.useState("2027-01-15");
  const [dependsOnIds, setDependsOnIds] = React.useState<string[]>([]);
  const [errors, setErrors] = React.useState<RoadmapFormErrors>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setErrors({});
    setSubmitError(null);
    if (item) {
      setTitle(item.title);
      setDescription(item.description);
      setProjectId(item.projectId);
      setFeatureId(item.featureId ?? "");
      setHorizon(item.horizon);
      setStatus(item.status);
      setPriority(item.priority);
      setStartDate(item.startDate);
      setTargetDate(item.targetDate);
      setDependsOnIds(item.dependsOnIds);
    } else {
      setTitle("");
      setDescription("");
      setProjectId(projects[0]?.id ?? "");
      setFeatureId("");
      setHorizon(defaultHorizon);
      setStatus("planned");
      setPriority("medium");
      setStartDate("2026-12-07");
      setTargetDate("2027-01-15");
      setDependsOnIds([]);
    }
  }, [open, item, defaultHorizon, projects]);

  const projectFeatures = React.useMemo(
    () => features.filter((f) => !projectId || f.projectId === projectId),
    [features, projectId]
  );

  const availableDependencies = React.useMemo(
    () => allRoadmapItems.filter((r) => r.id !== item?.id),
    [allRoadmapItems, item?.id]
  );

  const toggleDependency = (depId: string) => {
    setDependsOnIds((prev) =>
      prev.includes(depId) ? prev.filter((id) => id !== depId) : [...prev, depId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: RoadmapFormErrors = {};
    if (title.trim().length < 3) {
      nextErrors.title = "Roadmap item title must be at least 3 characters.";
    }
    if (!projectId) {
      nextErrors.projectId = "Select a project.";
    }
    if (!targetDate) {
      nextErrors.targetDate = "Select a target date.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const payload = {
        title,
        description,
        projectId,
        featureId: featureId || null,
        horizon,
        status,
        priority,
        startDate,
        targetDate,
        dependsOnIds,
      };
      if (isEditing && item) {
        await onUpdate(item.id, payload);
      } else {
        await onCreate(payload);
      }
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Unable to save roadmap item."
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
            {isEditing ? "Edit Roadmap Item" : "New Roadmap Item"}
          </ModalTitle>
          <ModalDescription>
            Connect roadmap delivery directly to a STRATIIFY project, feature,
            and upstream dependencies.
          </ModalDescription>
        </ModalHeader>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="mt-4 space-y-4"
        >
          {submitError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-supporting text-destructive"
            >
              {submitError}
            </div>
          )}
          <Input
            label="Title"
            placeholder="e.g., Launch Enterprise SCIM Provisioning"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((er) => ({ ...er, title: undefined }));
            }}
            error={errors.title}
            required
          />

          <Textarea
            label="Description"
            placeholder="Scope, delivery objective, or customer impact..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="min-h-[76px]"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Project"
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setFeatureId("");
                if (errors.projectId) {
                  setErrors((er) => ({ ...er, projectId: undefined }));
                }
              }}
              error={errors.projectId}
              options={
                projects.length > 0
                  ? projects.map((p) => ({ value: p.id, label: p.name }))
                  : [{ value: "", label: "No projects available" }]
              }
            />

            <Select
              label="Linked Feature (Optional)"
              value={featureId}
              onChange={(e) => setFeatureId(e.target.value)}
              options={[
                { value: "", label: "None" },
                ...projectFeatures.map((f) => ({
                  value: f.id,
                  label: f.title,
                })),
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Select
              label="Horizon"
              value={horizon}
              onChange={(e) => setHorizon(e.target.value as RoadmapHorizon)}
              options={HORIZON_OPTIONS}
            />
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as RoadmapStatus)}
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
              label="Start Date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              label="Target Date"
              type="date"
              value={targetDate}
              onChange={(e) => {
                setTargetDate(e.target.value);
                if (errors.targetDate) {
                  setErrors((er) => ({ ...er, targetDate: undefined }));
                }
              }}
              error={errors.targetDate}
              required
            />
          </div>

          {availableDependencies.length > 0 && (
            <div className="space-y-2">
              <p className="text-supporting font-medium text-foreground">
                Dependencies (Upstream Items)
              </p>
              <div className="max-h-32 space-y-1.5 overflow-y-auto rounded-md border border-border bg-background p-2.5 scrollbar-calm">
                {availableDependencies.map((dep) => (
                  <label
                    key={dep.id}
                    className="flex cursor-pointer items-center gap-2 text-supporting text-foreground"
                  >
                    <input
                      type="checkbox"
                      checked={dependsOnIds.includes(dep.id)}
                      onChange={() => toggleDependency(dep.id)}
                      className="h-3.5 w-3.5 rounded border-border accent-accent"
                    />
                    <span className="truncate">{dep.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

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
                  : "Add to Roadmap"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
