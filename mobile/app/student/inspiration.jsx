import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  Image,
  FlatList,
  ScrollView,
  ActivityIndicator,
  Share,
  Linking,
} from "react-native";
import { WebView } from "react-native-webview";
import { LinearGradient } from "expo-linear-gradient";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import BottomNav from "../../src/components/BottomNav";
import { LiveStudentArea } from "../../src/reading-lecture/components/LiveAreas";
import { TabBar } from "../../src/reading-lecture/components/Areas";
import { ToastHost } from "../../src/reading-lecture/components/ui";
import { COLORS } from "../../src/theme";
import { getRequest } from "../../src/services/api";
import { IMAGE_URL } from "../../src/config";
import { useUser } from "../../src/hooks/useUser";
import { SLOKAS } from "../../src/lib/slokas";

// Built-in wisdom shown when the backend has no content yet (real content appears above these).
const FALLBACK_QUOTES = SLOKAS.map((s, i) => ({
  id: `sloka-${i}`,
  content_type: "quote",
  content: s.text,
  _ref: s.ref,
  _fallback: true,
}));

// Extract the 11-char YouTube id from any watch/embed/youtu.be URL. (ground truth: web extractYouTubeId)
const extractYouTubeId = (url) => {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
};

// Build an image URL: absolute stays as-is, otherwise prefix IMAGE_URL + uploads path. (ground truth: web img src)
const buildImageUrl = (content) => {
  if (!content) return "";
  if (content.startsWith("http")) return content;
  return `${IMAGE_URL}${content.includes("/") ? content : "/uploads/content/" + content}`;
};

// RN native share sheet (replaces navigator.share / clipboard fallback).
const handleShare = async (title, url) => {
  try {
    await Share.share({ title: title || "Inspiration", message: url, url });
  } catch (err) {
    console.log("Error sharing", err);
  }
};

const FILTERS = ["All", "Quote", "Video", "Link", "Image"];

