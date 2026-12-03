// Native modules are required lazily (on first property access), not at import time: if the installed
// binary lacks one (e.g. an older build without expo-print / expo-sharing) a top-level import would
// throw while the analytics route loads and close the whole app. Now only the export action fails
// (the caller catches it and shows "Export failed").
const lazyModule = (load) => new Proxy({}, { get: (_t, key) => load()[key] });
const Print = lazyModule(() => require("expo-print"));
const Sharing = lazyModule(() => require("expo-sharing"));
const FileSystem = lazyModule(() => require("expo-file-system/legacy"));
import { Alert, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { computeGroupExportAnalytics } from "./exportAnalytics";

// Shared report export (PDF / Excel / CSV) for the student + counsellor screens.
// Input rows are the /export-bulk-student-reports or /student-export-report rows.
//   PDF   -> HTML rendered with expo-print, then shared via expo-sharing
//   EXCEL -> HTML-table .xls (opens natively in Excel / Sheets; no xlsx lib needed)
//   CSV   -> UTF-8 BOM csv
// Limitations: no charts / native dropdowns / hyperlinks (web's exceljs/jspdf features).

export const FORMATS = [
  { id: "EXCEL", label: "Excel", ext: "xls", mime: "application/vnd.ms-excel", uti: "com.microsoft.excel.xls" },
  { id: "PDF", label: "PDF", ext: "pdf", mime: "application/pdf", uti: "com.adobe.pdf" },
  { id: "CSV", label: "CSV", ext: "csv", mime: "text/csv", uti: "public.comma-separated-values-text" },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmtDate = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ""));
  return m ? `${m[3]}-${MONTHS[Number(m[2]) - 1]}-${m[1]}` : String(s ?? "-");
};

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

const safeName = (s) => String(s || "report").replace(/[^A-Za-z0-9_-]+/g, "_");

// ---------- CSV (same layout as web exportBulkReportsToCSV) ----------
export const buildCsv = (rows, startDate, endDate) => {
  const { processedGroups, overallMinDate, overallMaxDate } = computeGroupExportAnalytics(rows, startDate, endDate);
  const L = [];
  L.push(csvCell("SADHANA PERFORMANCE REPORT"));
  L.push(`${csvCell("Date From")},${csvCell(fmtDate(overallMinDate))}`);
  L.push(`${csvCell("Date To")},${csvCell(fmtDate(overallMaxDate))}`);
  L.push("");
  processedGroups.forEach((g) => {
    L.push(csvCell(`GROUP: ${g.groupName.toUpperCase()}`));
    g.subgroupsList.forEach((sg) => {
      L.push(csvCell(`SUBGROUP: ${sg.name.toUpperCase()}`));
      L.push(csvCell("DAILY LOGS"));
      L.push(["date", "students name", ...sg.activityNames.map((a) => a.toLowerCase())].map(csvCell).join(","));
      sg.dailyLogsMatrix.forEach((r) => {
        L.push([fmtDate(r.date), r.studentName, ...sg.activityNames.map((a) => r.activities[a] ?? "-")].map(csvCell).join(","));
      });
      L.push("");
      L.push(csvCell("STUDENT AVERAGES & RANKINGS"));
      L.push(
        ["students name", ...sg.activityNames.map((a) => `avg ${a.toLowerCase()}`), "avg marks", "rank"].map(csvCell).join(",")
      );
      sg.rankedStudents.forEach((st) => {
        L.push([st.name, ...sg.activityNames.map((a) => st.activityAverages[a] ?? "-"), st.avgMarksFormatted, st.rank].map(csvCell).join(","));
      });
      L.push("");
    });
  });
  return L.join("\n");
};

// ---------- HTML (shared by PDF and XLS) ----------
const table = (headers, body, opts = {}) => {
  const th = headers.map((h) => `<th>${esc(h)}</th>`).join("");
  const textStyle = " style=\"mso-number-format:'@'\"";
  const tr = body.length
    ? body
        .map((r) => `<tr>${r.map((c, i) => `<td${opts.textCols && opts.textCols.includes(i) ? textStyle : ""}>${esc(c)}</td>`).join("")}</tr>`)
        .join("")
    : `<tr><td colspan="${headers.length}" class="empty">${esc(opts.empty || "No logs in this period")}</td></tr>`;
  return `<table border="1" cellspacing="0" cellpadding="4"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>`;
};

