import * as React from "react";
import { BarChart3, Info, RefreshCw } from "lucide-react";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  analyticsService,
  type AnalyticsDataset,
  type AnalyticsTimeRange,
} from "@/services/analyticsService";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Progress,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";

type TrendMetricKey = "activeUsers" | "engagedSessions" | "conversionRate";

interface AnalyticsPageProps {
  onOpenProject: (projectId: string) => void;
}

export function AnalyticsPage({ onOpenProject }: AnalyticsPageProps) {
  const { activeWorkspace, projects, features } = useWorkspace();

  const [range, setRange] = React.useState<AnalyticsTimeRange>("30d");
  const [projectId, setProjectId] = React.useState<string>("all");
  const [trendMetric, setTrendMetric] =
    React.useState<TrendMetricKey>("activeUsers");
  const [selectedPointIdx, setSelectedPointIdx] = React.useState<number | null>(
    null
  );
  const [dataset, setDataset] = React.useState<AnalyticsDataset | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);
    void analyticsService
      .getWorkspaceAnalytics({
        workspaceId: activeWorkspace.id,
        range,
        projectId,
        projects,
        features,
      })
      .then((res) => {
        if (cancelled) return;
        setDataset(res);
        setSelectedPointIdx(res.trends.length - 1);
      })
      .catch((err) => {
        if (cancelled) return;
        setDataset(null);
        setLoadError(
          err instanceof Error
            ? err.message
            : "Unable to load analytics dataset from MongoDB."
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeWorkspace.id, range, projectId, projects, features, reloadNonce]);

  const activePoint =
    dataset && selectedPointIdx !== null
      ? dataset.trends[selectedPointIdx] ??
        dataset.trends[dataset.trends.length - 1]
      : dataset?.trends[dataset.trends.length - 1];

  const renderTrendChart = () => {
    if (!dataset || dataset.trends.length === 0) return null;
    const values = dataset.trends.map((t) => t[trendMetric]);
    const maxVal = Math.max(...values, 1);
    const minVal = Math.min(...values, 0);
    const span = Math.max(1, maxVal - minVal);

    const width = 640;
    const height = 200;
    const padX = 28;
    const padY = 20;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const coords = dataset.trends.map((point, idx) => {
      const x =
        dataset.trends.length === 1
          ? padX + innerW / 2
          : padX + (idx / (dataset.trends.length - 1)) * innerW;
      const normalized = (point[trendMetric] - minVal) / span;
      const y = padY + innerH - normalized * innerH;
      return { x, y, point, idx };
    });

    const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(" ");

    return (
      <div className="space-y-3">
        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Growth and engagement trend chart (demo data)"
            className="h-52 w-full"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((step) => {
              const y = padY + step * innerH;
              return (
                <line
                  key={step}
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  className="text-border"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              );
            })}

            <polyline
              fill="none"
              stroke="rgb(var(--color-accent))"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />

            {coords.map(({ x, y, point, idx }) => {
              const isSelected = selectedPointIdx === idx;
              return (
                <g key={point.label}>
                  <circle
                    cx={x}
                    cy={y}
                    r={isSelected ? 5.5 : 4}
                    fill={
                      isSelected
                        ? "rgb(var(--color-accent))"
                        : "rgb(var(--color-surface))"
                    }
                    stroke="rgb(var(--color-accent))"
                    strokeWidth="2"
                    className="cursor-pointer"
                    onClick={() => setSelectedPointIdx(idx)}
                  />
                  <text
                    x={x}
                    y={height - 4}
                    textAnchor="middle"
                    className="fill-muted-foreground text-[11px]"
                  >
                    {point.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {activePoint && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background px-3.5 py-2 text-supporting">
            <span className="font-medium text-foreground">
              {activePoint.label} Snapshot (Demo)
            </span>
            <div className="flex flex-wrap items-center gap-4 text-muted-foreground">
              <span>
                Active Users:{" "}
                <strong className="text-foreground">
                  {activePoint.activeUsers.toLocaleString()}
                </strong>
              </span>
              <span>
                Engaged Sessions:{" "}
                <strong className="text-foreground">
                  {activePoint.engagedSessions.toLocaleString()}
                </strong>
              </span>
              <span>
                Conversion:{" "}
                <strong className="text-foreground">
                  {activePoint.conversionRate}%
                </strong>
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="warning">DEMO DATA</Badge>
            <span className="text-supporting text-muted-foreground">
              {activeWorkspace.name}
            </span>
          </div>
          <h1 className="text-page-heading text-foreground">
            Product Analytics
          </h1>
          <p className="text-body text-muted-foreground">
            Explore simulated active user, engagement, adoption, retention, and
            conversion trends scoped to workspace projects.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:flex sm:items-center">
          <div className="sm:w-52">
            <Select
              aria-label="Filter analytics by project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              options={[
                { value: "all", label: "All workspace projects" },
                ...projects.map((p) => ({ value: p.id, label: p.name })),
              ]}
            />
          </div>
          <div className="sm:w-36">
            <Select
              aria-label="Select analytics time range"
              value={range}
              onChange={(e) => setRange(e.target.value as AnalyticsTimeRange)}
              options={[
                { value: "7d", label: "Last 7 days" },
                { value: "30d", label: "Last 30 days" },
                { value: "90d", label: "Last 90 days" },
              ]}
            />
          </div>
        </div>
      </header>

      {/* Demo Data Notice */}
      <div className="flex items-start gap-2.5 rounded-lg border border-warning/35 bg-warning/10 px-4 py-3 text-supporting text-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
        <p>
          <strong>DEMO DATA:</strong> Values shown below are simulated sample
          datasets generated via{" "}
          <code className="rounded bg-surface px-1 py-0.5 text-[11px]">
            analyticsService
          </code>
          . Connect an external telemetry pipeline in a later phase to replace
          sample metrics with live production events.
        </p>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-body text-destructive"
        >
          <span>{loadError}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReloadNonce((n) => n + 1)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      ) : isLoading || !dataset ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-supporting text-muted-foreground">
                    Active Users
                  </span>
                  <Badge variant="outline">Demo</Badge>
                </div>
                <p className="text-section-heading text-foreground">
                  {dataset.summary.activeUsers.toLocaleString()}
                </p>
                <p className="text-supporting text-success">
                  {dataset.summary.activeUsersDelta}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-supporting text-muted-foreground">
                    User Engagement
                  </span>
                  <Badge variant="outline">Demo</Badge>
                </div>
                <p className="text-section-heading text-foreground">
                  {dataset.summary.engagementRate}%
                </p>
                <p className="text-supporting text-muted-foreground">
                  Avg {dataset.summary.avgSessionMinutes}m session
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-supporting text-muted-foreground">
                    Week-4 Retention
                  </span>
                  <Badge variant="outline">Demo</Badge>
                </div>
                <p className="text-section-heading text-foreground">
                  {dataset.summary.retentionWeek4}%
                </p>
                <p className="text-supporting text-muted-foreground">
                  Cohort benchmark
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-supporting text-muted-foreground">
                    Conversion & Growth
                  </span>
                  <Badge variant="outline">Demo</Badge>
                </div>
                <p className="text-section-heading text-foreground">
                  {dataset.summary.conversionRate}%
                </p>
                <p className="text-supporting text-accent">
                  +{dataset.summary.growthPercent}% period trend
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Growth Trend Chart + Conversion Funnel */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-8">
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Growth & Engagement Trends</CardTitle>
                  <CardDescription>
                    Click any data point to inspect period values (DEMO DATA).
                  </CardDescription>
                </div>
                <div className="w-full sm:w-48">
                  <Select
                    aria-label="Select chart metric"
                    value={trendMetric}
                    onChange={(e) =>
                      setTrendMetric(e.target.value as TrendMetricKey)
                    }
                    options={[
                      { value: "activeUsers", label: "Active Users" },
                      { value: "engagedSessions", label: "Engaged Sessions" },
                      { value: "conversionRate", label: "Conversion (%)" },
                    ]}
                  />
                </div>
              </CardHeader>
              <CardContent>{renderTrendChart()}</CardContent>
            </Card>

            <Card className="lg:col-span-4">
              <CardHeader>
                <CardTitle>Conversion Funnel</CardTitle>
                <CardDescription>
                  Workspace activation stages (DEMO DATA).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {dataset.conversionFunnel.map((stage) => (
                  <div key={stage.step} className="space-y-1.5">
                    <div className="flex items-center justify-between text-supporting">
                      <span className="font-medium text-foreground">
                        {stage.step}
                      </span>
                      <span className="text-muted-foreground">
                        {stage.users.toLocaleString()} ({stage.ratePercent}%)
                      </span>
                    </div>
                    <Progress value={stage.ratePercent} label={stage.step} />
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Feature Adoption (Linked to Central Feature Records) + Retention Cohorts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>Feature Adoption</CardTitle>
                <CardDescription>
                  Simulated adoption mapped to your active project features.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3.5">
                {dataset.featureAdoption.length === 0 ? (
                  <div className="flex items-center gap-2 text-body text-muted-foreground">
                    <BarChart3 className="h-4 w-4" />
                    <span>No features scoped under this project filter.</span>
                  </div>
                ) : (
                  dataset.featureAdoption.map((row) => (
                    <div key={row.featureId} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-supporting">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">
                            {row.featureName}
                          </p>
                          <button
                            type="button"
                            onClick={() => onOpenProject(row.projectId)}
                            className="text-accent hover:underline"
                          >
                            {row.projectName}
                          </button>
                        </div>
                        <span className="shrink-0 font-medium text-foreground">
                          {row.adoptionPercent}% ({row.weeklyActiveTeams} teams)
                        </span>
                      </div>
                      <Progress
                        value={row.adoptionPercent}
                        label={`${row.featureName} adoption`}
                      />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>Retention Cohorts</CardTitle>
                <CardDescription>
                  Weekly workspace retention percentages (DEMO DATA).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Cohort</TableHead>
                      <TableHead className="text-right">Week 1</TableHead>
                      <TableHead className="text-right">Week 2</TableHead>
                      <TableHead className="text-right">Week 4</TableHead>
                      <TableHead className="text-right">Week 8</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dataset.retentionCohorts.map((row) => (
                      <TableRow key={row.cohort}>
                        <TableCell className="font-medium text-foreground">
                          {row.cohort}
                        </TableCell>
                        <TableCell className="text-right">
                          {row.week1}%
                        </TableCell>
                        <TableCell className="text-right">
                          {row.week2}%
                        </TableCell>
                        <TableCell className="text-right">
                          {row.week4}%
                        </TableCell>
                        <TableCell className="text-right">
                          {row.week8}%
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
