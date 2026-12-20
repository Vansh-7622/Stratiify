import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { RefreshCw } from "lucide-react";
import {
  NAV_ITEMS,
  WORKSPACES,
  type NavRouteId,
  type WorkspaceOption,
} from "@/config/navigation";
import { TRANSITION_PAGE } from "@/lib/motion";
import { Button } from "@/components/ui";
import { MobileNavDrawer } from "./MobileNavDrawer";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

interface AppShellProps {
  activeRoute: NavRouteId;
  onSelectRoute: (route: NavRouteId) => void;
  activeWorkspace?: WorkspaceOption;
  onSelectWorkspace?: (workspace: WorkspaceOption) => void;
  routeBreadcrumb?: string;
  viewKey?: string;
  workspaceError?: string | null;
  onRetryWorkspace?: () => void;
  children: React.ReactNode;
}

export function AppShell({
  activeRoute,
  onSelectRoute,
  activeWorkspace: controlledWorkspace,
  onSelectWorkspace: controlledOnSelectWorkspace,
  routeBreadcrumb,
  viewKey,
  workspaceError,
  onRetryWorkspace,
  children,
}: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [internalWorkspace, setInternalWorkspace] =
    React.useState<WorkspaceOption>(WORKSPACES[0]);

  const activeWorkspace = controlledWorkspace ?? internalWorkspace;
  const handleWorkspaceChange =
    controlledOnSelectWorkspace ?? setInternalWorkspace;

  const activeItem =
    NAV_ITEMS.find((item) => item.id === activeRoute) ?? NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      <Sidebar
        activeRoute={activeRoute}
        collapsed={sidebarCollapsed}
        onSelectRoute={onSelectRoute}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
      />

      <MobileNavDrawer
        open={mobileMenuOpen}
        activeRoute={activeRoute}
        onOpenChange={setMobileMenuOpen}
        onSelectRoute={onSelectRoute}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeRouteLabel={routeBreadcrumb ?? activeItem.label}
          activeWorkspace={activeWorkspace}
          onSelectWorkspace={handleWorkspaceChange}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={onSelectRoute}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          <div className="mx-auto w-full max-w-[1160px] min-w-0">
            {workspaceError && (
              <div
                role="alert"
                className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-body text-destructive"
              >
                <span>{workspaceError}</span>
                {onRetryWorkspace && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onRetryWorkspace}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </Button>
                )}
              </div>
            )}
            <AnimatePresence mode="wait">
              <motion.div
                key={viewKey ?? activeRoute}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={TRANSITION_PAGE}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}
