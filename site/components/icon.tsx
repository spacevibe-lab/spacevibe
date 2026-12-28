import { Activity, BookOpen, Bot, ChartColumn, Gauge, HardDrive, Inbox, Plug, Scale, Settings, Terminal, Webhook, Zap, type LucideIcon } from "lucide-react";

import type { PageKey } from "./content";

/** The icons of the app's own sidebar. */
const ICONS: Record<PageKey, LucideIcon> = {
  inbox: Inbox,
  hooks: Webhook,
  rules: Scale,
  mcp: Plug,
  skills: Zap,
  subagents: Bot,
  limits: Gauge,
  usage: ChartColumn,
  activity: Activity,
  storage: HardDrive,
  agents: Terminal,
  how: BookOpen,
  settings: Settings,
};

export function PageIcon({ page }: { page: PageKey }) {
  const Icon = ICONS[page];
  return <Icon size={16} strokeWidth={1.75} aria-hidden="true" />;
}