const buildBody = (rows, startDate, endDate, title, xls = false) => {
  const { processedGroups, overallMinDate, overallMaxDate } = computeGroupExportAnalytics(rows, startDate, endDate);
  let totalStudents = 0;
  processedGroups.forEach((g) => g.subgroupsList.forEach((sg) => (totalStudents += sg.processedStudents.length)));

  let html = `<h1>${esc(title || "Sadhana Performance Report")}</h1>
<p class="meta">Period: ${esc(fmtDate(overallMinDate))} to ${esc(fmtDate(overallMaxDate))} &nbsp;|&nbsp; Students: ${totalStudents}</p>`;

  processedGroups.forEach((g) => {
    html += `<h2>Group: ${esc(g.groupName)}</h2>`;
    g.subgroupsList.forEach((sg) => {
      html += `<h3>Subgroup: ${esc(sg.name)}</h3><h4>Student averages &amp; rankings</h4>`;
      html += table(
        ["Rank", "Student", "Mobile", ...sg.activityNames.map((a) => `Avg ${a}`), "Logged days", "Avg marks"],
        sg.rankedStudents.map((st) => [
          st.rank,
          st.name,
          st.mobile,
          ...sg.activityNames.map((a) => st.activityAverages[a] ?? "-"),
          st.loggedDays,
          st.avgMarksFormatted,
        ])
      , { textCols: xls ? [2] : [], empty: "No students" });
      html += `<h4>Daily logs</h4>`;
      html += table(
        ["Date", "Student", ...sg.activityNames],
        sg.dailyLogsMatrix.map((r) => [fmtDate(r.date), r.studentName, ...sg.activityNames.map((a) => r.activities[a] ?? "-")]),
        { empty: "No logs in this period" }
      );
    });
  });
  return html;
};

const CSS = `
body{font-family:Helvetica,Arial,sans-serif;color:#0f172a;padding:16px;font-size:10px}
h1{font-size:20px;margin:0 0 4px;color:#9a3412}h2{font-size:15px;margin:18px 0 4px;background:#fff7ed;padding:6px}
h3{font-size:13px;margin:12px 0 2px}h4{font-size:11px;margin:10px 0 4px;color:#475569}.meta{color:#64748b;margin:0 0 8px}
table{border-collapse:collapse;width:100%;margin-bottom:8px}th{background:#f97316;color:#fff;text-align:left}
td,th{border:1px solid #cbd5e1;padding:4px;font-size:9px;word-break:break-word}tr:nth-child(even) td{background:#f8fafc}
td.empty{text-align:center;color:#64748b;font-style:italic}
thead{display:table-header-group}tr{page-break-inside:avoid}h2,h3,h4{page-break-after:avoid}`;

const buildHtmlDoc = (rows, s, e, title) =>
  `<html><head><meta charset="utf-8"/><style>${CSS}</style></head><body>${buildBody(rows, s, e, title)}</body></html>`;

const buildXls = (rows, s, e, title) =>
  `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">` +
  `<head><meta charset="utf-8"/><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Sadhana Report</x:Name>` +
  `<x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->` +
  `<style>${CSS}</style></head><body>${buildBody(rows, s, e, title, true)}</body></html>`;

// ---------- file + save/share ----------
const SAF_DIR_KEY = "export_saf_dir_uri";
const BOM = "﻿";

const shareFile = async (uri, fmt) => {
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing is not available on this device");
  await Sharing.shareAsync(uri, { mimeType: fmt.mime, dialogTitle: "Share report", UTI: fmt.uti });
};

// Returns a usable SAF directory URI (saved one if still valid, else asks once), or null if denied.
const getAndroidDir = async () => {
  const SAF = FileSystem.StorageAccessFramework;
  try {
    const saved = await AsyncStorage.getItem(SAF_DIR_KEY);
    if (saved) {
      try {
        await SAF.readDirectoryAsync(saved); // throws if permission was revoked / folder gone
        return saved;
      } catch (e) {
        await AsyncStorage.removeItem(SAF_DIR_KEY);
      }
    }
  } catch (e) {}
  const initial = SAF.getUriForDirectoryInRoot("Download");
  const perm = await SAF.requestDirectoryPermissionsAsync(initial);
  if (!perm?.granted || !perm.directoryUri) return null;
  try {
    await AsyncStorage.setItem(SAF_DIR_KEY, perm.directoryUri);
  } catch (e) {}
  return perm.directoryUri;
};

