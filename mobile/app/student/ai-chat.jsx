import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { MotiView } from "moti";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import { COLORS } from "../../src/theme";
import { getRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";
import { openChatGPTWithPrompt } from "../../src/lib/chatGptUtils";

// AI avatar gradient — blue → indigo, matching the web `from-[#1a73e8] to-[#6366f1]`.
const AI_AVATAR_GRADIENT = ["#1a73e8", "#6366f1"];

// ✅ Lightweight markdown renderer (no web markdown lib / no DOM).
// Renders inline **bold** (blue) / *italic* (gray) as styled <Text> runs.
const renderInline = (text, keyPrefix, baseClass) => {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <Text key={`${keyPrefix}-${i}`} className="font-sans-extrabold text-[#1a73e8]">
          {part.slice(2, -2)}
        </Text>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <Text key={`${keyPrefix}-${i}`} className="italic text-[#4b5563]">
          {part.slice(1, -1)}
        </Text>
      );
    }
    return (
      <Text key={`${keyPrefix}-${i}`} className={baseClass}>
        {part}
      </Text>
    );
  });
};

const MarkdownMessage = ({ text }) => {
  const renderLine = (line, idx) => {
    const cleanLine = line.trim();
    if (!cleanLine) return <View key={idx} className="h-3" />;

    // Primary Headers (##) — blue bar + uppercase title (purple for "Routine").
    if (line.startsWith("## ")) {
      const title = line.replace("## ", "");
      const isRoutine = title.toLowerCase().includes("routine");
      const accent = isRoutine ? "#8b5cf6" : "#1a73e8";
      return (
        <View key={idx} className="mt-8 mb-4 flex-row items-center gap-3">
          <View
            style={{ width: 6, height: 24, borderRadius: 999, backgroundColor: accent }}
          />
          <Text
            className="font-sans-extrabold uppercase flex-1"
            style={{ fontSize: 17, color: accent, letterSpacing: -0.3, lineHeight: 22 }}
          >
            {title}
          </Text>
        </View>
      );
    }

    // Section Cards (detecting bold headers like **Strengths:**)
    if (cleanLine.startsWith("**") && cleanLine.endsWith(":**")) {
      const title = cleanLine.replace(/\*\*|:/g, "");
      const isStrength = title.toLowerCase().includes("strength");
      const isConflict =
        title.toLowerCase().includes("conflict") ||
        title.toLowerCase().includes("improvement");

      const badge = isStrength
        ? { bg: "#f0fdf4", fg: "#15803d", emoji: "✨" }
        : isConflict
        ? { bg: "#fffbeb", fg: "#b45309", emoji: "🎯" }
        : { bg: "#f3f4f6", fg: "#374151", emoji: "📝" };

      return (
        <View
          key={idx}
          className="mt-5 mb-2 self-start flex-row items-center gap-2 px-3 py-1.5 rounded-xl"
          style={{ backgroundColor: badge.bg }}
        >
          <Text style={{ fontSize: 14 }}>{badge.emoji}</Text>
          <Text
            className="font-sans-extrabold uppercase"
            style={{ fontSize: 12, color: badge.fg, letterSpacing: 1.5 }}
          >
            {title}
          </Text>
        </View>
      );
    }

    // Bullet Lists
    if (line.match(/^[\*\-]\s+/)) {
      const content = line.replace(/^[\*\-]\s+/, "");
      return (
        <View key={idx} className="flex-row items-start gap-3 my-2.5 pl-1">
          <View
            className="rounded-full"
            style={{ width: 6, height: 6, backgroundColor: "#e2e8f0", marginTop: 8 }}
          />
          <Text
            className="font-sans-bold flex-1"
            style={{ fontSize: 14.5, lineHeight: 23, color: "#334155" }}
          >
            {renderInline(content, `bl-${idx}`, "font-sans-bold text-[#334155]")}
          </Text>
        </View>
      );
    }

    // Numbered Lists — white card + blue rounded-square badge.
    if (line.match(/^\d+\.\s+/)) {
      const num = line.match(/^(\d+)\./)[1];
      const content = line.replace(/^\d+\.\s+/, "");
      return (
        <View
          key={idx}
          className="bg-white rounded-[20px] p-4 my-3 flex-row items-start gap-3"
          style={{
            borderWidth: 1,
            borderColor: "#f3f4f6",
            shadowColor: "#0f172a",
            shadowOpacity: 0.04,
            shadowRadius: 15,
            shadowOffset: { width: 0, height: 4 },
            elevation: 2,
          }}
        >
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 8,
              backgroundColor: "#1a73e8",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text className="font-sans-extrabold" style={{ color: "#fff", fontSize: 11 }}>
              {num}
            </Text>
          </View>
          <Text
            className="font-sans-bold flex-1"
            style={{ fontSize: 14, lineHeight: 22, color: "#334155" }}
          >
            {renderInline(content, `nl-${idx}`, "font-sans-bold text-[#334155]")}
          </Text>
        </View>
      );
    }

    return (
      <Text
        key={idx}
        className="font-sans-bold my-1.5"
        style={{ fontSize: 14.5, lineHeight: 25, color: "#475569" }}
      >
        {renderInline(line, `p-${idx}`, "font-sans-bold text-[#475569]")}
      </Text>
    );
  };

  return <View>{text.split("\n").map((line, idx) => renderLine(line, idx))}</View>;
};

