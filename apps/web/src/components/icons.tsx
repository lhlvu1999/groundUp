import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Briefcase,
  Check,
  ChartLine,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Ellipsis,
  House,
  Info,
  ListChecks,
  LoaderCircle,
  Lock,
  Minus,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/**
 * One icon family (Lucide) with one stroke weight (DESIGN_SYSTEM.md §19). Icons are
 * decorative here: meaning is always carried by adjacent text, never by the icon alone.
 */

export type IconComponent = LucideIcon;

export const icons = {
  home: House,
  business: Briefcase,
  decisions: ListChecks,
  insights: ChartLine,
  more: Ellipsis,
  up: ArrowUp,
  down: ArrowDown,
  back: ArrowLeft,
  flat: Minus,
  risk: TriangleAlert,
  check: Check,
  checkCircle: CircleCheck,
  alert: CircleAlert,
  info: Info,
  close: X,
  chevronRight: ChevronRight,
  chevronDown: ChevronDown,
  spinner: LoaderCircle,
  lock: Lock,
  trendUp: TrendingUp,
  trendDown: TrendingDown,
} as const;

export type IconName = keyof typeof icons;

export function Icon({
  name,
  size = 20,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  const Svg = icons[name];
  return (
    <Svg
      size={size}
      strokeWidth={1.75}
      aria-hidden="true"
      focusable="false"
      {...(className ? { className } : {})}
    />
  );
}