const saveToAndroidFolder = async (dirUri, base, fmt, cacheUri, textContent) => {
  const SAF = FileSystem.StorageAccessFramework;
  // SAF appends the extension from the mime type, so create without one.
  const fileUri = await SAF.createFileAsync(dirUri, base, fmt.mime);
  if (textContent != null) {
    await FileSystem.writeAsStringAsync(fileUri, textContent, { encoding: FileSystem.EncodingType.UTF8 });
  } else {
    const b64 = await FileSystem.readAsStringAsync(cacheUri, { encoding: FileSystem.EncodingType.Base64 });
    await FileSystem.writeAsStringAsync(fileUri, b64, { encoding: FileSystem.EncodingType.Base64 });
  }
  let name = `${base}.${fmt.ext}`;
  try {
    const last = decodeURIComponent(fileUri).split(/[/:]/).pop();
    if (last) name = last;
  } catch (e) {}
  return { uri: fileUri, name };
};

/**
 * Persist a generated file. cacheUri is the file in the cache dir; textContent (optional) is the
 * exact text written there (avoids re-reading). Android: save into a user-visible folder via SAF,
 * then offer Share. iOS: share sheet (Save to Files) + copy into documentDirectory.
 */
const deliver = async (cacheUri, filename, base, fmt, textContent) => {
  if (Platform.OS === "android") {
    try {
      const dirUri = await getAndroidDir();
      if (dirUri) {
        let res;
        try {
          res = await saveToAndroidFolder(dirUri, base, fmt, cacheUri, textContent);
        } catch (e) {
          // folder became invalid mid-way: forget it and ask once more
          await AsyncStorage.removeItem(SAF_DIR_KEY).catch(() => {});
          const again = await getAndroidDir();
          if (!again) throw e;
          res = await saveToAndroidFolder(again, base, fmt, cacheUri, textContent);
        }
        Alert.alert("Report saved", `${res.name}

Saved to your selected folder (Downloads).`, [
          { text: "Share", onPress: () => shareFile(cacheUri, fmt).catch(() => {}) },
          { text: "OK", style: "cancel" },
        ]);
        return { saved: true, uri: res.uri, name: res.name };
      }
    } catch (e) {
      console.log("SAF save failed, falling back to share:", e?.message);
    }
    // permission denied / save failed -> share sheet fallback
    await shareFile(cacheUri, fmt);
    return { saved: false, uri: cacheUri, name: filename };
  }

  // iOS (and others): keep a copy in the app's documents folder, then open the share sheet
  let uri = cacheUri;
  try {
    const docUri = `${FileSystem.documentDirectory}${filename}`;
    await FileSystem.deleteAsync(docUri, { idempotent: true });
    await FileSystem.copyAsync({ from: cacheUri, to: docUri });
    uri = docUri;
  } catch (e) {}
  await shareFile(uri, fmt);
  return { saved: false, uri, name: filename };
};

/**
 * exportReport(rows, { format: 'EXCEL'|'PDF'|'CSV', startDate, endDate, baseName?, title? })
 * Resolves with { saved, uri, name }. saved=true means written to a user-visible folder (Android);
 * false means it was shared (iOS / permission denied). Throws on failure.
 */
export const exportReport = async (rows, { format = "EXCEL", startDate, endDate, baseName, title } = {}) => {
  if (!Array.isArray(rows) || rows.length === 0) throw new Error("No data to export");
  const fmt = FORMATS.find((f) => f.id === String(format).toUpperCase()) || FORMATS[0];
  const base = safeName(baseName || `sadhana_report_${startDate}_to_${endDate}`);
  const filename = `${base}.${fmt.ext}`;
  const cacheUri = `${FileSystem.cacheDirectory}${filename}`;

  if (fmt.id === "PDF") {
    const { uri } = await Print.printToFileAsync({ html: buildHtmlDoc(rows, startDate, endDate, title), base64: false });
    await FileSystem.deleteAsync(cacheUri, { idempotent: true });
    await FileSystem.copyAsync({ from: uri, to: cacheUri });
    return deliver(cacheUri, filename, base, fmt, null);
  }
  const text = BOM + (fmt.id === "EXCEL" ? buildXls(rows, startDate, endDate, title) : buildCsv(rows, startDate, endDate));
  await FileSystem.writeAsStringAsync(cacheUri, text, { encoding: FileSystem.EncodingType.UTF8 });
  return deliver(cacheUri, filename, base, fmt, text);
};

/** Toast text for a successful export result. */
export const exportSuccessMessage = (res) =>
  res?.saved ? `Saved to Downloads: ${res.name}` : "Shared";

// Student side: map /student-export-report rows exactly like the web StudentExportModal.
export const normalizeStudentRows = (list, studentName = "Student") => {
  const rows = (Array.isArray(list) ? list : []).map((r) => ({
    ...r,
    student_name: r.student_name || studentName,
    center_name: r.center_name || "Personal Sadhana",
    label_name: r.label_name || "My Sadhana",
  }));
  return rows.some((r) => r.activity_date && r.activity_date !== "-") ? rows : [];
};
