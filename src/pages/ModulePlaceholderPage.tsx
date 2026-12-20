import { ArrowLeft, Sparkles } from "lucide-react";
import type { NavItem, NavRouteId, WorkspaceOption } from "@/config/navigation";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";

interface ModulePlaceholderPageProps {
  item: NavItem;
  activeWorkspace: WorkspaceOption;
  copilotPrompt?: string | null;
  onClearCopilotPrompt?: () => void;
  onNavigate: (route: NavRouteId) => void;
}

export function ModulePlaceholderPage({
  item,
  activeWorkspace,
  copilotPrompt,
  onClearCopilotPrompt,
  onNavigate,
}: ModulePlaceholderPageProps) {
  const Icon = item.icon;
  const showCopilotContext = item.id === "ai-copilot" && Boolean(copilotPrompt);

  return (
    <div className="space-y-8">
      <header className="space-y-1.5 border-b border-border pb-6">
        <div className="flex items-center gap-2.5">
          <Badge variant="neutral">{item.section}</Badge>
          <span className="text-supporting text-muted-foreground">
            {activeWorkspace.name}
          </span>
        </div>
        <h1 className="text-page-heading text-foreground">{item.label}</h1>
        <p className="text-body text-muted-foreground">{item.description}</p>
      </header>

      {showCopilotContext && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" />
                <CardTitle>Queued Prompt Context</CardTitle>
              </div>
              {onClearCopilotPrompt && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClearCopilotPrompt}
                >
                  Clear
                </Button>
              )}
            </div>
            <CardDescription>
              Passed from the Overview AI Copilot quick-access bar for{" "}
              {activeWorkspace.name}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border border-border bg-background px-4 py-3 text-body text-foreground">
              {copilotPrompt}
            </div>
          </CardContent>
        </Card>
      )}

      <EmptyState
        icon={<Icon className="h-5 w-5" />}
        title={`${item.label} scheduled for next phase`}
        description="This workspace module inherits the STRATIIFY layout shell, theme tokens, and data architecture and will be activated in an upcoming phase."
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate("overview")}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Overview
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onNavigate("projects")}
            >
              Browse Projects
            </Button>
          </div>
        }
      />
    </div>
  );
}
