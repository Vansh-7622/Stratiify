import * as React from "react";
import {
  Check,
  Download,
  HardDriveUpload,
  Monitor,
  Moon,
  RotateCcw,
  Sun,
} from "lucide-react";
import { useTheme, type ThemePreference } from "@/context/ThemeContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { apiPost } from "@/lib/apiClient";
import {
  exportLocalStorageBackup,
  type WorkspaceBackupPayload,
} from "@/services/workspaceService";
import { cn } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  toast,
} from "@/components/ui";

const THEME_CARDS: {
  id: ThemePreference;
  label: string;
  description: string;
  icon: typeof Sun;
}[] = [
  {
    id: "light",
    label: "Light",
    description: "Warm paper canvas (#F8F7F2) with soft crisp surfaces.",
    icon: Sun,
  },
  {
    id: "dark",
    label: "Dark",
    description: "Deep charcoal canvas (#191918) with calm contrast.",
    icon: Moon,
  },
  {
    id: "system",
    label: "System",
    description: "Automatically follows your operating system preference.",
    icon: Monitor,
  },
];

export function SettingsPage() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { activeWorkspace, resetDemoData } = useWorkspace();
  const [confirmResetOpen, setConfirmResetOpen] = React.useState(false);

  const [backupPreview, setBackupPreview] =
    React.useState<WorkspaceBackupPayload | null>(null);
  const [isSavingBackup, setIsSavingBackup] = React.useState(false);
  const [savedBackupPath, setSavedBackupPath] = React.useState<string | null>(
    null
  );

  React.useEffect(() => {
    let cancelled = false;
    void exportLocalStorageBackup().then((payload) => {
      if (!cancelled) setBackupPreview(payload);
    });
    return () => {
      cancelled = true;
    };
  }, [activeWorkspace.id]);

  const handleDownloadBackup = async () => {
    const payload = await exportLocalStorageBackup();
    setBackupPreview(payload);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "stratiify-live-workspace-backup.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast({
      title: "Backup JSON downloaded",
      description: `Exported ${payload.counts.projects} projects and ${payload.counts.tasks} tasks.`,
      variant: "accent",
    });
  };

  const handleSaveBackupToServer = async () => {
    setIsSavingBackup(true);
    try {
      const payload = await exportLocalStorageBackup();
      setBackupPreview(payload);
      const json = await apiPost<{
        saved?: boolean;
        filePath?: string;
      }>("/migration/save-live-backup", payload, {
        workspaceId: activeWorkspace.id,
      });
      if (!json.saved) {
        throw new Error("Failed to save backup file to server.");
      }
      setSavedBackupPath(
        json.filePath ?? "server/backups/stratiify-live-workspace-backup.json"
      );
      toast({
        title: "Live browser backup saved",
        description:
          json.filePath ??
          "server/backups/stratiify-live-workspace-backup.json",
        variant: "accent",
      });
    } catch (err) {
      toast({
        title: "Unable to save backup to server",
        description:
          err instanceof Error
            ? err.message
            : "Ensure the Express backend is running on port 5001.",
        variant: "destructive",
      });
    } finally {
      setIsSavingBackup(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="space-y-1.5 border-b border-border pb-6">
        <h1 className="text-page-heading text-foreground">Settings</h1>
        <p className="text-body text-muted-foreground">
          Configure appearance and workspace defaults. Preferences persist
          across refreshes.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>
            Choose how STRATIIFY looks on this device. Active theme:{" "}
            <span className="font-medium capitalize text-foreground">
              {resolvedTheme}
            </span>
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {THEME_CARDS.map((option) => {
              const Icon = option.icon;
              const selected = theme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setTheme(option.id)}
                  aria-pressed={selected}
                  className={cn(
                    "flex flex-col items-start gap-2 rounded-lg border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "border-accent bg-accent/10"
                      : "border-border bg-background hover:bg-surface-secondary"
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <Icon
                      className={cn(
                        "h-4 w-4",
                        selected ? "text-accent" : "text-muted-foreground"
                      )}
                    />
                    {selected && <Check className="h-4 w-4 text-accent" />}
                  </div>
                  <div>
                    <p className="text-body font-medium text-foreground">
                      {option.label}
                    </p>
                    <p className="mt-0.5 text-supporting text-muted-foreground">
                      {option.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Active Workspace & Local Data</CardTitle>
          <CardDescription>
            Local mock data persists in browser storage until backend services
            are connected in a later phase.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-body font-medium text-foreground">
                {activeWorkspace.name}
              </p>
              <Badge variant="accent">{activeWorkspace.plan}</Badge>
            </div>
            <p className="mt-0.5 text-supporting text-muted-foreground">
              STRATIIFY — The Intelligence Behind Great Products.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmResetOpen(true)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Sample Data
          </Button>
        </CardContent>
      </Card>

      {/* Read-Only Live Browser Workspace Backup Export */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Live Browser Workspace Backup</CardTitle>
            <Badge variant="neutral">Read-Only Export · No DB Import</Badge>
          </div>
          <CardDescription>
            Inspect and export your current browser localStorage records safely
            without modifying or deleting any data. Ownership metadata remains
            marked as unverified until authentication is implemented.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {backupPreview && (
            <div className="space-y-3 rounded-lg border border-border bg-background p-4 text-supporting">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  Source:{" "}
                  <strong className="text-foreground">
                    {backupPreview.sourceStorageKey}
                  </strong>{" "}
                  ({backupPreview.legacyStatus.mode})
                </span>
                <Badge variant="warning">
                  Ownership: {backupPreview.ownership.status}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                {[
                  ["Projects", backupPreview.counts.projects],
                  ["Tasks", backupPreview.counts.tasks],
                  ["Milestones", backupPreview.counts.milestones],
                  ["Features", backupPreview.counts.features],
                  ["Roadmap", backupPreview.counts.roadmapItems],
                  ["Releases", backupPreview.counts.releases],
                  ["Competitors", backupPreview.counts.competitors],
                  ["Activities", backupPreview.counts.activities],
                  ["Conversations", backupPreview.counts.conversations],
                  ["PRDs", backupPreview.counts.prds],
                  ["Strategies", backupPreview.counts.strategies],
                  ["Research", backupPreview.counts.researches],
                ].map(([label, count]) => (
                  <div
                    key={label}
                    className="rounded-md border border-border bg-surface px-2.5 py-1.5"
                  >
                    <p className="text-muted-foreground">{label}</p>
                    <p className="text-body font-medium text-foreground">
                      {count}
                    </p>
                  </div>
                ))}
              </div>

              <p className="text-muted-foreground">
                Detected keys:{" "}
                {backupPreview.presentStorageKeys.length > 0
                  ? backupPreview.presentStorageKeys.join(", ")
                  : "None yet (using workspace seed defaults)"}
              </p>

              {savedBackupPath && (
                <p className="font-medium text-success">
                  Saved backup to: {savedBackupPath}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              size="sm"
              disabled={isSavingBackup}
              onClick={() => void handleSaveBackupToServer()}
            >
              <HardDriveUpload className="h-3.5 w-3.5" />
              {isSavingBackup
                ? "Saving Backup..."
                : "Save Live Backup to Server"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleDownloadBackup()}
            >
              <Download className="h-3.5 w-3.5" />
              Download Backup JSON
            </Button>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmResetOpen}
        onOpenChange={setConfirmResetOpen}
        title="Reset sample workspace data?"
        description="This restores the initial sample projects, tasks, milestones, and activity history across all workspaces."
        confirmLabel="Reset Data"
        onConfirm={async () => {
          try {
            await resetDemoData();
            toast({
              title: "Sample data restored",
              description:
                "All workspaces have been reset to initial sample data.",
              variant: "accent",
            });
          } catch (err) {
            toast({
              title: "MongoDB data preserved",
              description:
                err instanceof Error
                  ? err.message
                  : "Sample reset is disabled while connected to MongoDB.",
              variant: "destructive",
            });
          }
        }}
      />
    </div>
  );
}
