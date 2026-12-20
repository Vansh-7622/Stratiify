import { motion } from "framer-motion";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import {
  AI_STUDIO_NAV,
  BOTTOM_NAV,
  WORKSPACE_NAV,
  type NavItem,
  type NavRouteId,
} from "@/config/navigation";
import { cn } from "@/lib/utils";
import { TRANSITION_SIDEBAR } from "@/lib/motion";
import {
  Button,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui";

interface SidebarProps {
  activeRoute: NavRouteId;
  collapsed: boolean;
  onSelectRoute: (route: NavRouteId) => void;
  onToggleCollapse: () => void;
}

interface SidebarNavButtonProps {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onClick: () => void;
}

function SidebarNavButton({
  item,
  active,
  collapsed,
  onClick,
}: SidebarNavButtonProps) {
  const Icon = item.icon;

  const button = (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex w-full items-center rounded-md text-body font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        collapsed ? "h-10 justify-center px-0" : "h-9 gap-3 px-3",
        active
          ? "bg-accent/12 text-foreground"
          : "text-muted-foreground hover:bg-surface-secondary hover:text-foreground"
      )}
    >
      {active && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r-full bg-accent"
        />
      )}
      <Icon
        className={cn(
          "h-4 w-4 shrink-0 transition-colors",
          active
            ? "text-accent"
            : "text-muted-foreground group-hover:text-foreground"
        )}
      />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </button>
  );

  if (!collapsed) return button;

  return (
    <Tooltip delayDuration={120}>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>
        {item.label}
      </TooltipContent>
    </Tooltip>
  );
}

export function Sidebar({
  activeRoute,
  collapsed,
  onSelectRoute,
  onToggleCollapse,
}: SidebarProps) {
  return (
    <motion.aside
      aria-label="Primary navigation"
      initial={false}
      animate={{ width: collapsed ? 72 : 248 }}
      transition={TRANSITION_SIDEBAR}
      className="hidden md:flex shrink-0 flex-col border-r border-border bg-surface select-none overflow-hidden"
    >
      {/* Top wordmark + collapse toggle matching 64px topbar height */}
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-border",
          collapsed ? "justify-center px-2" : "justify-between px-4"
        )}
      >
        {!collapsed ? (
          <div className="flex min-w-0 flex-col">
            <span className="text-[15px] font-semibold tracking-[0.14em] text-foreground">
              STRATIIFY
            </span>
          </div>
        ) : (
          <Tooltip delayDuration={120}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Expand sidebar"
                className="flex h-9 w-9 items-center justify-center rounded-md text-[15px] font-semibold tracking-[0.06em] text-foreground transition-colors hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                S
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={10}>
              Expand sidebar (STRATIIFY)
            </TooltipContent>
          </Tooltip>
        )}

        {!collapsed && (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                className="text-muted-foreground hover:text-foreground"
              >
                <PanelLeftClose className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Collapse sidebar</TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Scrollable nav groups */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5 scrollbar-calm">
        <div>
          {!collapsed ? (
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Workspace
            </p>
          ) : (
            <div className="mb-2 h-px bg-border/60 mx-2" aria-hidden="true" />
          )}
          <div className="space-y-0.5">
            {WORKSPACE_NAV.map((item) => (
              <SidebarNavButton
                key={item.id}
                item={item}
                active={activeRoute === item.id}
                collapsed={collapsed}
                onClick={() => onSelectRoute(item.id)}
              />
            ))}
          </div>
        </div>

        <div>
          {!collapsed ? (
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              AI Studio
            </p>
          ) : (
            <div className="mb-2 h-px bg-border/60 mx-2" aria-hidden="true" />
          )}
          <div className="space-y-0.5">
            {AI_STUDIO_NAV.map((item) => (
              <SidebarNavButton
                key={item.id}
                item={item}
                active={activeRoute === item.id}
                collapsed={collapsed}
                onClick={() => onSelectRoute(item.id)}
              />
            ))}
          </div>
        </div>
      </nav>

      {/* Bottom section */}
      <div className="shrink-0 border-t border-border px-3 py-3">
        <div className="space-y-0.5">
          {BOTTOM_NAV.map((item) => (
            <SidebarNavButton
              key={item.id}
              item={item}
              active={activeRoute === item.id}
              collapsed={collapsed}
              onClick={() => onSelectRoute(item.id)}
            />
          ))}
        </div>

        {collapsed && (
          <div className="mt-2 flex justify-center">
            <Tooltip delayDuration={120}>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={onToggleCollapse}
                  aria-label="Expand sidebar"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={10}>
                Expand sidebar
              </TooltipContent>
            </Tooltip>
          </div>
        )}
      </div>
    </motion.aside>
  );
}

