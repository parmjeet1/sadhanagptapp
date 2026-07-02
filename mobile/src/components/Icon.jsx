import React from "react";
import { MaterialIcons } from "@expo/vector-icons";

// Web app uses Material Symbols (snake_case). RN uses @expo/vector-icons MaterialIcons
// (kebab-case). Default: snake_case -> kebab-case. Overrides cover names that differ
// or don't exist in the older MaterialIcons set.
const OVERRIDES = {
  temple_hindu: "account-balance",
  potted_plant: "local-florist",
  yard: "local-florist",
  filter_vintage: "filter-vintage",
  smart_display: "ondemand-video",
  person_search: "person-search",
  edit_note: "edit-note",
  diversity_3: "groups",
  arrow_back_ios_new: "arrow-back-ios",
  auto_awesome: "auto-awesome",
};

export default function Icon({ name, size = 24, color = "#251911", style }) {
  let resolved = OVERRIDES[name] || String(name || "").replace(/_/g, "-");
  if (!MaterialIcons.glyphMap[resolved]) {
    // graceful fallback so an unknown glyph never crashes a screen
    resolved = "circle";
  }
  return <MaterialIcons name={resolved} size={size} color={color} style={style} />;
}
