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
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { MotiView } from "moti";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
import { getRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";
import { callGemini } from "../../src/lib/ai";

// Resilient Gemini call (retries on overload + falls back across models).
const callAI = (messages) => callGemini(messages);

// ✅ Lightweight markdown renderer (no web markdown lib / no DOM).
// Renders inline **bold** / *italic* as styled <Text> runs.
const renderInline = (text, keyPrefix, baseClass) => {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <Text key={`${keyPrefix}-${i}`} className="font-sans-bold text-tertiary">
          {part.slice(2, -2)}
        </Text>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <Text
          key={`${keyPrefix}-${i}`}
          className="italic text-on-surface-variant"
        >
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
    if (!cleanLine) return <View key={idx} className="h-2" />;

    // Primary Headers (##)
    if (line.startsWith("## ")) {
      const title = line.replace("## ", "");
      return (
        <View key={idx} className="mt-6 mb-3 flex-row items-center gap-3">
          <View className="w-1.5 h-6 rounded-full bg-primary-container" />
          <Text className="font-headline-md text-headline-md text-primary flex-1 leading-tight">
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

      return (
        <View
          key={idx}
          className={`mt-5 mb-2 self-start flex-row items-center gap-1.5 px-3 py-1 rounded-full border ${
            isConflict
              ? "bg-secondary-container border-secondary-fixed-dim"
              : "bg-surface-container border-outline-variant"
          }`}
        >
          <Icon
            name={isStrength ? "check_circle" : isConflict ? "flare" : "label"}
            size={14}
            color={isConflict ? COLORS.onTertiaryContainer : COLORS.onSurfaceVariant}
          />
          <Text
            className={`font-label-sm text-label-sm ${
              isConflict ? "text-on-tertiary-container" : "text-on-surface-variant"
            }`}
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
        <View key={idx} className="flex-row items-start gap-3 my-2 pl-1">
          <View className="w-1.5 h-1.5 rounded-full bg-outline-variant mt-[10px]" />
          <Text className="font-body-md text-body-md text-on-surface-variant flex-1">
            {renderInline(content, `bl-${idx}`, "text-on-surface-variant")}
          </Text>
        </View>
      );
    }

    // Numbered Lists
    if (line.match(/^\d+\.\s+/)) {
      const num = line.match(/^(\d+)\./)[1];
      const content = line.replace(/^\d+\.\s+/, "");
      return (
        <View
          key={idx}
          className="bg-surface-container-lowest border border-hairline rounded-2xl p-4 my-3 flex-row items-start gap-3"
          style={{
            shadowColor: "#2a1e16",
            shadowOpacity: 0.04,
            shadowRadius: 15,
            shadowOffset: { width: 0, height: 4 },
            elevation: 2,
          }}
        >
          <LinearGradient
            colors={SAFFRON_GRADIENT}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              width: 28,
              height: 28,
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text className="font-sans-bold" style={{ color: "#fff", fontSize: 12 }}>
              {num}
            </Text>
          </LinearGradient>
          <Text className="font-body-md text-body-md text-on-surface-variant flex-1 pt-0.5">
            {renderInline(content, `nl-${idx}`, "text-on-surface-variant")}
          </Text>
        </View>
      );
    }

    return (
      <Text
        key={idx}
        className="font-body-md text-body-md text-on-surface-variant my-1.5"
      >
        {renderInline(line, `p-${idx}`, "text-on-surface-variant")}
      </Text>
    );
  };

  return <View>{text.split("\n").map((line, idx) => renderLine(line, idx))}</View>;
};

// Saffron round avatar used on AI bubbles + typing indicator.
const AiAvatar = () => (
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
      marginTop: 4,
    }}
  >
    <Icon name="self_improvement" size={20} color="#fff" />
  </LinearGradient>
);

const SUGGESTIONS = ["Perform Weekly Analysis", "Best routine?", "How to improve?"];