// Blue→indigo rounded-square avatar (bolt icon) shown on AI bubbles.
const AiAvatar = () => (
  <LinearGradient
    colors={AI_AVATAR_GRADIENT}
    start={{ x: 0, y: 1 }}
    end={{ x: 1, y: 0 }}
    style={{
      width: 36,
      height: 36,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 4,
      shadowColor: "#1a73e8",
      shadowOpacity: 0.25,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 4,
    }}
  >
    <Icon name="bolt" size={18} color="#fff" />
  </LinearGradient>
);

const SUGGESTIONS = ["Perform Weekly Analysis", "Best routine?", "How to improve?"];


export default function AIChat() {
  const router = useRouter();
  const { userDetails } = useUser();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const listRef = useRef(null);

  const statusText = "ChatGPT Assistant";

  const scrollToBottom = () => {
    listRef.current?.scrollToEnd?.({ animated: true });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  useEffect(() => {
    let isMounted = true;
    const initAnalysis = async () => {
      if (!userDetails?.user_id || analyticsData) return;

      // Initial greeting
      setMessages([
        {
          role: "ai",
          text: `Hare Krishna, ${userDetails?.name || "there"}! Ask any question or request a Sadhana report analysis. We will bundle your 7-day activity metrics and open ChatGPT for you!`,
          time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);

      // Load data in background but keep loader OFF
      setIsTyping(false);
      getRequest(
        "/student-activities-analytics",
        { user_id: userDetails.user_id, filter: "7days" },
        async (response) => {
          if (!isMounted) return;
          const rawData = response.data?.data || response.data;
          setAnalyticsData(rawData);
        }
      );
    };
    initAnalysis();
    return () => {
      isMounted = false;
    };
  }, [userDetails?.user_id]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // The chat no longer calls an in-app model: the question + the student's 7-day analytics are
  // bundled into one prompt and handed to ChatGPT (link when it fits, share sheet otherwise).
  const handleSendMessage = async (directText = null) => {
    const messageText = directText || input;
    if (!messageText.trim()) return;

    const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: messageText, time: timestamp }]);
    setIsTyping(true);

    const studentName = userDetails?.name || "Student";
    const userId = userDetails?.user_id || "N/A";
    const formattedAnalytics = analyticsData ? JSON.stringify(analyticsData, null, 2) : "No 7-day analytics available";

    const fileContent = `==================================================
SADHANA GPT - STUDENT ACTIVITY & COGNITIVE DATA
==================================================
Student Name: ${studentName}
User ID: ${userId}
Generated Date: ${new Date().toLocaleString()}

--------------------------------------------------
USER PROMPT / INSTRUCTION:
--------------------------------------------------
${messageText}

--------------------------------------------------
7-DAY SADHANA ACTIVITY ANALYTICS & LOGS:
--------------------------------------------------
${formattedAnalytics}

==================================================
INSTRUCTIONS FOR CHATGPT:
Please act as an expert Behavioral and Spiritual Sadhana Coach.
Analyze the student's activity data above and answer the user's prompt thoughtfully with actionable insights.
==================================================`;

    setIsTyping(false);
    showToast("Sadhana data bundled - opening ChatGPT...");

    setMessages((prev) => [
      ...prev,
      {
        role: "ai",
        text: "**Data Ready!**\n\nYour 7-day activity metrics and prompt have been bundled.\n\nOpening ChatGPT...",
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);

    setTimeout(() => {
      openChatGPTWithPrompt(fileContent);
    }, 1000);
  };

  const renderMessage = ({ item: msg }) => {
    const isUser = msg.role === "user";
    return (
      <View
        className={`flex-row items-start gap-3 ${
          isUser ? "justify-end" : "justify-start"
        }`}
      >
        {!isUser && <AiAvatar />}
        <View
          className={`max-w-[85%] px-5 py-4 rounded-[24px] ${
            isUser ? "bg-[#1a73e8] rounded-tr-none" : "bg-white rounded-tl-none"
          }`}
          style={{
            borderWidth: isUser ? 0 : 1,
            borderColor: "#f3f4f6",
            shadowColor: "#0f172a",
            shadowOpacity: 0.05,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
            elevation: 2,
          }}
        >
          {isUser ? (
            <Text
              className="font-sans-semibold leading-relaxed"
              style={{ color: "#fff", fontSize: 15 }}
            >
              {msg.text}
            </Text>
          ) : (
            <MarkdownMessage text={msg.text} />
          )}
          <Text
            className="font-sans-extrabold mt-3 uppercase"
            style={{
              fontSize: 10,
              letterSpacing: 1.5,
              color: isUser ? "rgba(255,255,255,0.5)" : "#d1d5db",
            }}
          >
            {msg.time}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <Screen edges={["top"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Header */}
        <View
          className="flex-row items-center justify-between px-5 py-4 bg-white"
          style={{
            borderBottomWidth: 1,
            borderBottomColor: "#f3f4f6",
            shadowColor: "#0f172a",
            shadowOpacity: 0.04,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 2 },
            elevation: 2,
          }}
        >
          <View className="flex-row items-center gap-4">
            <Pressable
              onPress={() => router.back()}
              className="w-10 h-10 rounded-full items-center justify-center active:opacity-70"
              style={{ borderWidth: 1, borderColor: "#f3f4f6" }}
              hitSlop={8}
            >
              <Icon name="chevron_left" size={24} color="#0f172a" />
            </Pressable>
            <View>
              <Text
                className="font-sans-extrabold text-[#0f172a]"
                style={{ fontSize: 17, letterSpacing: -0.3 }}
              >
                {userDetails?.name || ""}
              </Text>
              <View className="flex-row items-center gap-1.5 mt-1.5">
                <MotiView
                  from={{ opacity: 0.35 }}
                  animate={{ opacity: 1 }}
                  transition={{ loop: true, type: "timing", duration: 800 }}
                  className="rounded-full bg-[#1a73e8]"
                  style={{ width: 8, height: 8 }}
                />
                <Text
                  className="font-sans-extrabold uppercase text-[#9ca3af]"
                  style={{ fontSize: 11, letterSpacing: 1.5 }}
                >
                  {statusText}
                </Text>
              </View>
            </View>
          </View>
          <Pressable
            className="w-10 h-10 rounded-full items-center justify-center active:opacity-70"
            style={{ backgroundColor: "#eff6ff" }}
            hitSlop={8}
          >
            <Icon name="settings" size={20} color={COLORS.primary} />
          </Pressable>
        </View>

        {toastMessage ? (
          <View pointerEvents="none" style={{ position: "absolute", top: 90, left: 0, right: 0, alignItems: "center", zIndex: 50 }}>
            <View style={{ backgroundColor: "#0f172a", paddingHorizontal: 20, paddingVertical: 12, borderRadius: 999 }}>
              <Text style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>{toastMessage}</Text>
            </View>
          </View>
        ) : null}

        {/* Chat Area */}
        <FlatList
          ref={listRef}
          style={{ flex: 1 }}
          data={messages}
          keyExtractor={(_, idx) => String(idx)}
          renderItem={renderMessage}
          contentContainerStyle={{
            paddingTop: 24,
            paddingHorizontal: 16,
            paddingBottom: 24,
            gap: 20,
          }}
          onContentSizeChange={scrollToBottom}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            isTyping ? (
              <View className="flex-row items-center gap-3">
                <View
                  className="items-center justify-center bg-[#f9fafb] rounded-2xl"
                  style={{ width: 36, height: 36 }}
                >
                  <ActivityIndicator size="small" color={COLORS.primary} />
                </View>
                <View
                  className="flex-row gap-1.5 items-center bg-white px-5 py-4 rounded-[24px] rounded-tl-none"
                  style={{ borderWidth: 1, borderColor: "#f3f4f6" }}
                >
                  {[0, 1, 2].map((i) => (
                    <MotiView
                      key={i}
                      from={{ translateY: 0, opacity: 0.5 }}
                      animate={{ translateY: -4, opacity: 1 }}
                      transition={{
                        loop: true,
                        type: "timing",
                        duration: 500,
                        delay: i * 120,
                      }}
                      className="rounded-full bg-[#60a5fa]"
                      style={{ width: 6, height: 6 }}
                    />
                  ))}
                </View>
              </View>
            ) : null
          }
        />

        {/* Suggestion Chips */}
        {!isTyping && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mb-3"
            style={{ flexGrow: 0, maxHeight: 44 }}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: "center" }}
          >
            {SUGGESTIONS.map((chip) => (
              <Pressable
                key={chip}
                onPress={() => handleSendMessage(chip)}
                className="px-4 h-9 justify-center bg-white rounded-full active:opacity-80"
                style={{
                  borderWidth: 1,
                  borderColor: "#dbeafe",
                  shadowColor: "#0f172a",
                  shadowOpacity: 0.04,
                  shadowRadius: 12,
                  shadowOffset: { width: 0, height: 2 },
                  elevation: 1,
                }}
              >
                <Text
                  className="font-sans-extrabold text-[#1a73e8]"
                  style={{ fontSize: 12 }}
                >
                  {chip}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {/* Input Bar */}
        <View
          className="bg-white px-4 py-4 pb-6"
          style={{ borderTopWidth: 1, borderTopColor: "#f3f4f6" }}
        >
          <View className="relative justify-center">
            <TextInput
              placeholder="Type message & open in ChatGPT..."
              placeholderTextColor="#cbd5e1"
              value={input}
              onChangeText={setInput}
              onSubmitEditing={() => handleSendMessage()}
              returnKeyType="send"
              className="bg-[#f8fafc] rounded-full py-4 pl-6 pr-16 font-sans-bold text-[#0f172a]"
              style={{ fontSize: 15, borderWidth: 2, borderColor: "#eff6ff" }}
            />
            <Pressable
              onPress={() => handleSendMessage()}
              disabled={!input.trim()}
              className="absolute right-2 active:opacity-80"
              style={{ opacity: !input.trim() ? 0.3 : 1 }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 999,
                  backgroundColor: "#1a73e8",
                  alignItems: "center",
                  justifyContent: "center",
                  shadowColor: "#1a73e8",
                  shadowOpacity: 0.3,
                  shadowRadius: 12,
                  shadowOffset: { width: 0, height: 6 },
                  elevation: 5,
                }}
              >
                <Icon name="send" size={20} color="#fff" />
              </View>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
