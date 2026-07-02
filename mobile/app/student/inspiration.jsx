import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  Image,
  FlatList,
  ActivityIndicator,
  Share,
  Linking,
} from "react-native";
import { WebView } from "react-native-webview";
import { LinearGradient } from "expo-linear-gradient";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import BottomNav from "../../src/components/BottomNav";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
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

export default function Inspiration() {
  const { userDetails } = useUser();
  const [activeFilter, setActiveFilter] = useState("All");
  const [inspirations, setInspirations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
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
    setPage(1);
    fetchInspirations(1, false);
  }, [userDetails, activeFilter, fetchInspirations]);

  const loadMore = () => {
    if (isFetchingMore || !hasMore || isLoading) return;
    const nextPage = page + 1;
    setPage(nextPage);
    fetchInspirations(nextPage, true);
  };

  const renderItem = ({ item }) => {
    const type = item.content_type;

    // Quote / Text Format (Maroon hero card)
    if (!type || type === "text" || type === "quote" || item.type === "text") {
      return (
        <View
          className="rounded-2xl p-8 overflow-hidden"
          style={{
            backgroundColor: COLORS.onTertiaryContainer,
            shadowColor: "#2a1e16",
            shadowOpacity: 0.05,
            shadowRadius: 30,
            shadowOffset: { width: 0, height: 10 },
            elevation: 4,
          }}
        >
          <View className="absolute top-4 left-4 opacity-10" pointerEvents="none">
            <Icon name="format_quote" size={64} color={COLORS.white} />
          </View>
          <Text
            className="font-headline-md text-headline-md-mobile italic leading-relaxed text-center mb-6"
            style={{ color: COLORS.secondaryFixed }}
          >
            {item.content}
          </Text>
          <View className="h-px w-12 self-center mb-4" style={{ backgroundColor: "rgba(255,222,173,0.3)" }} />
          <View className="flex-row items-center justify-center gap-4">
            <Text
              className="font-label-md uppercase tracking-widest"
              style={{ color: COLORS.secondaryFixed }}
            >
              {item._ref || "Daily Wisdom"}
            </Text>
            <Pressable
              onPress={() => handleShare(item._ref || "Daily Wisdom", item.content)}
              className="active:opacity-70"
            >
              <Icon name="share" size={18} color={COLORS.secondaryFixed} />
            </Pressable>
          </View>
        </View>
      );
    }

    // Image Format (Tall 4:5)
    if (type === "image" || type === "image_quote") {
      return (
        <View
          className="rounded-2xl overflow-hidden border border-hairline bg-surface-container-lowest"
          style={{
            shadowColor: "#2a1e16",
            shadowOpacity: 0.05,
            shadowRadius: 30,
            shadowOffset: { width: 0, height: 10 },
            elevation: 4,
          }}
        >
          <View style={{ aspectRatio: 4 / 5, width: "100%" }} className="relative">
            <Image
              source={{ uri: buildImageUrl(item.content) }}
              style={{ width: "100%", height: "100%" }}
              resizeMode="cover"
            />
            <LinearGradient
              colors={["transparent", "rgba(0,0,0,0.1)", "rgba(0,0,0,0.6)"]}
              style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: 0, justifyContent: "flex-end", padding: 24 }}
            >
              <View className="flex-row items-center gap-2 mb-2">
                <Icon name="center_focus_weak" size={16} color="rgba(255,255,255,0.8)" />
                <Text className="font-label-sm" style={{ color: "rgba(255,255,255,0.8)" }}>
                  Darsana of the Day
                </Text>
              </View>
              <Text className="font-headline-md" style={{ color: COLORS.white }}>
                Inspiration of the Day
              </Text>
            </LinearGradient>
          </View>
          <View className="flex-row items-center justify-between p-6 bg-surface-container-lowest">
            <View className="flex-row gap-4">
              <Icon name="favorite" size={24} color={COLORS.outline} />
              <Pressable onPress={() => handleShare("Shared Image", item.content)} className="active:opacity-70">
                <Icon name="share" size={24} color={COLORS.outline} />
              </Pressable>
            </View>
            <Icon name="bookmark" size={24} color={COLORS.outline} />
          </View>
        </View>
      );
    }

    // YouTube Format
    if (type === "youtube") {
      const videoId = extractYouTubeId(item.content);
      return (
        <View
          className="rounded-2xl overflow-hidden border border-hairline bg-surface-container-lowest"
          style={{
            shadowColor: "#2a1e16",
            shadowOpacity: 0.05,
            shadowRadius: 30,
            shadowOffset: { width: 0, height: 10 },
            elevation: 4,
          }}
        >
          <View style={{ aspectRatio: 16 / 9, width: "100%", backgroundColor: COLORS.onSurfaceVariant }}>
            {videoId ? (
              <WebView
                source={{ uri: `https://www.youtube.com/embed/${videoId}` }}
                style={{ flex: 1, backgroundColor: COLORS.onSurfaceVariant }}
                allowsFullscreenVideo
                javaScriptEnabled
                domStorageEnabled
                mediaPlaybackRequiresUserAction
              />
            ) : (
              <View className="flex-1 items-center justify-center">
                <Text style={{ color: COLORS.white }}>Invalid Video URL</Text>
              </View>
            )}
          </View>
          <View className="p-6">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <View className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS.primaryContainer }} />
                <Text className="font-label-sm uppercase" style={{ color: COLORS.primary }}>
                  Lecture
                </Text>
              </View>
              <Pressable onPress={() => handleShare("YouTube Inspiration", item.content)} className="active:opacity-70">
                <Icon name="share" size={22} color={COLORS.outline} />
              </Pressable>
            </View>
          </View>
        </View>
      );
    }

    // URL / Link Format
    if (type === "url") {
      return (
        <Pressable
          onPress={() => Linking.openURL(item.content)}
          className="flex-row items-center gap-4 rounded-2xl border border-hairline bg-surface-container-lowest p-6 active:opacity-90"
          style={{
            shadowColor: "#2a1e16",
            shadowOpacity: 0.05,
            shadowRadius: 30,
            shadowOffset: { width: 0, height: 10 },
            elevation: 4,
          }}
        >
          <View className="h-16 w-16 items-center justify-center rounded-lg bg-secondary-container shrink-0">
            <Icon name="link" size={30} color={COLORS.onTertiaryContainer} />
          </View>
          <View className="flex-1 min-w-0">
            <Text className="font-label-md uppercase tracking-wider mb-1" style={{ color: COLORS.primary }}>
              Recommended Read
            </Text>
            <Text className="font-headline-md text-headline-md-mobile text-on-surface mb-2" numberOfLines={1}>
              Internal Resource
            </Text>
            <View className="flex-row items-center gap-2">
              <Text className="font-label-sm" style={{ color: COLORS.outline, maxWidth: 180 }} numberOfLines={1}>
                {item.content}
              </Text>
              <Icon name="open_in_new" size={16} color={COLORS.outline} />
            </View>
          </View>
          <Icon name="chevron_right" size={24} color={COLORS.outline} />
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
      {/* Top AppBar */}
      <View className="flex-row items-center justify-between border-b border-hairline bg-surface px-container-padding py-base">
        <View>
          <Text className="font-headline-md text-headline-md-mobile text-tertiary">Daily Wisdom</Text>
          <Text className="font-label-sm text-label-sm text-outline opacity-80">{todayLabel}</Text>
        </View>
        <Pressable className="h-11 w-11 items-center justify-center rounded-full active:opacity-70">
          <Icon name="settings" size={24} color={COLORS.primary} />
        </Pressable>
      </View>

      <FlatList
        data={feedData}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 24, paddingBottom: 128, gap: 40 }}
        ListHeaderComponent={
          <View className="flex-row gap-3 mb-4" style={{ flexWrap: "wrap" }}>
            {FILTERS.map((filter) => {
              const active = activeFilter === filter;
              if (active) {
                return (
                  <Pressable key={filter} onPress={() => setActiveFilter(filter)} className="active:opacity-90">
                    <LinearGradient
                      colors={SAFFRON_GRADIENT}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{ borderRadius: 999, paddingHorizontal: 24, paddingVertical: 8 }}
                    >
                      <Text className="font-label-md" style={{ color: COLORS.white }}>
                        {filter}
                      </Text>
                    </LinearGradient>
                  </Pressable>
                );
              }
              return (
                <Pressable
                  key={filter}
                  onPress={() => setActiveFilter(filter)}
                  className="rounded-full border border-hairline bg-surface-container-lowest active:opacity-80"
                  style={{ paddingHorizontal: 24, paddingVertical: 8 }}
                >
                  <Text className="font-label-md text-on-surface-variant">{filter}</Text>
                </Pressable>
              );
            })}
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <View className="items-center justify-center pt-20 gap-3">
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text className="font-label-md text-outline">Loading inspiration...</Text>
            </View>
          ) : (
            <View className="items-center pt-10">
              <Text className="font-body-lg text-outline">No content found</Text>
            </View>
          )
        }
        ListFooterComponent={
          isFetchingMore ? (
            <View className="py-12 items-center">
              <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
          ) : null
        }
      />

      <BottomNav role="student" />
    </Screen>
  );
}
