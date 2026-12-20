import { FolderKanban } from "lucide-react";
import type { Project } from "@/types/workspace";
import { PROJECT_STATUS_META } from "@/lib/formatters";
import { Select } from "@/components/ui";

interface ProjectContextSelectorProps {
  projects: Project[];
  selectedProjectId: string | null;
  onSelectProject: (projectId: string | null) => void;
  label?: string;
}

export function ProjectContextSelector({
  projects,
  selectedProjectId,
  onSelectProject,
  label = "Project Context",
}: ProjectContextSelectorProps) {
  const options = [
    { value: "", label: "No project attached (workspace general)" },
    ...projects.map((p) => ({
      value: p.id,
      label: `${p.name} (${PROJECT_STATUS_META[p.status].label})`,
    })),
  ];

  const selected = projects.find((p) => p.id === selectedProjectId);

  return (
    <div className="space-y-1.5">
      <Select
        label={label}
        aria-label={label}
        value={selectedProjectId ?? ""}
        onChange={(e) => onSelectProject(e.target.value || null)}
        options={options}
      />
      {selected && (
        <p className="flex items-center gap-1.5 text-supporting text-muted-foreground">
          <FolderKanban className="h-3.5 w-3.5 shrink-0 text-accent" />
          <span className="truncate">
            Attached: {selected.name} · {selected.progress}% complete
          </span>
        </p>
      )}
    </div>
  );
}

