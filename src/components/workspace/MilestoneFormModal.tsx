import * as React from "react";
import type { CreateMilestoneInput } from "@/types/workspace";
import {
  Button,
  Input,
  Modal,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "@/components/ui";

interface MilestoneFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  onCreate: (input: Omit<CreateMilestoneInput, "workspaceId">) => Promise<void>;
}

export function MilestoneFormModal({
  open,
  onOpenChange,
  projectId,
  onCreate,
}: MilestoneFormModalProps) {
  const [title, setTitle] = React.useState("");
  const [targetDate, setTargetDate] = React.useState("2026-12-22");
  const [owner, setOwner] = React.useState("Kavya Patel");
  const [errors, setErrors] = React.useState<{ title?: string; targetDate?: string }>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setTitle("");
    setTargetDate("2026-12-22");
    setOwner("Kavya Patel");
    setErrors({});
    setSubmitError(null);
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { title?: string; targetDate?: string } = {};
    if (title.trim().length < 3) {
      nextErrors.title = "Milestone title must be at least 3 characters.";
    }
    if (!targetDate) {
      nextErrors.targetDate = "Select a target date.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await onCreate({ projectId, title, targetDate, owner });
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Unable to add milestone."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent className="max-w-md">
        <ModalHeader>
          <ModalTitle>Add Milestone</ModalTitle>
          <ModalDescription>
            Define a measurable checkpoint for this project.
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
            label="Milestone Title"
            placeholder="e.g., Security & Compliance Sign-off"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
            }}
            error={errors.title}
            required
          />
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
            <Input
              label="Owner"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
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
              {isSubmitting ? "Adding..." : "Add Milestone"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}

