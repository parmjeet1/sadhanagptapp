import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Share,
  Alert,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { MotiView } from "moti";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
import { postRequest } from "../../src/services/api";
import { callGemini } from "../../src/lib/ai";
import { useUser } from "../../src/hooks/useUser";

// ---------------------------------------------------------------------------
// Gemini call — EXACT model / URL / request shape ported from the web source.
// fetch() works in React Native. Key comes from GEMINI_API_KEY in ../../src/config.
// ---------------------------------------------------------------------------
// Resilient Gemini call (retries on overload + falls back across models).
const callAI = (messages) =>
  callGemini((messages || []).map((m) => ({ ...m, content: m.content || m.text })));

// ---------------------------------------------------------------------------
// System prompt builder — verbatim from the web source.
// ---------------------------------------------------------------------------
const buildSystemPrompt = (jsonData) => `You are an empathetic, encouraging, and analytical ISKCON sadhana counselor. Your goal is to review the daily spiritual practices (sadhana) of student practitioners based on the provided JSON data.

The Standard Ideals
Evaluate the students' practices against the ideal targets set by them in the input json.

Analysis Instructions
1. Parse the provided JSON data. For each student in the \`students_report\` array, generate a dedicated section.
2. Empty Data: If a student has an empty \`daily_report\`, state: "No data logged for this period. Please start tracking your daily sadhana!" and skip their table.
3. Parsing the Table: For students with data, extract the values for Chanting, Reading, Hearing, Wake Up, Sleep, Study, and Day Rest based on the \`activity_name\` and \`count\` fields. If an activity is missing for a specific date, you MUST output "None" in that specific table cell. Do not leave cells blank.
4. Holistic Assessment:
   - Strong Point: Identify a positive trend across the entire reporting period (e.g., "Highly consistent chanting").
   - Weak Point: Identify a recurring issue or missing element across the period (e.g., "Inconsistent wake-up times").
   - Suggestion: Provide brief, practical, and encouraging advice to address the weak point, balancing sadhana with student life.

Output Format
You should generate the output in the form of a table where on one side is the name of the devotee, and on the other are the "centre_name" & "label_name" along with the sadhana elements I mentioned above (chanting, reading, hearing, etc.) which defaults to "None," along with the following fields in the table:
- a weak point in their sadhana
- a strong point in their sadhana
- a suggestion for them
The sadhana elements I mentioned for a given devotee should be an average of all the dates mentioned, regardless of whether the sadhana is mentioned for that date or is None. On dates where the activities are empty, mention those dates in the table along with the Name. In case there are larger deviations from the average, they should be mentioned in the same cell as the highest and lowest.
The records should be sorted based the "center_name" first and then "label_name". There should be no text outside of the single table output generated and the output requirements mentioned above.
When triggered to generate the report, generate a Markdown code for the entire report.

Here is the JSON dataset:
${JSON.stringify(jsonData)}
`;

// ---------------------------------------------------------------------------
// CSV helpers (shared) — same escaping semantics as the web version.
// ---------------------------------------------------------------------------
const parseRow = (line) =>
  line
    .split("|")
    .map((cell) => cell.trim())
    .filter((_, i, arr) => !(i === 0 || i === arr.length - 1));

const csvEscape = (c) => `"${c.replace(/"/g, '""')}"`;

// Strip inline markdown (**bold** / *italic*) to plain text for RN <Text>.
const stripInline = (text) =>
  String(text ?? "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1");

// Render an inline string as an array of styled <Text> spans (bold / italic).
const InlineText = ({ value, baseClass = "font-body-md text-body-md text-on-surface-variant" }) => {
  const parts = String(value ?? "").split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <Text className={baseClass}>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <Text key={i} className="font-sans-bold text-tertiary">
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (part.startsWith("*") && part.endsWith("*")) {
          return (
            <Text key={i} className="italic text-on-surface-variant">
              {part.slice(1, -1)}
            </Text>
          );
        }
        return part;
      })}
    </Text>
  );
};

