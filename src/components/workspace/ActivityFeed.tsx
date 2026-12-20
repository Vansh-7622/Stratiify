import {
  CheckCircle2,
  Flag,
  FolderPlus,
  ListPlus,
  Map,
  Package,
  PencilLine,
  SlidersHorizontal,
  Swords,
} from "lucide-react";
import { ACTIVITY_TYPE_META, formatRelativeTimestamp } from "@/lib/formatters";
import type { ActivityItem, ActivityType } from "@/types/workspace";
import { EmptyState } from "@/components/ui";

const ACTIVITY_ICONS: Record<ActivityType, typeof FolderPlus> = {
  project_created: FolderPlus,
  project_updated: PencilLine,
  task_created: ListPlus,
  task_completed: CheckCircle2,
  milestone_completed: Flag,
  feature_updated: SlidersHorizontal,
  roadmap_updated: Map,
  release_updated: Package,
  competitor_updated: Swords,
};

interface ActivityFeedProps {
  activities: ActivityItem[];
  onOpenProject?: (projectId: string) => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function ActivityFeed({
  activities,
  onOpenProject,
  emptyTitle = "No recent activity",
  emptyDescription = "Project, task, and milestone updates will appear here.",
}: ActivityFeedProps) {
  if (activities.length === 0) {
    return (
      <EmptyState
        icon={<PencilLine className="h-5 w-5" />}
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  return (
    <ul className="divide-y divide-border">
      {activities.map((item) => {
        const Icon = ACTIVITY_ICONS[item.type];
        const meta = ACTIVITY_TYPE_META[item.type];
        const isPositive =
          item.type === "task_completed" ||
          item.type === "milestone_completed";

        return (
          <li
            key={item.id}
            className="flex items-start gap-3 py-3.5 first:pt-0 last:pb-0"
          >
            <div
              className={
                isPositive
                  ? "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success/12 text-success"
                  : "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-muted-foreground"
              }
            >
              <Icon className="h-3.5 w-3.5" />
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                <p className="text-body font-medium text-foreground">
                  <span>{item.actor}</span>{" "}
                  <span className="font-normal text-muted-foreground">
                    · {meta.label.toLowerCase()}
                  </span>
                </p>
                <span className="text-supporting text-muted-foreground whitespace-nowrap">
                  {formatRelativeTimestamp(item.timestamp)}
                </span>
              </div>

              <p className="text-body text-foreground/90">{item.detail}</p>

              {item.projectId && item.projectName && onOpenProject && (
                <button
                  type="button"
                  onClick={() => onOpenProject(item.projectId!)}
                  className="text-supporting font-medium text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                >
                  {item.projectName}
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

