// Marking Scheme service — port of web src/api/markingSchemes.js (backend-driven).
// Backend endpoints: /group-list, /lable-list, /group-subgroup-list, /scheme-list,
// /scheme-activities-list, /marking-rules, /save-marking-scheme, /create-marking-scheme,
// /update-marking-scheme, /delete-marking-scheme, /delete-marking-rule,
// /delete-activity-rules, /selectable-activities-list ('categroy' misspelling intended).

import { getRequest, postRequest } from "../services/api";
import { getItem, setItem, getUserDetails } from "./storage";

export const DEFAULT_SCHEME_ID = 1;
const STATUS_KEY = "scheme_status_overrides";

const errMsg = (resp, fallback) => {
  const m = resp?.data?.message;
  return (Array.isArray(m) ? m[0] : m) || fallback;
};
const isOk = (resp) => resp?.data?.code === 200;
const unwrapList = (d) => (Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []));

const safePost = async (url, payload) => {
  try {
    return await postRequest(url, payload);
  } catch (err) {
    return err?.response || null;
  }
};
const safeGet = async (url, params) => {
  try {
    return await getRequest(url, params);
  } catch (err) {
    return err?.response || null;
  }
};
const requireUserId = async () => {
  const u = await getUserDetails();
  if (!u?.user_id) throw new Error("User not authenticated.");
  return u.user_id;
};

// Normalize a raw activity row from /selectable-activities-list.
export const normalizeActivity = (a = {}) => ({
  activity_id: a.activity_id ?? a.master_activity_id ?? a.acitivity_id ?? a.id ?? "",
  name: a.name ?? a.activity_name ?? a.acitivity_name ?? a.title ?? "",
  target: a.target ?? a.goal ?? a.daily_target ?? "",
  unit: a.unit ?? a.unit_name ?? "",
  activity_type: a.activity_type ?? "",
  threshold: a.threshold ?? "",
  maxMarks: a.maxMarks ?? a.max_marks ?? "",
});

// GET /selectable-activities-list -> { activities, total_page, total, ok }
export async function fetchSelectableActivities(params = {}) {
  const userDetails = await getUserDetails();
  const query = {
    user_id: params.user_id || userDetails.user_id,
    categroy: params.categroy !== undefined ? params.categroy : "all",
    page_no: params.page_no || 1,
    center_id: params.center_id || "",
    label_id: params.label_id || "",
  };
  const resp = await safeGet("/selectable-activities-list", query);
  const d = resp?.data;
  if (d && (d.code === 200 || d.status === 1)) {
    const activities = unwrapList(d.data).map(normalizeActivity);
    return { activities, total_page: d.total_page || 1, total: d.total || activities.length, ok: true };
  }
  return { activities: [], total_page: 1, total: 0, ok: false };
}

export const getCenters = async () => {
  const userId = (await getUserDetails()).user_id;
  const resp = await safeGet("/group-list", { user_id: userId, page_no: 1 });
  if (isOk(resp) && resp.data.data) {
    return unwrapList(resp.data.data).map((c) => ({ id: c.center_id, name: c.name || "Unnamed Group" }));
  }
  return [];
};

export const getLabelsRaw = async () => {
  const resp = await safeGet("/lable-list", {});
  if (isOk(resp) && resp.data.data) return unwrapList(resp.data.data);
  return [];
};

export const getLabels = async () => {
  const raw = await getLabelsRaw();
  return raw.map((l) => ({ id: l.id, name: l.name || "Unnamed Subgroup" }));
};

export const getGroupSubgroupList = async () => {
  const userId = (await getUserDetails()).user_id;
  const resp = await safeGet("/group-subgroup-list", { user_id: userId });
  if (isOk(resp) && resp.data.data) return resp.data.data;
  return [];
};

// Local-only enable/disable flags (the web build also keeps this client-side).
const readStatus = async () => {
  try {
    return JSON.parse((await getItem(STATUS_KEY)) || "{}") || {};
  } catch {
    return {};
  }
};

export const getSchemes = async (includeProvisional = false) => {
  const counsellorId = (await getUserDetails()).user_id;
  if (!counsellorId) return { schemes: [] };
  const resp = await safePost("/scheme-list", { counsellor_id: counsellorId });
  if (isOk(resp) && resp.data.data) {
    let schemes = resp.data.data.schemes || [];
    if (!includeProvisional) schemes = schemes.filter((s) => !s.isProvisional);
    const status = await readStatus();
    schemes = schemes.map((s) =>
      status[s.id] === undefined || s.isSystemDefault ? s : { ...s, isEnabled: status[s.id] }
    );
    return { schemes };
  }
  return { schemes: [] };
};

export const toggleSchemeStatus = async (schemeId, isEnabled) => {
  const status = await readStatus();
  status[schemeId] = !!isEnabled;
  await setItem(STATUS_KEY, JSON.stringify(status));
  return { success: true };
};

const iconFor = (name = "") => {
  const n = name.toLowerCase();
  if (n.includes("chant")) return "📿";
  if (n.includes("read")) return "📖";
  if (n.includes("hear")) return "👂";
  if (n.includes("service") || n.includes("clean")) return "🧹";
  if (n.includes("shloka") || n.includes("memorise")) return "📜";
  if (n.includes("sleep")) return "😴";
  if (n.includes("wake")) return "🌅";
  if (n.includes("mangal") || n.includes("aarti")) return "🙏";
  return "🎯";
};
export const activityIconFor = iconFor;

