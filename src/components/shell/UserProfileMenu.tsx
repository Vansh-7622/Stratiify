import { HelpCircle, Settings, User } from "lucide-react";
import type { NavRouteId } from "@/config/navigation";
import {
  Avatar,
  AvatarFallback,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui";

interface UserProfileMenuProps {
  onNavigate: (route: NavRouteId) => void;
}

export function UserProfileMenu({ onNavigate }: UserProfileMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Open user profile menu"
          className="inline-flex items-center gap-2 rounded-full p-0.5 text-left transition-colors hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Avatar size="md">
            <AvatarFallback>KP</AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-0.5">
            <p className="text-body font-medium text-foreground">Kavya Patel</p>
            <p className="text-supporting text-muted-foreground">
              VP of Product · Core Platform
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => onNavigate("settings")}>
          <User className="h-4 w-4 text-muted-foreground" />
          <span>Profile & Preferences</span>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onNavigate("settings")}>
          <Settings className="h-4 w-4 text-muted-foreground" />
          <span>Workspace Settings</span>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onNavigate("help-support")}>
          <HelpCircle className="h-4 w-4 text-muted-foreground" />
          <span>Help and Support</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

