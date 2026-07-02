// Raw color values for places where className can't be used (LinearGradient, SVG, icon color props).
export const COLORS = {
  background: "#fff8f5",
  surface: "#fff8f5",
  surfaceContainerLowest: "#ffffff",
  surfaceContainerLow: "#fff1ea",
  surfaceContainer: "#ffeade",
  surfaceContainerHigh: "#fbe4d7",
  surfaceVariant: "#f5ded1",
  onSurface: "#251911",
  onSurfaceVariant: "#564336",
  outline: "#8a7264",
  outlineVariant: "#ddc1b0",
  primary: "#964900",
  primaryContainer: "#f58220",
  primaryFixed: "#ffdcc6",
  primaryFixedDim: "#ffb786",
  onPrimaryContainer: "#5b2a00",
  secondary: "#7e5703",
  secondaryContainer: "#ffc971",
  secondaryFixed: "#ffdead",
  tertiary: "#9b423f",
  tertiaryContainer: "#ed827d",
  onTertiaryContainer: "#681c1c",
  error: "#ba1a1a",
  errorContainer: "#ffdad6",
  onErrorContainer: "#93000a",
  inverseSurface: "#3b2e25",
  inverseOnSurface: "#ffede4",
  hairline: "#E7D4A8",
  white: "#ffffff",
  sage: "#4E7C59",
};

// Saffron -> gold gradient used on primary buttons and active states.
export const SAFFRON_GRADIENT = ["#f58220", "#ffc971"];

// Activity type -> icon + chip palette (mirrors the web dashboard).
export const activityVisual = (name = "") => {
  const n = name.toLowerCase();
  if (n.includes("chant")) return { icon: "vibration", chip: "#ffdcc6", fg: "#964900" };
  if (n.includes("read") || n.includes("scripture")) return { icon: "auto_stories", chip: "#ffdad7", fg: "#9b423f" };
  if (n.includes("hear") || n.includes("lecture")) return { icon: "headphones", chip: "#ffb786", fg: "#964900" };
  if (n.includes("wake")) return { icon: "wb_sunny", chip: "#ffdead", fg: "#7e5703" };
  if (n.includes("sleep") || n.includes("rest")) return { icon: "bedtime", chip: "#e8e6ff", fg: "#4b3fbf" };
  return { icon: "self_improvement", chip: "#ffdcc6", fg: "#964900" };
};