// ---------------------------------------------------------------------------
// Markdown message renderer (RN). Same block-parsing logic as the web source;
// tables render as a horizontally scrollable set of <View> rows/cells.
// ---------------------------------------------------------------------------
const MarkdownMessage = ({ text }) => {
  // Share a CSV string via the native share sheet (no file download in RN).
  const shareCSV = async (csvContent, fallbackTitle) => {
    if (!csvContent) return;
    try {
      await Share.share({ message: csvContent, title: fallbackTitle });
    } catch (e) {
      Alert.alert("Export failed", e?.message || "Could not share CSV.");
    }
  };

  const exportToCSV = (tableData, index) => {
    if (!tableData || tableData.length < 2) return;
    const csvContent = tableData
      .filter((_, i) => i !== 1) // Remove markdown table separator row
      .map((row) => parseRow(row).map(csvEscape).join(","))
      .join("\n");
    shareCSV(csvContent, `student_report_${index}.csv`);
  };

  const renderLine = (line, idx) => {
    const cleanLine = line.trim();
    if (!cleanLine) return <View key={idx} style={{ height: 12 }} />;

    // ## Heading
    if (line.startsWith("## ")) {
      const title = line.replace("## ", "");
      return (
        <View key={idx} className="mt-8 mb-4 flex-row items-center gap-3">
          <View className="w-1.5 h-6 rounded-full bg-primary-container" />
          <Text className="font-headline-md text-headline-md-mobile text-tertiary">
            {title}
          </Text>
        </View>
      );
    }

    // **Label:** chip
    if (cleanLine.startsWith("**") && cleanLine.endsWith(":**")) {
      const title = cleanLine.replace(/\*\*|:/g, "");
      return (
        <View
          key={idx}
          className="mt-5 mb-2 self-start flex-row items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container border border-outline-variant"
        >
          <Icon name="label" size={16} color={COLORS.onSurfaceVariant} />
          <Text className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-widest">
            {title}
          </Text>
        </View>
      );
    }

    // Bullet list ( * or - )
    if (line.match(/^[\*\-]\s+/)) {
      const content = line.replace(/^[\*\-]\s+/, "");
      return (
        <View key={idx} className="flex-row items-start gap-3 my-2.5 pl-1">
          <View className="w-1.5 h-1.5 rounded-full bg-outline-variant mt-2.5" />
          <View className="flex-1">
            <InlineText value={content} />
          </View>
        </View>
      );
    }

    // Numbered list item -> card with saffron numbered chip
    if (line.match(/^\d+\.\s+/)) {
      const num = line.match(/^(\d+)\./)[1];
      const content = line.replace(/^\d+\.\s+/, "");
      return (
        <View
          key={idx}
          className="bg-surface-container-lowest border border-hairline rounded-2xl p-4 my-3 flex-row items-start gap-3"
          style={cardShadow}
        >
          <LinearGradient
            colors={SAFFRON_GRADIENT}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              width: 24,
              height: 24,
              borderRadius: 8,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text className="font-sans-bold" style={{ color: "#fff", fontSize: 11 }}>
              {num}
            </Text>
          </LinearGradient>
          <View className="flex-1">
            <InlineText value={content} />
          </View>
        </View>
      );
    }

    // Plain paragraph
    return (
      <View key={idx} className="my-1.5">
        <InlineText value={line} />
      </View>
    );
  };

  const renderTable = (tableData, blockIdx) => {
    if (tableData.length < 2) return null;
    const headRow = parseRow(tableData[0]);
    // Data[1] is the separator (e.g. |---|)
    const bodyRows = tableData.slice(2).map(parseRow);
    const colCount = headRow.length;
    const CELL_WIDTH = 160;

    return (
      <View
        key={`table-${blockIdx}`}
        className="w-full my-6 rounded-2xl border border-hairline overflow-hidden"
        style={cardShadow}
      >
        {/* Export toolbar */}
        <View className="flex-row justify-end bg-surface-container-low p-2 border-b border-hairline">
          <Pressable
            onPress={() => exportToCSV(tableData, blockIdx)}
            className="flex-row items-center gap-1.5 px-3 py-1.5 bg-surface-container-lowest border border-hairline rounded-full active:opacity-90"
          >
            <Icon name="download" size={16} color={COLORS.tertiary} />
            <Text className="font-label-sm text-label-sm text-tertiary">Export CSV</Text>
          </Pressable>
        </View>

        {/* Horizontally scrollable table body */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View>
            {/* Header row */}
            <View className="flex-row bg-surface-container-low border-b border-hairline">
              {headRow.map((h, i) => (
                <View
                  key={i}
                  style={{ width: CELL_WIDTH }}
                  className="px-4 py-3.5 border-r border-hairline"
                >
                  <Text className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                    {stripInline(h)}
                  </Text>
                </View>
              ))}
            </View>

            {/* Body rows */}
            {bodyRows.map((row, i) => (
              <View
                key={i}
                className="flex-row bg-surface-container-lowest border-b border-hairline"
              >
                {Array.from({ length: colCount }).map((_, j) => (
                  <View
                    key={j}
                    style={{ width: CELL_WIDTH }}
                    className="px-4 py-3.5 border-r border-hairline"
                  >
                    <InlineText value={row[j] ?? ""} />
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
    );
  };

  // ---- Pre-processing (block parser) — identical control flow to the web ----
  const rawLines = text.split("\n").filter((l) => !l.trim().startsWith("```"));
  const blocks = [];
  let inTable = false;
  let tableBuffer = [];

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i].trim();
    if (line.startsWith("|")) {
      inTable = true;
      tableBuffer.push(line);
    } else if (line === "") {
      if (inTable) {
        let j = i + 1;
        while (j < rawLines.length && rawLines[j].trim() === "") j++;
        if (j < rawLines.length && rawLines[j].trim().startsWith("|")) {
          continue; // Skip empty line inside a table
        } else {
          blocks.push({ type: "table", data: tableBuffer });
          tableBuffer = [];
          inTable = false;
          blocks.push({ type: "line", text: rawLines[i] });
        }
      } else {
        blocks.push({ type: "line", text: rawLines[i] });
      }
    } else {
      if (inTable) {
        blocks.push({ type: "table", data: tableBuffer });
        tableBuffer = [];
        inTable = false;
      }
      blocks.push({ type: "line", text: rawLines[i] });
    }
  }
  if (inTable) {
    blocks.push({ type: "table", data: tableBuffer });
  }

  const downloadAllCSV = async () => {
    const tableBlocks = blocks.filter((b) => b.type === "table");
    if (tableBlocks.length === 0) return;

    // Assume first table defines headers
    const headRow = parseRow(tableBlocks[0].data[0]);
    let csvLines = [headRow.map(csvEscape).join(",")];

    tableBlocks.forEach((tb) => {
      const bodyRows = tb.data.slice(2).map(parseRow);
      bodyRows.forEach((row) => {
        csvLines.push(row.map(csvEscape).join(","));
      });
    });

    const csvContent = csvLines.join("\n");
    try {
      await Share.share({ message: csvContent, title: "all_students_full_report.csv" });
    } catch (e) {
      Alert.alert("Export failed", e?.message || "Could not share CSV.");
    }
  };

  const hasTable = blocks.some((b) => b.type === "table");

  return (
    <View>
      {hasTable && (
        <View className="flex-row justify-end mb-4">
          <Pressable onPress={downloadAllCSV} className="active:opacity-90">
            <LinearGradient
              colors={SAFFRON_GRADIENT}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderRadius: 999,
              }}
            >
              <Icon name="download" size={18} color="#fff" />
              <Text className="font-label-sm text-label-sm" style={{ color: "#fff" }}>
                Download Full Report (CSV)
              </Text>
            </LinearGradient>
          </Pressable>
        </View>
      )}
      {blocks.map((block, idx) => {
        if (block.type === "table") {
          return renderTable(block.data, idx);
        }
        return renderLine(block.text, idx);
      })}
    </View>
  );
};

const cardShadow = {
  shadowColor: "#2a1e16",
  shadowOpacity: 0.05,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------
export default function CounsellorAiChat() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { userDetails } = useUser();

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "ai",
      category: "System",
      text: "Welcome to the Counsellor AI Assistant. How can I help you analyze your mentees today?",
      icon: "bot",
    },
  ]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyticsData, setAnalyticsData] = useState(null);
  const scrollRef = useRef(null);
  const didRunAnalysis = useRef(false);

  // Auto-scroll to the bottom as messages / status change.
  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd?.({ animated: true }), 80);
    return () => clearTimeout(t);
  }, [messages, isAnalyzing]);

  // Parse a param that may arrive as a JSON string (navigation params are strings in RN).
  const parseParam = (val) => {
    if (val == null) return undefined;
    if (typeof val !== "string") return val;
    try {
      return JSON.parse(val);
    } catch {
      return val;
    }
  };

  // One-shot analysis on mount — mirrors the web location.state flow, but reads
  // params via useLocalSearchParams (works if empty too).
  useEffect(() => {
    if (didRunAnalysis.current) return;
    if (!userDetails?.user_id) return; // wait for user to load
    didRunAnalysis.current = true;

    const runAnalysis = async () => {
      const student_ids = parseParam(params.student_ids);
      const date_from = parseParam(params.date_from);
      const date_to = parseParam(params.date_to);
      const studentsData = parseParam(params.studentsData);
      const reports = parseParam(params.reports);
      const fromReport = parseParam(params.fromReport);

      if (fromReport && reports) {
        setAnalyticsData(reports);
        setIsAnalyzing(true);
        try {
          const systemContext = buildSystemPrompt(reports);
          const result = await callAI([{ text: systemContext, role: "user" }]);
          setMessages([
            { role: "user", category: "You", text: "Generate Bulk AI Report" },
            { role: "ai", category: "AI Analysis", text: result, icon: "bot" },
          ]);
        } catch (err) {
          setMessages((prev) => [
            ...prev,
            { role: "ai", category: "Error", text: `AI analysis failed: ${err.message} `, icon: "bot" },
          ]);
        }
        setIsAnalyzing(false);
        return;
      }

      if (student_ids && studentsData) {
        setIsAnalyzing(true);
        setMessages((prev) => [
          ...prev,
          {
            role: "ai",
            category: "Status",
            text: `Gathering and analyzing activity data for ${studentsData.length} students from the database... Please wait.`,
            icon: "bot",
          },
        ]);

        const payload = {
          user_id: userDetails.user_id,
          student_ids,
          date_from,
          date_to,
        };

        postRequest("/bulk-ai-report", payload, async (response) => {
          if (response.data?.status === 1) {
            const reportData = response.data.data;
            setAnalyticsData(reportData);

            try {
              const systemContext = buildSystemPrompt(reportData);
              const result = await callAI([{ text: systemContext, role: "user" }]);

              setMessages([
                { role: "user", category: "You", text: "Generate Bulk AI Report" },
                { role: "ai", category: "AI Analysis", text: result, icon: "bot" },
              ]);
            } catch (err) {
              setMessages((prev) => [
                ...prev,
                { role: "ai", category: "Error", text: `AI analysis failed: ${err.message} `, icon: "bot" },
              ]);
            }
          } else {
            setMessages((prev) => [
              ...prev,
              {
                role: "ai",
                category: "Error",
                text: `Failed to fetch data from database: ${response.data?.message || "Server Error"} `,
                icon: "bot",
              },
            ]);
          }
          setIsAnalyzing(false);
        });
      }
    };

    runAnalysis();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.user_id]);

  const handleSendMessage = async () => {
    if (!input.trim() || isAnalyzing) return;

    const userMsg = {
      role: "user",
      category: "You",
      text: input,
      icon: "user",
    };

    setMessages((prev) => [...prev, userMsg]);
    const currentInput = input;
    setInput("");
    setIsAnalyzing(true);

    try {
      const historyContext = messages.map((m) => ({ text: m.text, role: m.role }));

      let finalMessages = [];
      if (analyticsData) {
        finalMessages = [
          { role: "user", text: `Context Database: ${JSON.stringify(analyticsData)} ` },
          ...historyContext,
          { role: "user", text: currentInput },
        ];
      } else {
        finalMessages = [...historyContext, { role: "user", text: currentInput }];
      }

      const result = await callAI(finalMessages);

      setMessages((prev) => [
        ...prev,
        {
          role: "ai",
          category: "AI Assistant",
          text: result,
          icon: "bot",
        },
      ]);
    } catch (error) {
      console.error(error);
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: "Sorry, I ran into an error connecting to the AI." },
      ]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <Screen edges={["top"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Header */}
        <View className="flex-row items-center justify-between px-6 py-4 border-b border-hairline bg-surface">
          <View className="flex-row items-center gap-4">
            <Pressable
              onPress={() => router.back()}
              className="active:opacity-80"
              hitSlop={10}
            >
              <Icon name="arrow_back" size={28} color={COLORS.primary} />
            </Pressable>
            <View>
              <Text className="font-headline-md text-headline-md-mobile text-tertiary">
                Mentee Analysis
              </Text>
              <Text className="font-label-sm text-label-sm text-outline">AI Assistant</Text>
            </View>
          </View>
        </View>

        {/* Chat list */}
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 220 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="gap-8">
            {messages.map((msg, idx) => {
              const isUser = msg.role === "user";

              if (isUser) {
                return (
                  <View key={idx} className="flex-row justify-end w-full">
                    <LinearGradient
                      colors={SAFFRON_GRADIENT}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{
                        maxWidth: "85%",
                        borderTopLeftRadius: 24,
                        borderTopRightRadius: 24,
                        borderBottomLeftRadius: 24,
                        paddingHorizontal: 20,
                        paddingVertical: 16,
                        ...cardShadow,
                      }}
                    >
                      <Text className="font-body-md text-body-md" style={{ color: "#fff" }}>
                        {msg.text}
                      </Text>
                    </LinearGradient>
                  </View>
                );
              }

              const isRichAI =
                msg.role === "ai" &&
                msg.category !== "Status" &&
                msg.category !== "Error" &&
                msg.category !== "System";

              return (
                <View key={idx} className="flex-row items-start gap-3 w-full">
                  {/* Saffron AI avatar */}
                  <LinearGradient
                    colors={SAFFRON_GRADIENT}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 999,
                      alignItems: "center",
                      justifyContent: "center",
                      ...cardShadow,
                    }}
                  >
                    <Icon name="auto_awesome" size={22} color="#fff" />
                  </LinearGradient>

                  <View
                    className="bg-surface-container-lowest border border-hairline px-5 py-5"
                    style={{
                      maxWidth: "85%",
                      flexShrink: 1,
                      borderTopLeftRadius: 24,
                      borderTopRightRadius: 24,
                      borderBottomRightRadius: 24,
                      ...cardShadow,
                    }}
                  >
                    {isRichAI ? (
                      <MarkdownMessage text={msg.text} />
                    ) : (
                      <Text className="font-body-md text-body-md text-on-surface-variant">
                        {msg.text}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}

            {/* Typing indicator */}
            {isAnalyzing && (
              <View className="flex-row items-start gap-3 w-full">
                <LinearGradient
                  colors={SAFFRON_GRADIENT}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 999,
                    alignItems: "center",
                    justifyContent: "center",
                    ...cardShadow,
                  }}
                >
                  <Icon name="auto_awesome" size={22} color="#fff" />
                </LinearGradient>
                <View className="flex-row gap-1.5 items-center bg-surface-container-lowest border border-hairline px-4 py-3 rounded-full">
                  {[0, 0.2, 0.4].map((delay, i) => (
                    <MotiView
                      key={i}
                      from={{ opacity: 0.3 }}
                      animate={{ opacity: 1 }}
                      transition={{
                        loop: true,
                        type: "timing",
                        duration: 500,
                        delay: delay * 1000,
                      }}
                      className="w-1.5 h-1.5 rounded-full bg-primary-container"
                    />
                  ))}
                </View>
              </View>
            )}
          </View>
        </ScrollView>

        {/* Input bar (absolute, sits above the bottom nav) */}
        <View className="absolute left-0 right-0 px-6 z-40" style={{ bottom: 112 }}>
          <View className="flex-row items-center gap-3">
            <View className="flex-1">
              <TextInput
                placeholder="Ask AI about mentees' progress..."
                placeholderTextColor={COLORS.outlineVariant}
                value={input}
                onChangeText={setInput}
                onSubmitEditing={handleSendMessage}
                returnKeyType="send"
                className="w-full bg-surface-container-lowest border border-hairline rounded-full py-4 px-6 font-body-md text-body-md text-on-surface-variant"
                style={cardShadow}
              />
            </View>
            <Pressable
              onPress={handleSendMessage}
              disabled={isAnalyzing}
              className={`w-14 h-14 rounded-full bg-primary-container items-center justify-center active:opacity-90 ${
                isAnalyzing ? "opacity-50" : ""
              }`}
            >
              <Icon name="send" size={24} color={COLORS.primary} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <BottomNav role="counsellor" />
    </Screen>
  );
}
