import * as DialogPrimitive from "@radix-ui/react-dialog";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import {
  AI_STUDIO_NAV,
  BOTTOM_NAV,
  WORKSPACE_NAV,
  type NavItem,
  type NavRouteId,
} from "@/config/navigation";
import { cn } from "@/lib/utils";
import { TRANSITION_SIDEBAR } from "@/lib/motion";

interface MobileNavDrawerProps {
  open: boolean;
  activeRoute: NavRouteId;
  onOpenChange: (open: boolean) => void;
  onSelectRoute: (route: NavRouteId) => void;
}

function MobileNavGroup({
  title,
  items,
  activeRoute,
  onSelect,
}: {
  title?: string;
  items: NavItem[];
  activeRoute: NavRouteId;
  onSelect: (route: NavRouteId) => void;
}) {
  return (
    <div>
      {title && (
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {title}
        </p>
      )}
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-10 w-full items-center gap-3 rounded-md px-3 text-body font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-accent/12 text-foreground"
                  : "text-muted-foreground hover:bg-surface-secondary hover:text-foreground"
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full bg-accent"
                />
              )}
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  active ? "text-accent" : "text-muted-foreground"
                )}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MobileNavDrawer({
  open,
  activeRoute,
  onOpenChange,
  onSelectRoute,
}: MobileNavDrawerProps) {
  const handleSelect = (route: NavRouteId) => {
    onSelectRoute(route);
    onOpenChange(false);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay asChild>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={TRANSITION_SIDEBAR}
            className="fixed inset-0 z-50 bg-foreground/20 backdrop-blur-[2px] dark:bg-black/55 md:hidden"
          />
        </DialogPrimitive.Overlay>
        <DialogPrimitive.Content asChild>
          <motion.aside
            aria-label="Mobile navigation"
            initial={{ x: -248 }}
            animate={{ x: 0 }}
            transition={TRANSITION_SIDEBAR}
            className="fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r border-border bg-surface outline-none md:hidden"
          >
            <DialogPrimitive.Title className="sr-only">
              STRATIIFY Navigation
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">
              Select a workspace section or AI Studio tool.
            </DialogPrimitive.Description>

            <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
              <span className="text-[15px] font-semibold tracking-[0.14em] text-foreground">
                STRATIIFY
              </span>
              <DialogPrimitive.Close
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-4 w-4" />
              </DialogPrimitive.Close>
            </div>

            <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5 scrollbar-calm">
              <MobileNavGroup
                title="Workspace"
                items={WORKSPACE_NAV}
                activeRoute={activeRoute}
                onSelect={handleSelect}
              />
              <MobileNavGroup
                title="AI Studio"
                items={AI_STUDIO_NAV}
                activeRoute={activeRoute}
                onSelect={handleSelect}
              />
            </nav>

            <div className="shrink-0 border-t border-border px-3 py-3">
              <MobileNavGroup
                items={BOTTOM_NAV}
                activeRoute={activeRoute}
                onSelect={handleSelect}
              />
            </div>
          </motion.aside>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

