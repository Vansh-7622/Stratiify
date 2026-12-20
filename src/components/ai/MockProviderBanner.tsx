import { Info } from "lucide-react";
import { Badge } from "@/components/ui";

interface MockProviderBannerProps {
  label?: string;
  note?: string;
}

export function MockProviderBanner({
  label = "Mock AI Provider",
  note = "Outputs are structured sample responses generated locally. Backend OpenAI integration will activate in a later phase.",
}: MockProviderBannerProps) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-border bg-surface-secondary/70 px-3.5 py-2.5 text-supporting text-muted-foreground">
      <Badge variant="accent" className="shrink-0">
        {label}
      </Badge>
      <span className="inline-flex items-center gap-1.5 min-w-0">
        <Info className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span>{note}</span>
      </span>
    </div>
  );
}

