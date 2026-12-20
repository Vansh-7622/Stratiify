import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  BookOpen,
  Compass,
  FileText,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  Lightbulb,
  Map,
  Package,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Swords,
} from "lucide-react";

export type NavRouteId =
  | "overview"
  | "projects"
  | "ideas-discovery"
  | "product-roadmaps"
  | "prioritization"
  | "releases"
  | "analytics"
  | "ai-copilot"
  | "prd-studio"
  | "research-studio"
  | "strategy-studio"
  | "competitor-intelligence"
  | "settings"
  | "help-support";

export interface NavItem {
  id: NavRouteId;
  label: string;
  icon: LucideIcon;
  section: "WORKSPACE" | "AI STUDIO" | "BOTTOM";
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
    section: "WORKSPACE",
    description: "Unified product management dashboard and workspace pulse.",
  },
  {
    id: "projects",
    label: "Projects",
    icon: FolderKanban,
    section: "WORKSPACE",
    description: "Product initiatives, delivery tracks, and ownership.",
  },
  {
    id: "ideas-discovery",
    label: "Ideas & Discovery",
    icon: Lightbulb,
    section: "WORKSPACE",
    description: "Customer signals, opportunity framing, and discovery notes.",
  },
  {
    id: "product-roadmaps",
    label: "Roadmaps",
    icon: Map,
    section: "WORKSPACE",
    description: "Now / Next / Later horizons, timelines, and dependencies.",
  },
  {
    id: "prioritization",
    label: "Prioritization",
    icon: SlidersHorizontal,
    section: "WORKSPACE",
    description: "RICE and ICE scoring, ranking, and Impact vs Effort matrix.",
  },
  {
    id: "releases",
    label: "Releases",
    icon: Package,
    section: "WORKSPACE",
    description: "Release versions, feature readiness, and launch notes.",
  },
  {
    id: "analytics",
    label: "Analytics",
    icon: BarChart3,
    section: "WORKSPACE",
    description: "Demo adoption metrics, retention cohorts, and growth trends.",
  },
  {
    id: "ai-copilot",
    label: "AI Copilot",
    icon: Sparkles,
    section: "AI STUDIO",
    description: "Context-aware product synthesis and decision support.",
  },
  {
    id: "prd-studio",
    label: "PRD Studio",
    icon: FileText,
    section: "AI STUDIO",
    description: "Structured product requirement authoring and specification review.",
  },
  {
    id: "research-studio",
    label: "Research Studio",
    icon: BookOpen,
    section: "AI STUDIO",
    description: "Interview synthesis, theme clustering, and insight repositories.",
  },
  {
    id: "strategy-studio",
    label: "Strategy Studio",
    icon: Compass,
    section: "AI STUDIO",
    description: "Market positioning, bet evaluation, and strategic memos.",
  },
  {
    id: "competitor-intelligence",
    label: "Competitor Intelligence",
    icon: Swords,
    section: "AI STUDIO",
    description: "Competitor profiles, SWOT analysis, and capability matrix.",
  },
  {
    id: "settings",
    label: "Settings",
    icon: Settings,
    section: "BOTTOM",
    description: "Workspace preferences, appearance, and account configuration.",
  },
  {
    id: "help-support",
    label: "Help and Support",
    icon: HelpCircle,
    section: "BOTTOM",
    description: "Documentation, keyboard shortcuts, and workspace guidance.",
  },
];

export const WORKSPACE_NAV = NAV_ITEMS.filter((item) => item.section === "WORKSPACE");
export const AI_STUDIO_NAV = NAV_ITEMS.filter((item) => item.section === "AI STUDIO");
export const BOTTOM_NAV = NAV_ITEMS.filter((item) => item.section === "BOTTOM");

export interface WorkspaceOption {
  id: string;
  name: string;
  plan: string;
}

export const WORKSPACES: WorkspaceOption[] = [
  { id: "core-platform", name: "Core Platform", plan: "Enterprise" },
  { id: "enterprise-mobile", name: "Enterprise Mobile", plan: "Enterprise" },
  { id: "growth-onboarding", name: "Growth & Onboarding", plan: "Pro" },
];
