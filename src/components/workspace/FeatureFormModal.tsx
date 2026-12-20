import * as React from "react";
import { calculateIceScore, calculateRiceScore } from "@/lib/formatters";
import type {
  CreateFeatureInput,
  Feature,
  FeatureStatus,
  PriorityLevel,
  Project,
  Release,
  UpdateFeatureInput,
} from "@/types/workspace";
import {
  Badge,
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

const FEATURE_STATUS_OPTIONS: { value: FeatureStatus; label: string }[] = [
  { value: "proposed", label: "Proposed" },
  { value: "planned", label: "Planned" },
  { value: "in_progress", label: "In Progress" },
  { value: "in_review", label: "In Review" },
  { value: "shipped", label: "Shipped" },
];

const PRIORITY_OPTIONS: { value: PriorityLevel; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

interface FeatureFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  feature?: Feature | null;
  projects: Project[];
  releases: Release[];
  onCreate: (input: Omit<CreateFeatureInput, "workspaceId">) => Promise<void>;
  onUpdate: (featureId: string, updates: UpdateFeatureInput) => Promise<void>;
}

export function FeatureFormModal({
  open,
  onOpenChange,
  feature,
  projects,
  releases,
  onCreate,
  onUpdate,
}: FeatureFormModalProps) {
  const isEditing = Boolean(feature);

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [projectId, setProjectId] = React.useState("");
  const [releaseId, setReleaseId] = React.useState("");
  const [status, setStatus] = React.useState<FeatureStatus>("proposed");
  const [priority, setPriority] = React.useState<PriorityLevel>("medium");

  const [reach, setReach] = React.useState(500);
  const [riceImpact, setRiceImpact] = React.useState(2);
  const [riceConfidence, setRiceConfidence] = React.useState(0.8);
  const [effort, setEffort] = React.useState(3);

  const [iceImpact, setIceImpact] = React.useState(7);
  const [iceConfidence, setIceConfidence] = React.useState(7);
  const [iceEase, setIceEase] = React.useState(6);

  const [errors, setErrors] = React.useState<{ title?: string; projectId?: string }>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setErrors({});
    setSubmitError(null);
    if (feature) {
      setTitle(feature.title);
      setDescription(feature.description);
      setProjectId(feature.projectId);
      setReleaseId(feature.releaseId ?? "");
      setStatus(feature.status);
      setPriority(feature.priority);
      setReach(feature.rice.reach);
      setRiceImpact(feature.rice.impact);
      setRiceConfidence(feature.rice.confidence);
      setEffort(feature.rice.effort);
      setIceImpact(feature.ice.impact);
      setIceConfidence(feature.ice.confidence);
      setIceEase(feature.ice.ease);
    } else {
      setTitle("");
      setDescription("");
      setProjectId(projects[0]?.id ?? "");
      setReleaseId("");
      setStatus("proposed");
      setPriority("medium");
      setReach(500);
      setRiceImpact(2);
      setRiceConfidence(0.8);
      setEffort(3);
      setIceImpact(7);
      setIceConfidence(7);
      setIceEase(6);
    }
  }, [open, feature, projects]);

  const liveRice = calculateRiceScore({
    reach,
    impact: riceImpact,
    confidence: riceConfidence,
    effort,
  });
  const liveIce = calculateIceScore({
    impact: iceImpact,
    confidence: iceConfidence,
    ease: iceEase,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { title?: string; projectId?: string } = {};
    if (title.trim().length < 3) {
      nextErrors.title = "Feature title must be at least 3 characters.";
    }
    if (!projectId) {
      nextErrors.projectId = "Select a parent project.";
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
        releaseId: releaseId || null,
        status,
        priority,
        rice: {
          reach,
          impact: riceImpact,
          confidence: riceConfidence,
          effort,
        },
        ice: {
          impact: iceImpact,
          confidence: iceConfidence,
          ease: iceEase,
        },
      };
      if (isEditing && feature) {
        await onUpdate(feature.id, payload);
      } else {
        await onCreate(payload);
      }
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Unable to save feature."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent className="max-w-xl max-h-[90vh] overflow-y-auto scrollbar-calm">
        <ModalHeader>
          <ModalTitle>{isEditing ? "Edit Feature" : "New Feature"}</ModalTitle>
          <ModalDescription>
            Link a feature to a STRATIIFY project and configure RICE / ICE
            scoring estimates.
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
            label="Feature Title"
            placeholder="e.g., Role-Based Approval Gates"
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
            placeholder="Customer value, scope, and assumptions..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="min-h-[72px]"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Project"
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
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
              label="Target Release (Optional)"
              value={releaseId}
              onChange={(e) => setReleaseId(e.target.value)}
              options={[
                { value: "", label: "Unassigned" },
                ...releases.map((r) => ({
                  value: r.id,
                  label: `${r.version} — ${r.name}`,
                })),
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as FeatureStatus)}
              options={FEATURE_STATUS_OPTIONS}
            />
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityLevel)}
              options={PRIORITY_OPTIONS}
            />
          </div>

          <div className="rounded-lg border border-border bg-surface-secondary/50 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-supporting font-semibold text-foreground">
                RICE Scoring Inputs
              </span>
              <Badge variant="accent">RICE: {liveRice}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Input
                label="Reach"
                type="number"
                min={1}
                value={reach}
                onChange={(e) => setReach(Number(e.target.value))}
              />
              <Input
                label="Impact (0.25–3)"
                type="number"
                step={0.25}
                min={0.25}
                max={3}
                value={riceImpact}
                onChange={(e) => setRiceImpact(Number(e.target.value))}
              />
              <Input
                label="Confidence (0.1–1)"
                type="number"
                step={0.05}
                min={0.1}
                max={1}
                value={riceConfidence}
                onChange={(e) => setRiceConfidence(Number(e.target.value))}
              />
              <Input
                label="Effort (weeks)"
                type="number"
                step={0.5}
                min={0.25}
                value={effort}
                onChange={(e) => setEffort(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface-secondary/50 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-supporting font-semibold text-foreground">
                ICE Scoring Inputs (1–10)
              </span>
              <Badge variant="neutral">ICE: {liveIce}</Badge>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Input
                label="Impact"
                type="number"
                min={1}
                max={10}
                value={iceImpact}
                onChange={(e) => setIceImpact(Number(e.target.value))}
              />
              <Input
                label="Confidence"
                type="number"
                min={1}
                max={10}
                value={iceConfidence}
                onChange={(e) => setIceConfidence(Number(e.target.value))}
              />
              <Input
                label="Ease"
                type="number"
                min={1}
                max={10}
                value={iceEase}
                onChange={(e) => setIceEase(Number(e.target.value))}
              />
            </div>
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
                  ? "Save Feature"
                  : "Create Feature"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
