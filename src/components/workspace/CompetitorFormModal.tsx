import * as React from "react";
import { COMPETITOR_CAPABILITY_KEYS } from "@/data/mockPhase4Data";
import type {
  CapabilitySupport,
  Competitor,
  CompetitorSourceType,
  CreateCompetitorInput,
  Project,
  UpdateCompetitorInput,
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

const SOURCE_OPTIONS: { value: CompetitorSourceType; label: string }[] = [
  { value: "manual_entry", label: "Manual Entry (Team Input)" },
  { value: "sample_template", label: "Sample Data (Template)" },
  { value: "verified_research", label: "Verified Research (Primary Source)" },
];

const SUPPORT_OPTIONS: { value: CapabilitySupport; label: string }[] = [
  { value: "unknown", label: "Unverified" },
  { value: "full", label: "Full" },
  { value: "partial", label: "Partial" },
  { value: "none", label: "None" },
];

interface CompetitorFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  competitor?: Competitor | null;
  projects: Project[];
  onCreate: (input: Omit<CreateCompetitorInput, "workspaceId">) => Promise<void>;
  onUpdate: (
    competitorId: string,
    updates: UpdateCompetitorInput
  ) => Promise<void>;
}

export function CompetitorFormModal({
  open,
  onOpenChange,
  competitor,
  projects,
  onCreate,
  onUpdate,
}: CompetitorFormModalProps) {
  const isEditing = Boolean(competitor);

  const [companyName, setCompanyName] = React.useState("");
  const [website, setWebsite] = React.useState("");
  const [productDescription, setProductDescription] = React.useState("");
  const [pricingNotes, setPricingNotes] = React.useState("");
  const [targetAudience, setTargetAudience] = React.useState("");
  const [strengths, setStrengths] = React.useState("");
  const [weaknesses, setWeaknesses] = React.useState("");
  const [sourceType, setSourceType] =
    React.useState<CompetitorSourceType>("manual_entry");
  const [projectIds, setProjectIds] = React.useState<string[]>([]);
  const [featureMatrix, setFeatureMatrix] = React.useState<
    Record<string, CapabilitySupport>
  >({});

  const [swotStrengths, setSwotStrengths] = React.useState("");
  const [swotWeaknesses, setSwotWeaknesses] = React.useState("");
  const [swotOpportunities, setSwotOpportunities] = React.useState("");
  const [swotThreats, setSwotThreats] = React.useState("");
  const [researchNotes, setResearchNotes] = React.useState("");

  const [errors, setErrors] = React.useState<{
    companyName?: string;
    productDescription?: string;
  }>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setErrors({});
    setSubmitError(null);
    if (competitor) {
      setCompanyName(competitor.companyName);
      setWebsite(competitor.website);
      setProductDescription(competitor.productDescription);
      setPricingNotes(competitor.pricingNotes);
      setTargetAudience(competitor.targetAudience);
      setStrengths(competitor.strengths);
      setWeaknesses(competitor.weaknesses);
      setSourceType(competitor.sourceType);
      setProjectIds(competitor.projectIds);
      setFeatureMatrix(competitor.featureMatrix);
      setSwotStrengths(competitor.swot.strengths);
      setSwotWeaknesses(competitor.swot.weaknesses);
      setSwotOpportunities(competitor.swot.opportunities);
      setSwotThreats(competitor.swot.threats);
      setResearchNotes(competitor.researchNotes);
    } else {
      setCompanyName("");
      setWebsite("https://");
      setProductDescription("");
      setPricingNotes("");
      setTargetAudience("");
      setStrengths("");
      setWeaknesses("");
      setSourceType("manual_entry");
      setProjectIds(projects[0] ? [projects[0].id] : []);
      setFeatureMatrix({
        "AI PRD Authoring": "unknown",
        "Project-Linked Roadmaps": "unknown",
        "RICE / ICE Prioritization": "unknown",
        "Release Planning": "unknown",
        "Enterprise SSO & SCIM": "unknown",
      });
      setSwotStrengths("");
      setSwotWeaknesses("");
      setSwotOpportunities("");
      setSwotThreats("");
      setResearchNotes("");
    }
  }, [open, competitor, projects]);

  const toggleProject = (pid: string) => {
    setProjectIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { companyName?: string; productDescription?: string } = {};
    if (companyName.trim().length < 2) {
      nextErrors.companyName = "Company name is required.";
    }
    if (productDescription.trim().length < 5) {
      nextErrors.productDescription = "Provide a brief product description.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const payload = {
        companyName,
        website,
        productDescription,
        pricingNotes,
        targetAudience,
        strengths,
        weaknesses,
        sourceType,
        projectIds,
        featureMatrix,
        swot: {
          strengths: swotStrengths || strengths,
          weaknesses: swotWeaknesses || weaknesses,
          opportunities: swotOpportunities,
          threats: swotThreats,
        },
        researchNotes,
      };
      if (isEditing && competitor) {
        await onUpdate(competitor.id, payload);
      } else {
        await onCreate(payload);
      }
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Unable to save competitor profile."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent className="max-w-2xl max-h-[90vh] overflow-y-auto scrollbar-calm">
        <ModalHeader>
          <ModalTitle>
            {isEditing ? "Edit Competitor Profile" : "Add Competitor Profile"}
          </ModalTitle>
          <ModalDescription>
            Record competitor intelligence and clearly classify whether the
            entry is manual team notes, sample data, or verified research.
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Company Name"
              placeholder="e.g., Acme Product Suite"
              value={companyName}
              onChange={(e) => {
                setCompanyName(e.target.value);
                if (errors.companyName) {
                  setErrors((er) => ({ ...er, companyName: undefined }));
                }
              }}
              error={errors.companyName}
              required
            />
            <Input
              label="Website"
              placeholder="https://example.com"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Information Classification"
              value={sourceType}
              onChange={(e) =>
                setSourceType(e.target.value as CompetitorSourceType)
              }
              options={SOURCE_OPTIONS}
            />
            <Input
              label="Target Audience"
              placeholder="e.g., Mid-market SaaS product teams"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
            />
          </div>

          <Textarea
            label="Product Description"
            placeholder="Core positioning and primary workflow focus..."
            value={productDescription}
            onChange={(e) => {
              setProductDescription(e.target.value);
              if (errors.productDescription) {
                setErrors((er) => ({ ...er, productDescription: undefined }));
              }
            }}
            error={errors.productDescription}
            required
          />

          <Input
            label="Pricing Notes"
            placeholder="Observed public tiers, seat minimums, or packaging notes..."
            value={pricingNotes}
            onChange={(e) => setPricingNotes(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Textarea
              label="Strengths"
              placeholder="Key advantages observed..."
              value={strengths}
              onChange={(e) => setStrengths(e.target.value)}
              className="min-h-[70px]"
            />
            <Textarea
              label="Weaknesses"
              placeholder="Gaps or customer friction..."
              value={weaknesses}
              onChange={(e) => setWeaknesses(e.target.value)}
              className="min-h-[70px]"
            />
          </div>

          <div className="rounded-lg border border-border bg-surface-secondary/40 p-3.5 space-y-2.5">
            <p className="text-supporting font-semibold text-foreground">
              Capability Comparison Matrix
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {COMPETITOR_CAPABILITY_KEYS.map((capKey) => (
                <Select
                  key={capKey}
                  label={capKey}
                  value={featureMatrix[capKey] ?? "unknown"}
                  onChange={(e) =>
                    setFeatureMatrix((prev) => ({
                      ...prev,
                      [capKey]: e.target.value as CapabilitySupport,
                    }))
                  }
                  options={SUPPORT_OPTIONS}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="SWOT — Opportunities"
              placeholder="Market openings..."
              value={swotOpportunities}
              onChange={(e) => setSwotOpportunities(e.target.value)}
            />
            <Input
              label="SWOT — Threats"
              placeholder="Competitive risks..."
              value={swotThreats}
              onChange={(e) => setSwotThreats(e.target.value)}
            />
          </div>

          {projects.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-supporting font-medium text-foreground">
                Linked Workspace Projects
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
                      onChange={() => toggleProject(p.id)}
                      className="h-3.5 w-3.5 rounded border-border accent-accent"
                    />
                    <span className="truncate">{p.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <Textarea
            label="Research Citations & Verification Notes"
            placeholder="Link primary sources, interview dates, or note unverified hypotheses..."
            value={researchNotes}
            onChange={(e) => setResearchNotes(e.target.value)}
            className="min-h-[70px]"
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
                  ? "Save Profile"
                  : "Add Competitor"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