// POST /scheme-activities-list -> { activities } (selectable activities for a scheme)
export const getActivities = async (schemeId) => {
  const counsellorId = await requireUserId();
  const resp = await safePost("/scheme-activities-list", { scheme_id: schemeId, counsellor_id: counsellorId });
  if (isOk(resp) && resp.data.data) return { activities: resp.data.data };
  return { activities: [] };
};

// POST /marking-rules -> flat rules grouped by master_activity_id.
export const getSchemeActivities = async (schemeId) => {
  const resp = await safePost("/marking-rules", { scheme_id: schemeId });
  const rules = isOk(resp) && Array.isArray(resp.data.data) ? resp.data.data : [];
  const grouped = {};
  rules.forEach((rule) => {
    const actId = rule.master_activity_id;
    if (!grouped[actId]) {
      grouped[actId] = {
        id: actId,
        title: rule.activity_name,
        icon: iconFor(rule.activity_name || ""),
        maxMarks: 0,
        badge: rule.frequency || "Daily",
        rows: [],
      };
    }
    let conditionStr = rule.condition_value;
    if (rule.condition_operator && rule.condition_operator !== "=") {
      conditionStr = `${rule.condition_operator} ${rule.condition_value}`;
    }
    grouped[actId].rows.push({ id: rule.id, condition: conditionStr, marks: rule.marks });
    if (rule.marks > grouped[actId].maxMarks) grouped[actId].maxMarks = rule.marks;
  });
  return { activities: Object.values(grouped) };
};

// POST /marking-rules for the system default scheme (read-only detail screen).
export const getDefaultSchemeRules = async () => {
  const userId = (await getUserDetails()).user_id;
  const resp = await safePost("/marking-rules", { scheme_id: DEFAULT_SCHEME_ID, user_id: userId });
  if (isOk(resp) && Array.isArray(resp.data.data)) return resp.data.data;
  return null;
};

export const saveScheme = async (name, activities, schemeId = null, isProvisional = false, assignCenterId = null, assignLabelId = null) => {
  const counsellorId = await requireUserId();
  const targetId = schemeId || Date.now();
  const payload = {
    scheme_id: targetId,
    counsellor_id: counsellorId,
    name,
    isProvisional,
    activities,
    assign_center_id: assignCenterId,
    assign_label_id: assignLabelId,
  };
  const resp = await safePost("/save-marking-scheme", payload);
  if (isOk(resp)) {
    const finalId = resp.data.data?.schemeId || targetId;
    return { scheme: { id: finalId, name, activities, isEnabled: true, isProvisional: false } };
  }
  // Say WHY it failed: the server's message, else the HTTP status, else "no answer from the server".
  const serverMessage = errMsg(resp, "");
  let reason = serverMessage;
  if (!reason) {
    if (resp?.status) reason = `the server answered with status ${resp.status} and no message`;
    else reason = `no answer from the server (${resp?.code || resp?.message || "network error or time-out"})`;
  }
  const error = new Error(reason);
  // No answer at all, or a gateway time-out: the server may well have finished saving.
  error.noAnswer = !serverMessage && (!resp?.status || [502, 503, 504].includes(resp.status));
  throw error;
};

// assignments: [{ type: 'group'|'subgroup', id }]
export const createScheme = async (name, assignments = []) => {
  const counsellorId = await requireUserId();
  const resp = await safePost("/create-marking-scheme", { name, counsellor_id: counsellorId, assignments });
  if (isOk(resp)) return { scheme: resp.data.data };
  throw new Error(errMsg(resp, "Failed to create scheme."));
};

export const updateMarkingScheme = async (schemeId, name, assignments = []) => {
  const counsellorId = await requireUserId();
  const resp = await safePost("/update-marking-scheme", {
    scheme_id: schemeId,
    counsellor_id: counsellorId,
    name,
    assignments,
  });
  if (isOk(resp)) return { success: true };
  throw new Error(errMsg(resp, "Failed to update scheme."));
};

export const deleteScheme = async (schemeId) => {
  const counsellorId = await requireUserId();
  const resp = await safePost("/delete-marking-scheme", { scheme_id: schemeId, counsellor_id: counsellorId });
  if (isOk(resp)) return { success: true };
  throw new Error(errMsg(resp, "Failed to delete scheme."));
};

export const deleteMarkingRuleAPI = async (ruleId) => {
  const counsellorId = await requireUserId();
  const resp = await safePost("/delete-marking-rule", { rule_id: ruleId, counsellor_id: counsellorId });
  if (isOk(resp)) return { success: true };
  throw new Error(errMsg(resp, "Failed to delete rule."));
};

export const deleteActivityRulesAPI = async (schemeId, masterActivityId) => {
  const counsellorId = await requireUserId();
  const resp = await safePost("/delete-activity-rules", {
    scheme_id: schemeId,
    master_activity_id: masterActivityId,
    counsellor_id: counsellorId,
  });
  if (isOk(resp)) return { success: true };
  throw new Error(errMsg(resp, "Failed to delete activity rules."));
};