// Rotating "live" status shown while the AI is composing a reply.
const THINKING_WORDS = ["thinking…", "whispering…", "asking the Vedas…", "reflecting…", "contemplating…"];

export default function AIChat() {
  const router = useRouter();
  const { userDetails } = useUser();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [statusIdx, setStatusIdx] = useState(0);
  const listRef = useRef(null);

  // Cycle the status words while typing; reset when idle.
  useEffect(() => {
    if (!isTyping) {
      setStatusIdx(0);
      return;
    }
    const t = setInterval(() => setStatusIdx((i) => (i + 1) % THINKING_WORDS.length), 1100);
    return () => clearInterval(t);
  }, [isTyping]);

  const statusText = isTyping ? THINKING_WORDS[statusIdx] : "Online · here with you";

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
          text: `Hare Krishna, ${userDetails?.name || "there"}! How may I help you today?`,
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
          setIsTyping(false); // Double check it stays off
        }
      );
    };
    initAnalysis();
    return () => {
      isMounted = false;
    };
  }, [userDetails?.user_id]);

  const generateInitialAnalysis = async (data) => {
    setIsTyping(true);
    try {
      const prompt = `
                You are an advanced Behavioral & Spiritual AI Coach.
                Analyze the following 7-day activity data for ${userDetails.name}:
                ${JSON.stringify(data || analyticsData)}

                Structure your response precisely:
                ## Behavioral and Spiritual Analysis:
                **Strengths:**
                * Bullet points...
                **Areas for Improvement/Conflict:**
                * Bullet points...

                ## Suggestion for a "Best Routine":
                Include structured timing and strategic core principles.

                Keep the tone professional, encouraging, and deeply insightful.
            `;

      const responseText = await callAI([{ role: "user", content: prompt }]);

      setMessages((prev) => [
        ...prev,
        {
          role: "ai",
          text: responseText,
          time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } catch (err) {
      console.error("AI Analysis Error:", err);
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: `Analysis Error: ${err.message}`, time: "Now" },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSendMessage = async (directText = null) => {
    const messageText = directText || input;
    if (!messageText.trim() || isTyping) return;

    // Reset input immediately for better UX
    const userMsg = {
      role: "user",
      text: messageText,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setInput("");
    setMessages((prev) => [...prev, userMsg]);

    // If user asks for an analysis
    if (
      messageText.toLowerCase().includes("analyze") ||
      messageText.toLowerCase().includes("report")
    ) {
      await generateInitialAnalysis(analyticsData);
      return;
    }

    setIsTyping(true);
    try {
      const systemContext = analyticsData
        ? `Context - Student's 7-day activity data: ${JSON.stringify(analyticsData)}\n\n`
        : "";

      const chatMessages = [
        ...messages.map((m) => ({
          role: m.role === "ai" ? "assistant" : "user",
          content: m.text,
        })),
        { role: "user", content: systemContext + messageText },
      ];

      const responseText = await callAI(chatMessages);

      setMessages((prev) => [
        ...prev,
        {
          role: "ai",
          text: responseText,
          time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } catch (err) {
      console.error("AI Chat Error:", err);
      setMessages((prev) => [
        ...prev,
        {
          role: "ai",
          text: "I'm unable to process that right now. Let's try again.",
          time: "Now",
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const renderMessage = ({ item: msg, index: idx }) => {
    const isUser = msg.role === "user";
    return (
      <View
        className={`flex-row items-start gap-3 ${
          isUser ? "justify-end" : "justify-start"
        }`}
      >
        {!isUser && <AiAvatar />}
        <View
          className={`max-w-[85%] px-5 py-4 rounded-2xl ${
            isUser
              ? "bg-primary-container rounded-tr-none"
              : "bg-surface-container-lowest border border-hairline rounded-tl-none"
          }`}
          style={{
            shadowColor: "#2a1e16",
            shadowOpacity: 0.05,
            shadowRadius: 30,
            shadowOffset: { width: 0, height: 10 },
            elevation: 3,
          }}
        >
          {isUser ? (
            <Text
              className="font-body-md text-body-md leading-relaxed"
              style={{ color: "#fff" }}
            >
              {msg.text}
            </Text>
          ) : (
            <MarkdownMessage text={msg.text} />
          )}
          <Text
            className={`font-label-sm mt-3 uppercase ${
              isUser ? "text-white/60" : "text-outline-variant"
            }`}
            style={{ fontSize: 10, letterSpacing: 1.5 }}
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
        <View className="flex-row items-center justify-between px-4 py-3 border-b border-hairline bg-surface">
          <View className="flex-row items-center gap-4">
            <Pressable
              onPress={() => router.back()}
              className="active:opacity-80"
              hitSlop={10}
            >
              <Icon name="arrow_back" size={24} color={COLORS.primary} />
            </Pressable>
            <View>
              <Text className="font-headline-md text-headline-md text-primary leading-tight">
                {userDetails?.name || ""}
              </Text>
              <View className="flex-row items-center gap-1.5">
                <MotiView
                  from={{ opacity: 0.35 }}
                  animate={{ opacity: isTyping ? 1 : 0.5 }}
                  transition={{ loop: isTyping, type: "timing", duration: 700 }}
                  className="w-2 h-2 rounded-full bg-primary-container"
                />
                <Text className="font-label-sm text-label-sm text-on-surface-variant">
                  {statusText}
                </Text>
              </View>
            </View>
          </View>
          <Pressable className="active:opacity-80" hitSlop={10}>
            <Icon name="settings" size={24} color={COLORS.primary} />
          </Pressable>
        </View>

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
            gap: 32,
          }}
          onContentSizeChange={scrollToBottom}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            isTyping ? (
              <View className="flex-row items-start gap-3">
                <AiAvatar />
                <View
                  className="flex-row gap-1.5 items-center bg-surface-container-lowest border border-hairline px-4 py-3 rounded-full"
                  style={{
                    shadowColor: "#2a1e16",
                    shadowOpacity: 0.04,
                    shadowRadius: 15,
                    shadowOffset: { width: 0, height: 4 },
                    elevation: 2,
                  }}
                >
                  <View className="w-1.5 h-1.5 bg-primary-container rounded-full" />
                  <View className="w-1.5 h-1.5 bg-primary-container rounded-full" />
                  <View className="w-1.5 h-1.5 bg-primary-container rounded-full" />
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
                className="px-4 h-9 justify-center bg-surface-container-lowest border border-hairline rounded-full active:opacity-80"
                style={{
                  shadowColor: "#2a1e16",
                  shadowOpacity: 0.04,
                  shadowRadius: 15,
                  shadowOffset: { width: 0, height: 4 },
                  elevation: 2,
                }}
              >
                <Text className="font-label-sm text-label-sm text-tertiary">
                  {chip}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {/* Input Bar */}
        <View className="bg-surface border-t border-hairline px-4 py-4 pb-6">
          <View className="relative justify-center">
            <TextInput
              placeholder="Share your spiritual journey..."
              placeholderTextColor={COLORS.outlineVariant}
              value={input}
              onChangeText={setInput}
              onSubmitEditing={() => handleSendMessage()}
              returnKeyType="send"
              className="bg-surface-container-lowest border border-hairline rounded-full py-4 pl-6 pr-16 font-body-md text-body-md text-on-surface"
            />
            <Pressable
              onPress={() => handleSendMessage()}
              disabled={!input.trim() || isTyping}
              className="absolute right-2 active:opacity-80"
              style={{ opacity: !input.trim() || isTyping ? 0.3 : 1 }}
            >
              <LinearGradient
                colors={SAFFRON_GRADIENT}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="send" size={20} color="#fff" />
              </LinearGradient>
            </Pressable>
          </View>
          <View className="items-center pt-3">
            <Text className="font-label-sm text-label-sm text-outline-variant italic">
              Guided by the eternal wisdom of the Vedas.
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
