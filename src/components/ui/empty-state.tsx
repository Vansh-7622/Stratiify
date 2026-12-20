import * as React from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface px-6 py-12 text-center",
        className
      )}
      {...props}
    >
      {icon && (
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-secondary text-muted-foreground">
          {icon}
        </div>
      )}
      <h3 className="text-component-heading text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-md text-body text-muted-foreground">
        {description}
      </p>
      {action && <div className="mt-5 flex items-center gap-2">{action}</div>}
    </div>
  );
}

