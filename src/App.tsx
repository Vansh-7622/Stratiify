import * as React from "react";
import { MotionConfig } from "framer-motion";
import { NAV_ITEMS, type NavRouteId } from "@/config/navigation";
import { ThemeProvider } from "@/context/ThemeContext";
import { WorkspaceProvider, useWorkspace } from "@/context/WorkspaceContext";
import { Toaster, TooltipProvider } from "@/components/ui";
import { AppShell } from "@/components/shell/AppShell";
import { AICopilotPage } from "@/pages/AICopilotPage";
import { AnalyticsPage } from "@/pages/AnalyticsPage";
import { CompetitorIntelligencePage } from "@/pages/CompetitorIntelligencePage";
import { ModulePlaceholderPage } from "@/pages/ModulePlaceholderPage";
import { OverviewPage } from "@/pages/OverviewPage";
import { PRDStudioPage } from "@/pages/PRDStudioPage";
import { PrioritizationPage } from "@/pages/PrioritizationPage";
import { ProjectDetailPage } from "@/pages/ProjectDetailPage";
import { ProjectsPage } from "@/pages/ProjectsPage";
import { ReleasesPage } from "@/pages/ReleasesPage";
import { ResearchStudioPage } from "@/pages/ResearchStudioPage";
import { RoadmapsPage } from "@/pages/RoadmapsPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { StrategyStudioPage } from "@/pages/StrategyStudioPage";

function WorkspaceRouter() {
  const { activeWorkspace, setActiveWorkspace, projects, error, refresh } =
    useWorkspace();
  const [activeRoute, setActiveRoute] = React.useState<NavRouteId>("overview");
  const [selectedProjectId, setSelectedProjectId] = React.useState<string | null>(
    null
  );
  const [copilotPrompt, setCopilotPrompt] = React.useState<string | null>(null);

  const handleSelectRoute = React.useCallback((route: NavRouteId) => {
    setActiveRoute(route);
    setSelectedProjectId(null);
  }, []);

  const handleOpenProject = React.useCallback((projectId: string) => {
    setActiveRoute("projects");
    setSelectedProjectId(projectId);
  }, []);

  const handleLaunchCopilot = React.useCallback((prompt: string) => {
    setCopilotPrompt(prompt);
    setSelectedProjectId(null);
    setActiveRoute("ai-copilot");
  }, []);

  const handleSelectWorkspace = React.useCallback(
    (workspace: typeof activeWorkspace) => {
      setActiveWorkspace(workspace);
      setSelectedProjectId(null);
    },
    [setActiveWorkspace]
  );

  const activeItem =
    NAV_ITEMS.find((item) => item.id === activeRoute) ?? NAV_ITEMS[0];

  const selectedProject = selectedProjectId
    ? projects.find((p) => p.id === selectedProjectId)
    : undefined;

  const routeBreadcrumb =
    activeRoute === "projects" && selectedProject
      ? `Projects / ${selectedProject.name}`
      : activeItem.label;

  const viewKey =
    activeRoute === "projects" && selectedProjectId
      ? `project:${selectedProjectId}`
      : activeRoute;

  const renderPage = () => {
    if (activeRoute === "overview") {
      return (
        <OverviewPage
          onNavigate={handleSelectRoute}
          onOpenProject={handleOpenProject}
          onLaunchCopilot={handleLaunchCopilot}
        />
      );
    }
    if (activeRoute === "projects") {
      if (selectedProjectId) {
        return (
          <ProjectDetailPage
            projectId={selectedProjectId}
            onBackToProjects={() => setSelectedProjectId(null)}
            onNavigate={handleSelectRoute}
          />
        );
      }
      return <ProjectsPage onOpenProject={handleOpenProject} />;
    }
    if (activeRoute === "product-roadmaps") {
      return <RoadmapsPage onOpenProject={handleOpenProject} />;
    }
    if (activeRoute === "prioritization") {
      return <PrioritizationPage onOpenProject={handleOpenProject} />;
    }
    if (activeRoute === "releases") {
      return <ReleasesPage onOpenProject={handleOpenProject} />;
    }
    if (activeRoute === "analytics") {
      return <AnalyticsPage onOpenProject={handleOpenProject} />;
    }
    if (activeRoute === "ai-copilot") {
      return (
        <AICopilotPage
          initialPrompt={copilotPrompt}
          onConsumeInitialPrompt={() => setCopilotPrompt(null)}
        />
      );
    }
    if (activeRoute === "prd-studio") {
      return <PRDStudioPage />;
    }
    if (activeRoute === "strategy-studio") {
      return <StrategyStudioPage />;
    }
    if (activeRoute === "research-studio") {
      return <ResearchStudioPage />;
    }
    if (activeRoute === "competitor-intelligence") {
      return <CompetitorIntelligencePage onOpenProject={handleOpenProject} />;
    }
    if (activeRoute === "settings") {
      return <SettingsPage />;
    }
    return (
      <ModulePlaceholderPage
        item={activeItem}
        activeWorkspace={activeWorkspace}
        copilotPrompt={copilotPrompt}
        onClearCopilotPrompt={() => setCopilotPrompt(null)}
        onNavigate={handleSelectRoute}
      />
    );
  };

  return (
    <AppShell
      activeRoute={activeRoute}
      onSelectRoute={handleSelectRoute}
      activeWorkspace={activeWorkspace}
      onSelectWorkspace={handleSelectWorkspace}
      routeBreadcrumb={routeBreadcrumb}
      viewKey={viewKey}
      workspaceError={error}
      onRetryWorkspace={() => void refresh()}
    >
      {renderPage()}
    </AppShell>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <WorkspaceProvider>
          <TooltipProvider delayDuration={200}>
            <WorkspaceRouter />
            <Toaster />
          </TooltipProvider>
        </WorkspaceProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}

export default App;