// Soft card shadow matching web shadow-[0_15px_40px_rgba(0,0,0,0.03)]
const CARD_SHADOW = {
  shadowColor: "#0f172a",
  shadowOpacity: 0.05,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

export default function Inspiration() {
  const { userDetails } = useUser();
  const [section, setSection] = useState("hearing"); // "hearing" | "reading" | "library"
  const [activeFilter, setActiveFilter] = useState("All");
  const [inspirations, setInspirations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  const fetchInspirations = useCallback(
    (pageNum = 1, append = false) => {
      if (!userDetails?.user_id) return;

      if (append) setIsFetchingMore(true);
      else setIsLoading(true);

      let typeParam = "";
      if (activeFilter === "Quote") typeParam = "quote";
      else if (activeFilter === "Video") typeParam = "youtube";
      else if (activeFilter === "Link") typeParam = "url";
      else if (activeFilter === "Image") typeParam = "image";

      const payload = {
        user_id: userDetails.user_id,
        page_no: pageNum,
        search_text: "",
        content_type: typeParam,
      };

      getRequest("/student-content-list", payload, (res) => {
        const resData = res?.data;
        if (resData && resData.status === 1) {
          const newData = Array.isArray(resData.data)
            ? resData.data
            : resData.data?.data || [];

          if (append) {
            setInspirations((prev) => [...prev, ...newData]);
          } else {
            setInspirations(newData);
          }

          // If less than 5 items returned, assume no more content
          if (newData.length < 5) setHasMore(false);
          else setHasMore(true);
        }
        setIsLoading(false);
        setIsFetchingMore(false);
      });
    },
    [userDetails, activeFilter]
  );

  useEffect(() => {
    if (section !== "library") return;
    setPage(1);
    fetchInspirations(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails, activeFilter, section, fetchInspirations]);

  const loadMore = () => {
    if (isLoading || isFetchingMore || !hasMore) return;
    const nextPage = page + 1;
    setPage(nextPage);
    fetchInspirations(nextPage, true);
  };

  const renderItem = ({ item, index }) => {
    const type = item.content_type;

    // Quote / Text Format — white card, blue left accent, big italic quote.
    if (!type || type === "text" || type === "quote" || item.type === "text") {
      return (
        <View
          className="bg-white p-8"
          style={{
            borderRadius: 40,
            borderWidth: 1,
            borderColor: "#f9fafb",
            borderLeftWidth: 8,
            borderLeftColor: "#3b82f6",
            ...CARD_SHADOW,
          }}
        >
          <View className="mb-6" style={{ opacity: 0.2 }}>
            <Icon name="format_quote" size={40} color="#1e293b" />
          </View>
          <Text
            className="font-sans-bold italic mb-8"
            style={{ fontSize: 22, lineHeight: 34, color: "#1e293b" }}
          >
            {item.content}
          </Text>
          <View
            className="flex-row items-center justify-between"
            style={{ paddingTop: 24, borderTopWidth: 1, borderTopColor: "#f9fafb" }}
          >
            <View
              className="rounded-lg"
              style={{ backgroundColor: "#eff6ff", paddingHorizontal: 12, paddingVertical: 6 }}
            >
              <Text
                className="font-sans-extrabold uppercase"
                style={{ fontSize: 11, letterSpacing: 1.5, color: "#2563eb" }}
              >
                Daily Wisdom
              </Text>
            </View>
            <Pressable
              onPress={() => handleShare(item.content, item.content)}
              hitSlop={8}
              className="active:opacity-70 p-2"
            >
              <Icon name="share" size={20} color="#9ca3af" />
            </Pressable>
          </View>
        </View>
      );
    }

    // Image Format — tall 4:5, gradient overlay, floating share button.
    if (type === "image" || type === "image_quote") {
      return (
        <View
          className="overflow-hidden"
          style={{
            borderRadius: 40,
            borderWidth: 4,
            borderColor: "#ffffff",
            aspectRatio: 4 / 5,
            width: "100%",
            ...CARD_SHADOW,
          }}
        >
          <Image
            source={{ uri: buildImageUrl(item.content) }}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            resizeMode="cover"
          />
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.2)", "rgba(0,0,0,0.8)"]}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              bottom: 0,
              padding: 40,
              justifyContent: "flex-end",
              alignItems: "flex-end",
            }}
          >
            <Pressable
              onPress={() => handleShare("Shared Image", item.content)}
              className="items-center justify-center active:opacity-80"
              style={{
                width: 48,
                height: 48,
                borderRadius: 999,
                backgroundColor: "rgba(255,255,255,0.2)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.3)",
              }}
            >
              <Icon name="share" size={20} color="#ffffff" />
            </Pressable>
          </LinearGradient>
        </View>
      );
    }

    // YouTube Format — WebView embed + red "YouTube Lesson" label.
    if (type === "youtube") {
      const videoId = extractYouTubeId(item.content);
      return (
        <View
          className="bg-white overflow-hidden"
          style={{ borderRadius: 40, borderWidth: 1, borderColor: "#f9fafb", ...CARD_SHADOW }}
        >
          <View style={{ aspectRatio: 16 / 9, width: "100%", backgroundColor: "#000000" }}>
            {videoId ? (
              <WebView
                source={{ uri: `https://www.youtube.com/embed/${videoId}` }}
                style={{ flex: 1, backgroundColor: "#000000" }}
                allowsFullscreenVideo
                javaScriptEnabled
                domStorageEnabled
                mediaPlaybackRequiresUserAction
              />
            ) : (
              <View className="flex-1 items-center justify-center" style={{ backgroundColor: "#111827" }}>
                <Text style={{ color: "#ffffff" }}>Invalid Video URL</Text>
              </View>
            )}
          </View>
          <View className="p-8">
            <View className="flex-row items-center justify-between">
              <View
                className="flex-row items-center rounded-lg"
                style={{ backgroundColor: "#fef2f2", paddingHorizontal: 12, paddingVertical: 6, gap: 8 }}
              >
                <View style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: "#ef4444" }} />
                <Text
                  className="font-sans-extrabold uppercase"
                  style={{ fontSize: 11, letterSpacing: 1.5, color: "#dc2626" }}
                >
                  YouTube Lesson
                </Text>
              </View>
              <Pressable
                onPress={() => handleShare("YouTube Inspiration", item.content)}
                hitSlop={8}
                className="active:opacity-70 p-2"
              >
                <Icon name="share" size={24} color="#9ca3af" />
              </Pressable>
            </View>
          </View>
        </View>
      );
    }

    // URL / Link Format — blue link chip card.
    if (type === "url") {
      return (
        <Pressable
          onPress={() => Linking.openURL(item.content)}
          className="bg-white flex-row items-center p-8 active:opacity-90"
          style={{ borderRadius: 40, borderWidth: 1, borderColor: "#f9fafb", gap: 24, ...CARD_SHADOW }}
        >
          <View
            className="items-center justify-center"
            style={{ width: 64, height: 64, borderRadius: 24, backgroundColor: "#eff6ff" }}
          >
            <Icon name="link" size={32} color="#2563eb" />
          </View>
          <View className="flex-1">
            <Text
              className="font-sans-extrabold mb-2"
              style={{ fontSize: 17, lineHeight: 22, color: "#1e293b" }}
              numberOfLines={2}
            >
              Internal Resource
            </Text>
            <Text
              className="font-sans-medium"
              style={{ fontSize: 13, color: "#9ca3af", maxWidth: 180 }}
              numberOfLines={1}
            >
              {item.content}
            </Text>
          </View>
          <Icon name="chevron_right" size={22} color="#d1d5db" />
        </Pressable>
      );
    }

    return null;
  };

  const keyExtractor = (item, index) =>
    String(item.id || item.title || index);

  // Real content on top; built-in wisdom quotes appended (only for All / Quote filters)
  // so the page is never empty. When real content is added it shows above these.
  const showFallback = activeFilter === "All" || activeFilter === "Quote";
  const feedData = isLoading
    ? []
    : showFallback
    ? [...inspirations, ...FALLBACK_QUOTES]
    : inspirations;

  return (
    <Screen edges={["top"]}>
      {/* Header */}
      <View className="flex-row items-start justify-between px-6 pt-10 pb-6">
        <View>
          <Text
            className="font-sans-extrabold"
            style={{ fontSize: 28, lineHeight: 32, letterSpacing: -0.5, color: "#0f172a" }}
          >
            Daily Wisdom
          </Text>
          <Text className="font-sans-medium mt-1" style={{ fontSize: 14, color: "#9ca3af" }}>
            {todayLabel}
          </Text>
        </View>
        <Pressable
          className="items-center justify-center active:opacity-70"
          style={{ width: 48, height: 48, borderRadius: 999, backgroundColor: "#ffffff", ...CARD_SHADOW }}
        >
          <Icon name="tune" size={24} color="#0f172a" />
        </Pressable>
      </View>

      {/* Sections (web: Hearing first and opened by default) */}
      <View className="px-6 mb-4">
        <TabBar tabs={[["hearing", "🎧 Hearing"], ["reading", "📖 Reading"], ["library", "📚 Library"]]} value={section} onChange={setSection} />
      </View>

      {section !== "library" ? (
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 128 }}>
          <LiveStudentArea key={section} section={section} />
        </ScrollView>
      ) : (
        <FlatList
          data={feedData}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 128, gap: 32 }}
          ListHeaderComponent={
            <View style={{ marginHorizontal: -24, marginBottom: 32 }}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 24, gap: 12 }}
              >
                {FILTERS.map((filter) => {
                  const active = activeFilter === filter;
                  return (
                    <Pressable
                      key={filter}
                      onPress={() => setActiveFilter(filter)}
                      className="rounded-full active:opacity-90"
                      style={{
                        paddingHorizontal: 24,
                        paddingVertical: 10,
                        borderWidth: 1,
                        backgroundColor: active ? "#1e293b" : "#ffffff",
                        borderColor: active ? "#1e293b" : "#f3f4f6",
                        ...(active
                          ? { shadowColor: "#0f172a", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 }
                          : {}),
                      }}
                    >
                      <Text
                        className="font-sans-bold"
                        style={{ fontSize: 14, color: active ? "#ffffff" : "#6b7280" }}
                      >
                        {filter}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          }
          ListEmptyComponent={
            isLoading ? (
              <View className="items-center justify-center pt-20 gap-3">
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text className="font-sans-medium" style={{ color: "#6b7280" }}>
                  Loading inspiration...
                </Text>
              </View>
            ) : (
              <View className="items-center pt-10">
                <Text className="font-sans-medium" style={{ fontSize: 18, color: "#6b7280" }}>
                  No content found
                </Text>
              </View>
            )
          }
          ListFooterComponent={
            isFetchingMore ? (
              <View className="pt-4 pb-10 items-center">
                <ActivityIndicator size="large" color={COLORS.primary} />
              </View>
            ) : null
          }
        />
      )}

      <BottomNav role="student" />
      <ToastHost />
    </Screen>
  );
}
