import {
  Briefcase,
  CalendarCheck,
  ClipboardList,
  FileText,
  Folder,
  GraduationCap,
  Landmark,
  LayoutGrid,
  Newspaper,
  Package,
  PiggyBank,
  Plane,
  Shield,
  ShoppingCart,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Curated icon set for categories — keeps the bundle small and predictable. */
export const CATEGORY_ICONS: { value: string; label: string; icon: LucideIcon }[] = [
  { value: "plane", label: "Travel", icon: Plane },
  { value: "landmark", label: "Government", icon: Landmark },
  { value: "clipboard-list", label: "Registration", icon: ClipboardList },
  { value: "graduation-cap", label: "Education", icon: GraduationCap },
  { value: "calendar-check", label: "Appointments", icon: CalendarCheck },
  { value: "piggy-bank", label: "Banking", icon: PiggyBank },
  { value: "layout-grid", label: "Other", icon: LayoutGrid },
  { value: "briefcase", label: "Work", icon: Briefcase },
  { value: "file-text", label: "Documents", icon: FileText },
  { value: "shield", label: "Security", icon: Shield },
  { value: "stethoscope", label: "Health", icon: Stethoscope },
  { value: "shopping-cart", label: "Shopping", icon: ShoppingCart },
  { value: "package", label: "Delivery", icon: Package },
  { value: "newspaper", label: "News", icon: Newspaper },
  { value: "folder", label: "Folder", icon: Folder },
];

const ICON_BY_VALUE = new Map(CATEGORY_ICONS.map((entry) => [entry.value, entry.icon]));

export function CategoryGlyph({
  name,
  className,
  fallback = Folder,
}: {
  name?: string | null;
  className?: string;
  fallback?: LucideIcon;
}) {
  const Icon = ICON_BY_VALUE.get(name ?? "") ?? fallback;
  return <Icon className={cn("size-4", className)} aria-hidden="true" />;
}

/** Category colours offered in the editor. */
export const CATEGORY_COLORS = [
  "#0ea5e9",
  "#0d9488",
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#f59e0b",
  "#10b981",
  "#14b8a6",
  "#64748b",
];
