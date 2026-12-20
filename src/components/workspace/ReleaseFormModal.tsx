import * as React from "react";
import type {
  CreateReleaseInput,
  Feature,
  Milestone,
  Project,
  Release,
  ReleaseStatus,
  UpdateReleaseInput,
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

const RELEASE_STATUS_OPTIONS: { value: ReleaseStatus; label: string }[] = [
  { value: "planned", label: "Planned" },
  { value: "in_progress", label: "In Progress" },
  { value: "ready", label: "Ready for Release" },
  { value: "released", label: "Released" },
];

interface ReleaseFormErrors {
  version?: string;
  name?: string;
  plannedDate?: string;
}

interface ReleaseFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  release?: Release | null;
  projects: Project[];
  features: Feature[];
  milestones: Milestone[];
  onCreate: (input: Omit<CreateReleaseInput, "workspaceId">) => Promise<void>;
  onUpdate: (releaseId: string, updates: UpdateReleaseInput) => Promise<void>;
}

export function ReleaseFormModal({
  open,
  onOpenChange,
  release,
  projects,
  features,
  milestones,
  onCreate,
  onUpdate,
}: ReleaseFormModalProps) {
  const isEditing = Boolean(release);

  const [version, setVersion] = React.useState("");
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [status, setStatus] = React.useState<ReleaseStatus>("planned");
  const [plannedDate, setPlannedDate] = React.useState("2027-01-20");
  const [projectIds, setProjectIds] = React.useState<string[]>([]);
  const [featureIds, setFeatureIds] = React.useState<string[]>([]);
  const [milestoneIds, setMilestoneIds] = React.useState<string[]>([]);
  const [releaseNotes, setReleaseNotes] = React.useState("");
  const [errors, setErrors] = React.useState<ReleaseFormErrors>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setErrors({});
    setSubmitError(null);
    if (release) {
      setVersion(release.version);
      setName(release.name);
      setDescription(release.description);
      setStatus(release.status);
      setPlannedDate(release.plannedDate);
      setProjectIds(release.projectIds);
      setFeatureIds(
        features.filter((f) => f.releaseId === release.id).map((f) => f.id)
      );
      setMilestoneIds(release.milestoneIds);
      setReleaseNotes(release.releaseNotes);
    } else {
      setVersion("");
      setName("");
      setDescription("");
      setStatus("planned");
      setPlannedDate("2027-01-20");
      setProjectIds(projects[0] ? [projects[0].id] : []);
      setFeatureIds([]);
      setMilestoneIds([]);
      setReleaseNotes("");
    }
  }, [open, release, projects, features]);

  const toggleInList = (
    id: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: ReleaseFormErrors = {};
    if (version.trim().length < 2) {
      nextErrors.version = "Enter a version identifier (e.g., v2.6.0).";
    }
    if (name.trim().length < 3) {
      nextErrors.name = "Release name must be at least 3 characters.";
    }
    if (!plannedDate) {
      nextErrors.plannedDate = "Select a planned release date.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const payload = {
        version,
        name,
        description,
        status,
        plannedDate,
        projectIds,
        featureIds,
        milestoneIds,
        releaseNotes,
      };
      if (isEditing && release) {
        await onUpdate(release.id, payload);
      } else {
        await onCreate(payload);
      }
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Unable to save release."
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
            {isEditing ? "Edit Release" : "Create Release"}
          </ModalTitle>
          <ModalDescription>
            Bundle workspace features, projects, and milestones into a trackable
            release version.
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Version"
              placeholder="e.g., v2.6.0"
              value={version}
              onChange={(e) => {
                setVersion(e.target.value);
                if (errors.version) {
                  setErrors((er) => ({ ...er, version: undefined }));
                }
              }}
              error={errors.version}
              required
            />
            <div className="sm:col-span-2">
              <Input
                label="Release Name"
                placeholder="e.g., Enterprise Governance Pack"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) {
                    setErrors((er) => ({ ...er, name: undefined }));
                  }
                }}
                error={errors.name}
                required
              />
            </div>
          </div>

          <Textarea
            label="Summary"
            placeholder="What customer value ships in this release?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="min-h-[70px]"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Release Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ReleaseStatus)}
              options={RELEASE_STATUS_OPTIONS}
            />
            <Input
              label="Planned Release Date"
              type="date"
              value={plannedDate}
              onChange={(e) => {
                setPlannedDate(e.target.value);
                if (errors.plannedDate) {
                  setErrors((er) => ({ ...er, plannedDate: undefined }));
                }
              }}
              error={errors.plannedDate}
              required
            />
          </div>

          {projects.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-supporting font-medium text-foreground">
                Associated Projects
              </p>
              <div className="max-h-28 space-y-1 overflow-y-auto rounded-md border border-border bg-background p-2.5 scrollbar-calm">
                {projects.map((p) => (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-center gap-2 text-supporting text-foreground"
                  >
                    <input
                      type="checkbox"
                      checked={projectIds.includes(p.id)}
                      onChange={() => toggleInList(p.id, setProjectIds)}
                      className="h-3.5 w-3.5 rounded border-border accent-accent"
                    />
                    <span className="truncate">{p.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {features.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-supporting font-medium text-foreground">
                Assigned Features
              </p>
              <div className="max-h-32 space-y-1 overflow-y-auto rounded-md border border-border bg-background p-2.5 scrollbar-calm">
                {features.map((f) => (
                  <label
                    key={f.id}
                    className="flex cursor-pointer items-center gap-2 text-supporting text-foreground"
                  >
                    <input
                      type="checkbox"
                      checked={featureIds.includes(f.id)}
                      onChange={() => toggleInList(f.id, setFeatureIds)}
                      className="h-3.5 w-3.5 rounded border-border accent-accent"
                    />
                    <span className="truncate">{f.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {milestones.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-supporting font-medium text-foreground">
                Release Milestones
              </p>
              <div className="max-h-28 space-y-1 overflow-y-auto rounded-md border border-border bg-background p-2.5 scrollbar-calm">
                {milestones.map((m) => (
                  <label
                    key={m.id}
                    className="flex cursor-pointer items-center gap-2 text-supporting text-foreground"
                  >
                    <input
                      type="checkbox"
                      checked={milestoneIds.includes(m.id)}
                      onChange={() => toggleInList(m.id, setMilestoneIds)}
                      className="h-3.5 w-3.5 rounded border-border accent-accent"
                    />
                    <span className="truncate">{m.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <Textarea
            label="Release Notes"
            placeholder="Highlights, rollout guidance, and customer-facing notes..."
            value={releaseNotes}
            onChange={(e) => setReleaseNotes(e.target.value)}
            className="min-h-[96px]"
          />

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
                  ? "Save Release"
                  : "Create Release"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
