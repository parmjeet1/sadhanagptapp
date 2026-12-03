// Raw color values (for LinearGradient, SVG, icon color props) — BLUE production-web palette.
export const COLORS = {
  background: "#f8fafc",
  surface: "#f8fafc",
  surfaceContainerLowest: "#ffffff",
  surfaceContainerLow: "#f1f5f9",
  surfaceContainer: "#f1f5f9",
  surfaceContainerHigh: "#e2e8f0",
  surfaceVariant: "#e2e8f0",
  onSurface: "#0f172a",
  onSurfaceVariant: "#64748b",
  outline: "#94a3b8",
  outlineVariant: "#e2e8f0",
  primary: "#1a73e8",
  primaryContainer: "#1a73e8",
  primaryFixed: "#eff6ff",
  primaryFixedDim: "#dbeafe",
  onPrimaryContainer: "#1a73e8",
  secondary: "#475569",
  secondaryContainer: "#eff6ff",
  secondaryFixed: "#eff6ff",
  tertiary: "#0f172a",
  tertiaryContainer: "#eff6ff",
  onTertiaryContainer: "#1a73e8",
  error: "#ef4444",
  errorContainer: "#fef2f2",
  onErrorContainer: "#b91c1c",
  inverseSurface: "#0f172a",
  inverseOnSurface: "#f8fafc",
  hairline: "#e2e8f0",
  white: "#ffffff",
  sage: "#16a34a",
};

// Primary "gradient" — kept the export name so imports don't break; now a blue gradient.
export const SAFFRON_GRADIENT = ["#1a73e8", "#155fc3"];

// Activity type -> icon + chip palette (matches the blue web's per-activity colors).
export const activityVisual = (name = "") => {
  const n = name.toLowerCase();
  if (n.includes("chant")) return { icon: "vibration", chip: "#eff6ff", fg: "#1a73e8" };
  if (n.includes("read") || n.includes("scripture")) return { icon: "auto_stories", chip: "#faf5ff", fg: "#9333ea" };
  if (n.includes("hear") || n.includes("lecture")) return { icon: "headphones", chip: "#f0fdfa", fg: "#0f766e" };
  if (n.includes("wake")) return { icon: "wb_sunny", chip: "#fff7ed", fg: "#ea580c" };
  if (n.includes("sleep") || n.includes("rest")) return { icon: "bedtime", chip: "#eef2ff", fg: "#4f46e5" };
  return { icon: "self_improvement", chip: "#eff6ff", fg: "#1a73e8" };
};
