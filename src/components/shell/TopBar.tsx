import { Menu } from "lucide-react";
import type { NavRouteId, WorkspaceOption } from "@/config/navigation";
import { Button } from "@/components/ui";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { UserProfileMenu } from "./UserProfileMenu";
import { WorkspaceSelector } from "./WorkspaceSelector";

interface TopBarProps {
  activeRouteLabel: string;
  activeWorkspace: WorkspaceOption;
  onSelectWorkspace: (workspace: WorkspaceOption) => void;
  onOpenMobileMenu: () => void;
  onNavigate: (route: NavRouteId) => void;
}

export function TopBar({
  activeRouteLabel,
  activeWorkspace,
  onSelectWorkspace,
  onOpenMobileMenu,
  onNavigate,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="md:hidden text-muted-foreground hover:text-foreground"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <WorkspaceSelector
          activeWorkspace={activeWorkspace}
          onSelectWorkspace={onSelectWorkspace}
        />

        <span
          aria-hidden="true"
          className="hidden h-4 w-px bg-border sm:inline-block"
        />
        <span className="hidden truncate text-body text-muted-foreground sm:inline-block">
          {activeRouteLabel}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <ThemeSwitcher />
        <UserProfileMenu onNavigate={onNavigate} />
      </div>
    </header>
  );
}

