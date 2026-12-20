import { ChevronsUpDown } from "lucide-react";
import { WORKSPACES, type WorkspaceOption } from "@/config/navigation";
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui";

interface WorkspaceSelectorProps {
  activeWorkspace: WorkspaceOption;
  onSelectWorkspace: (workspace: WorkspaceOption) => void;
}

export function WorkspaceSelector({
  activeWorkspace,
  onSelectWorkspace,
}: WorkspaceSelectorProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label="Select workspace"
          className="h-8 gap-2 border-border bg-surface px-2.5 text-body font-medium text-foreground hover:bg-surface-secondary"
        >
          <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
          <span className="max-w-[140px] truncate sm:max-w-[180px]">
            {activeWorkspace.name}
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={activeWorkspace.id}
          onValueChange={(id) => {
            const match = WORKSPACES.find((w) => w.id === id);
            if (match) onSelectWorkspace(match);
          }}
        >
          {WORKSPACES.map((workspace) => (
            <DropdownMenuRadioItem
              key={workspace.id}
              value={workspace.id}
              className="flex items-center justify-between pr-2"
            >
              <span className="truncate">{workspace.name}</span>
              <Badge variant="neutral" className="ml-2 px-1.5 py-0 text-[11px]">
                {workspace.plan}
              </Badge>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

