import React from "react";
import { useLocalSearchParams } from "expo-router";
import MarkingSchemeEditor from "../../../src/components/MarkingSchemeEditor";

// Route /counsellor/marking-scheme/<id> (custom scheme rule builder).
export default function MarkingSchemeEditorRoute() {
  const { id } = useLocalSearchParams();
  const raw = Array.isArray(id) ? id[0] : id;
  const schemeId = Number(raw) || raw;
  return <MarkingSchemeEditor schemeId={schemeId} />;
}
