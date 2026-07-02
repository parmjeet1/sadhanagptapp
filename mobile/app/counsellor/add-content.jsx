import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  Image,
  ActivityIndicator,
  Modal,
  Linking,
} from "react-native";
import { useRouter } from "expo-router";
import { WebView } from "react-native-webview";
import { MotiView } from "moti";
import { LinearGradient } from "expo-linear-gradient";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import Icon from "../../src/components/Icon";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
import { IMAGE_URL } from "../../src/config";
import { getRequest, postRequestWithFile } from "../../src/services/api";
import { processResponse } from "../../src/utils/apiUtils";
import { useUser } from "../../src/hooks/useUser";

// Image upload requires expo-image-picker (native FileReader/canvas has no RN equivalent).
// It is NOT installed in this build, so the Image path is disabled gracefully while
// quote / youtube / url publishing stays fully functional.
const IMAGE_UPLOAD_SUPPORTED = false;

const extractYouTubeId = (url) => {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
};

const contentTypes = [
  { id: "quote", title: "Quote", icon: "format_quote" },
  { id: "Image", title: "Image", icon: "image" },
  { id: "YouTube", title: "YouTube", icon: "smart_display" },
  { id: "URL", title: "URL", icon: "link" },
];

const TYPE_FILTER_OPTIONS = [
  { value: "All", label: "All Types" },
  { value: "quote", label: "Quotes / Text" },
  { value: "image", label: "Images" },
  { value: "youtube", label: "Videos" },
  { value: "url", label: "Links" },
];

const fmtDate = (d) =>
  new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });

const CounsellorAddContent = () => {
  const router = useRouter();
  const { userDetails } = useUser();

  const [activeTab, setActiveTab] = useState("Add"); // 'Add' or 'View'
  const [contentType, setContentType] = useState("quote");
  const [quoteContent, setQuoteContent] = useState("");
  const [youtubeLink, setYoutubeLink] = useState("");
  const [urlLink, setUrlLink] = useState("");

  // Real Data State
  const [centers, setCenters] = useState([]);
  const [selectedAudience, setSelectedAudience] = useState([]); // Array of { center_id, labels: [] }
  const [currentGroupLabels, setCurrentGroupLabels] = useState({}); // { center_id: [label_objects] }
  const [isLoadingGroups, setIsLoadingGroups] = useState(false);

  // View Content State
  const [publishedContent, setPublishedContent] = useState([]);
  const [isFetchingContent, setIsFetchingContent] = useState(false);
  const [contentPage, setContentPage] = useState(1);
  const [hasMoreContent, setHasMoreContent] = useState(true);
  const [isFetchingMoreContents, setIsFetchingMoreContents] = useState(false);
  const [viewFilterGroup, setViewFilterGroup] = useState("All");
  const [viewFilterLabel, setViewFilterLabel] = useState("All");
  const [viewFilterType, setViewFilterType] = useState("All");
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);

  // Modal picker state (RN has no native <select>)
  const [picker, setPicker] = useState(null); // 'group' | 'label' | 'type' | null

  // Fetch groups on mount
  useEffect(() => {
    setIsLoadingGroups(true);
    getRequest("/group-list", { user_id: userDetails?.user_id }, (response) => {
      const res = response.data;
      if (res && res.code === 200) {
        const centersData = Array.isArray(res.data) ? res.data : res.data?.data || [];
        setCenters(centersData);
      }
      setIsLoadingGroups(false);
    });
  }, [userDetails?.user_id]);

  const fetchPublishedContent = (pageNum = 1, append = false) => {
    if (append) setIsFetchingMoreContents(true);
    else setIsFetchingContent(true);

    const payload = {
      user_id: userDetails.user_id,
      center_id: viewFilterGroup === "All" ? "" : viewFilterGroup,
      label_id: viewFilterLabel === "All" ? "" : viewFilterLabel,
      content_type: viewFilterType === "All" ? "" : viewFilterType,
      page_no: pageNum,
    };

    getRequest("/counsellor-content-list", payload, (response) => {
      const res = response.data;
      if (res && res.code === 200) {
        const newData = Array.isArray(res.data) ? res.data : res.data?.data || [];

        if (append) {
          setPublishedContent((prev) => [...prev, ...newData]);
        } else {
          setPublishedContent(newData);
        }

        if (newData.length < 5) setHasMoreContent(false);
        else setHasMoreContent(true);
      }
      setIsFetchingContent(false);
      setIsFetchingMoreContents(false);
    });
  };

  useEffect(() => {
    if (activeTab === "View") {
      setContentPage(1);
      fetchPublishedContent(1, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, viewFilterGroup, viewFilterLabel, viewFilterType]);

  const loadMoreLibrary = () => {
    if (isFetchingMoreContents || !hasMoreContent) return;
    const nextPage = contentPage + 1;
    setContentPage(nextPage);
    fetchPublishedContent(nextPage, true);
  };

  const fetchLabelsForGroup = (centerId) => {
    if (currentGroupLabels[centerId]) return;
    getRequest(
      "/lable-list",
      { user_id: userDetails?.user_id, center_id: centerId },
      (response) => {
        const res = response.data;
        if (res && res.code === 200) {
          const labelsData = Array.isArray(res.data) ? res.data : res.data?.data || [];
          setCurrentGroupLabels((prev) => ({
            ...prev,
            [centerId]: labelsData.map((l) => ({ id: l.label_id, name: l.label_name })),
          }));
        }
      }
    );
  };

  const toggleGroup = (centerId) => {
    setSelectedAudience((prev) => {
      const exists = prev.find((a) => a.center_id === centerId);
      if (exists) {
        return prev.filter((a) => a.center_id !== centerId);
      } else {
        fetchLabelsForGroup(centerId);
        return [...prev, { center_id: centerId, labels: [] }];
      }
    });
  };

  const toggleLabel = (centerId, labelId) => {
    setSelectedAudience((prev) =>
      prev.map((a) => {
        if (a.center_id === centerId) {
          const labels = a.labels.includes(labelId)
            ? a.labels.filter((id) => id !== labelId)
            : [...a.labels, labelId];
          return { ...a, labels };
        }
        return a;
      })
    );
  };

  const handlePublish = async () => {
    setIsPublishing(true);
    // Prepare flattened audience lists
    const group_ids = selectedAudience.map((a) => a.center_id);
    const label_ids = selectedAudience.flatMap((a) => a.labels);

    // Prepare final content based on type
    let contentData = "";
    if (contentType === "quote") contentData = quoteContent;
    if (contentType === "YouTube") contentData = youtubeLink;
    if (contentType === "URL") contentData = urlLink;

    try {
      const formData = new FormData();
      const uid = userDetails?.user_id;

      formData.append("counsellor_id", uid);
      formData.append("user_id", uid);

      // Send 'quote' exactly as required by the backend
      const backendType = contentType.toLowerCase();
      formData.append("content_type", backendType);

      formData.append("group_ids", JSON.stringify(group_ids));
      formData.append("label_ids", JSON.stringify(label_ids));

      // Image upload path is disabled in this build (no expo-image-picker).
      formData.append("content", contentData);

      postRequestWithFile(`/add-new-content?user_id=${uid}`, formData, (response) => {
        const { message, type } = processResponse(response?.data || response);

        // Prevent crash: Extract string if message is an object
        let finalMessage = message;
        if (typeof message === "object" && message !== null) {
          finalMessage = Object.values(message)[0];
        }

        if (type === "success") {
          setSuccessMessage(finalMessage);
          // Reset form state and switch to Library tab
          setQuoteContent("");
          setYoutubeLink("");
          setUrlLink("");
          setSelectedAudience([]);
          setActiveTab("View");
          setTimeout(() => setSuccessMessage(""), 3000);
        } else {
          setErrorMessage(finalMessage || "Failed to publish");
          setTimeout(() => setErrorMessage(""), 3000);
        }
        setIsPublishing(false);
      });
    } catch (err) {
      console.error("Publishing Error:", err);
      setErrorMessage("Error processing image");
      setIsPublishing(false);
    }
  };

  const publishDisabled = selectedAudience.length === 0 || isPublishing;

  const groupName = (id) => centers.find((c) => c.center_id === id)?.name;
  const labelName = (gid, lid) =>
    (currentGroupLabels[gid] || []).find((l) => l.id === lid)?.name;

  // ---- Render helpers ----

  const renderTabToggle = () => (
    <View className="mb-8">
      <Text className="font-display text-3xl text-tertiary mb-6">Content Hub</Text>
      <View className="flex-row gap-2">
        <Pressable
          onPress={() => setActiveTab("Add")}
          className={`flex-1 py-2.5 items-center rounded-full ${
            activeTab === "Add"
              ? "bg-primary-container"
              : "bg-surface-container-lowest border border-hairline"
          }`}
        >
          <Text
            className="font-label-md text-label-md"
            style={{ color: activeTab === "Add" ? "#fff" : COLORS.outline }}
          >
            Create
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab("View")}
          className={`flex-1 py-2.5 items-center rounded-full ${
            activeTab === "View"
              ? "bg-primary-container"
              : "bg-surface-container-lowest border border-hairline"
          }`}
        >
          <Text
            className="font-label-md text-label-md"
            style={{ color: activeTab === "View" ? "#fff" : COLORS.outline }}
          >
            Library
          </Text>
        </Pressable>
      </View>
    </View>
  );

  const renderContentTypeSelector = () => (
    <View className="mb-8">
      <Text className="font-label-md text-label-md text-secondary uppercase tracking-widest mb-3">
        Content Type
      </Text>
      <View className="flex-row gap-3">
        {contentTypes.map((type) => {
          const isActive = contentType === type.id;
          return (
            <Pressable
              key={type.id}
              onPress={() => setContentType(type.id)}
              className={`flex-1 items-center justify-center p-3 rounded-xl active:opacity-90 ${
                isActive
                  ? "bg-primary-container"
                  : "bg-surface-container-lowest border border-hairline"
              }`}
            >
              <Icon
                name={type.icon}
                size={22}
                color={isActive ? "#fff" : COLORS.primary}
              />
              <Text
                className="text-[10px] font-label-sm uppercase tracking-wider mt-1"
                style={{ color: isActive ? "#fff" : COLORS.onSurfaceVariant }}
              >
                {type.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const dynamicHeading =
    contentType === "quote"
      ? "Quote Content"
      : contentType === "Image"
      ? "Upload Image"
      : contentType === "YouTube"
      ? "YouTube Link"
      : "Website URL";

  const renderDynamicInput = () => (
    <View className="mb-8">
      <Text className="font-label-md text-label-md text-secondary uppercase tracking-widest mb-4">
        {dynamicHeading}
      </Text>

      {contentType === "quote" && (
        <View className="rounded-2xl bg-surface-container-lowest border border-hairline overflow-hidden">
          <View className="relative">
            <TextInput
              value={quoteContent}
              onChangeText={(t) => {
                if (t.length <= 500) setQuoteContent(t);
              }}
              placeholder="Share your realizations or a verse..."
              placeholderTextColor={COLORS.outlineVariant}
              multiline
              textAlignVertical="top"
              className="p-4 font-body-md text-body-md text-on-surface"
              style={{ minHeight: 180 }}
            />
            <Text className="absolute bottom-3 right-4 text-label-sm font-label-sm text-outline-variant">
              {quoteContent.length}/500
            </Text>
          </View>
        </View>
      )}

      {contentType === "Image" && (
        <View className="w-full border-2 border-dashed border-outline-variant rounded-2xl bg-surface-container-low items-center justify-center px-6 py-10">
          <Icon name="add_a_photo" size={30} color={COLORS.primaryContainer} />
          <Text className="text-body-md font-body-md text-on-surface mt-2 text-center">
            Image upload available on device build
          </Text>
          <Text className="text-label-sm font-label-sm text-outline mt-1 text-center">
            Use quote, YouTube, or URL content here
          </Text>
        </View>
      )}

      {contentType === "YouTube" && (
        <View className="relative flex-row items-center bg-surface-container-lowest border border-hairline rounded-xl">
          <View className="pl-4">
            <Icon name="smart_display" size={22} color={COLORS.tertiary} />
          </View>
          <TextInput
            value={youtubeLink}
            onChangeText={setYoutubeLink}
            placeholder="Paste YouTube link here..."
            placeholderTextColor={COLORS.outlineVariant}
            autoCapitalize="none"
            autoCorrect={false}
            className="flex-1 p-4 pl-3 font-body-md text-body-md text-on-surface"
          />
        </View>
      )}

      {contentType === "URL" && (
        <View className="relative flex-row items-center bg-surface-container-lowest border border-hairline rounded-xl">
          <View className="pl-4">
            <Icon name="link" size={22} color={COLORS.primary} />
          </View>
          <TextInput
            value={urlLink}
            onChangeText={setUrlLink}
            placeholder="Paste website URL here..."
            placeholderTextColor={COLORS.outlineVariant}
            autoCapitalize="none"
            autoCorrect={false}
            className="flex-1 p-4 pl-3 font-body-md text-body-md text-on-surface"
          />
        </View>
      )}
    </View>
  );

  const renderAudience = () => (
    <View className="mb-8">
      <Text className="font-label-md text-label-md text-secondary uppercase tracking-widest mb-4">
        Choose Audience
      </Text>

      {isLoadingGroups ? (
        <View className="p-4 bg-surface-container rounded-2xl flex-row items-center justify-center gap-2 border border-hairline">
          <ActivityIndicator size="small" color={COLORS.primary} />
          <Text className="text-label-md font-label-md text-on-surface-variant">
            Loading groups...
          </Text>
        </View>
      ) : (
        <View className="gap-4">
          {/* Group Selector */}
          <View className="flex-row flex-wrap gap-2">
            {centers.map((center) => {
              const isSelected = selectedAudience.some(
                (a) => a.center_id === center.center_id
              );
              return (
                <Pressable
                  key={center.center_id}
                  onPress={() => toggleGroup(center.center_id)}
                  className={`px-4 py-2 rounded-full flex-row items-center gap-2 ${
                    isSelected
                      ? "bg-primary-container border border-primary-container"
                      : "bg-surface-container-lowest border border-outline-variant"
                  }`}
                >
                  <Text
                    className="text-label-sm font-label-sm"
                    style={{ color: isSelected ? "#fff" : COLORS.onSurfaceVariant }}
                  >
                    {center.name}
                  </Text>
                  {isSelected && (
                    <Icon name="check_circle" size={16} color="#fff" />
                  )}
                </Pressable>
              );
            })}
          </View>

          {/* Respective Labels Selector */}
          {selectedAudience.map((audienceItem) => {
            const center = centers.find(
              (c) => c.center_id === audienceItem.center_id
            );
            const labels = currentGroupLabels[audienceItem.center_id] || [];

            return (
              <View
                key={audienceItem.center_id}
                className="bg-surface-container-low rounded-2xl p-5 border border-hairline"
              >
                <View className="flex-row items-center justify-between mb-1">
                  <View className="flex-row items-center gap-2 flex-1">
                    <View className="w-7 h-7 rounded-full bg-primary-fixed items-center justify-center">
                      <Icon name="groups" size={16} color={COLORS.primary} />
                    </View>
                    <Text className="font-label-md text-label-md text-on-surface">
                      {center?.name}
                    </Text>
                  </View>
                  {audienceItem.labels.length === 0 && (
                    <View className="bg-secondary-container/40 border border-secondary-fixed-dim/50 px-2 py-0.5 rounded-md">
                      <Text className="text-[10px] font-label-sm text-secondary uppercase tracking-wider">
                        Broadcast to All
                      </Text>
                    </View>
                  )}
                </View>
                <Text className="text-label-sm font-label-sm text-on-surface-variant mb-4 pl-9">
                  Target specific students, or leave unselected to broadcast to
                  everyone in {center?.name}.
                </Text>
                {labels.length > 0 ? (
                  <View className="flex-row flex-wrap gap-2">
                    {labels.map((lbl) => {
                      const isLabelSelected = audienceItem.labels.includes(lbl.id);
                      return (
                        <Pressable
                          key={lbl.id}
                          onPress={() =>
                            toggleLabel(audienceItem.center_id, lbl.id)
                          }
                          className={`px-3 py-1.5 rounded-xl border ${
                            isLabelSelected
                              ? "bg-primary-container border-primary-container"
                              : "bg-surface-container-lowest border-hairline"
                          }`}
                        >
                          <Text
                            className="text-label-sm font-label-sm"
                            style={{
                              color: isLabelSelected
                                ? "#fff"
                                : COLORS.onSurfaceVariant,
                            }}
                          >
                            {lbl.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <Text className="text-label-sm font-label-sm text-outline italic">
                    Getting labels...
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );

  const renderActionButtons = () => (
    <View className="gap-3 pt-2">
      <Pressable
        onPress={handlePublish}
        disabled={publishDisabled}
        className="active:opacity-90"
        style={{ opacity: publishDisabled ? 0.5 : 1 }}
      >
        <LinearGradient
          colors={SAFFRON_GRADIENT}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            height: 56,
            borderRadius: 999,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
          }}
        >
          {isPublishing ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Icon name="send" size={20} color="#fff" />
          )}
          <Text className="font-label-md text-label-md ml-2" style={{ color: "#fff" }}>
            {isPublishing ? "Publishing..." : "Publish to Hub"}
          </Text>
        </LinearGradient>
      </Pressable>
      <Pressable
        onPress={() => router.back()}
        className="w-full py-3 items-center active:opacity-70"
      >
        <Text className="text-outline font-label-md text-label-md">Cancel</Text>
      </Pressable>
    </View>
  );

  // ---- Library filters (Pressable -> Modal list) ----

  const openPicker = (which) => setPicker(which);

  const currentGroupLabel =
    viewFilterGroup === "All" ? "All Groups" : groupName(viewFilterGroup) || "Group";
  const currentLabelLabel =
    viewFilterLabel === "All"
      ? "All Labels"
      : labelName(viewFilterGroup, viewFilterLabel) || "Label";
  const currentTypeLabel =
    TYPE_FILTER_OPTIONS.find((o) => o.value === viewFilterType)?.label || "All Types";

  const SelectRow = ({ label, value, onPress }) => (
    <Pressable
      onPress={onPress}
      className="w-full flex-row items-center justify-between bg-surface-container-lowest border border-hairline p-4 rounded-xl active:opacity-90"
    >
      <Text className="text-body-md font-body-md text-on-surface" numberOfLines={1}>
        {value}
      </Text>
      <Icon name="expand_more" size={20} color={COLORS.outline} />
    </Pressable>
  );

  const renderFilters = () => (
    <View className="p-5 rounded-2xl bg-secondary-container/20 border border-secondary-fixed-dim/50 mb-6">
      <View className="flex-row items-center gap-3 mb-5">
        <Icon name="tune" size={22} color={COLORS.secondary} />
        <View>
          <Text className="font-display text-xl text-tertiary">Filter Library</Text>
          <Text className="text-label-sm font-label-sm text-secondary uppercase tracking-wider mt-1">
            By target audience
          </Text>
        </View>
      </View>

      <View className="gap-4">
        {/* Group Filter */}
        <View>
          <Text className="text-label-sm font-label-sm text-secondary uppercase tracking-widest mb-2 px-1">
            Center / Group
          </Text>
          <SelectRow value={currentGroupLabel} onPress={() => openPicker("group")} />
        </View>

        {/* Label Filter */}
        {viewFilterGroup !== "All" && (
          <MotiView
            from={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ type: "timing", duration: 250 }}
          >
            <Text className="text-label-sm font-label-sm text-secondary uppercase tracking-widest mb-2 px-1">
              Specific Label
            </Text>
            <SelectRow value={currentLabelLabel} onPress={() => openPicker("label")} />
          </MotiView>
        )}

        {/* Content Type Filter */}
        <View>
          <Text className="text-label-sm font-label-sm text-secondary uppercase tracking-widest mb-2 px-1">
            Content Type
          </Text>
          <SelectRow value={currentTypeLabel} onPress={() => openPicker("type")} />
        </View>
      </View>
    </View>
  );

  const renderPickerModal = () => {
    if (!picker) return null;

    let options = [];
    let onSelect = () => {};

    if (picker === "group") {
      options = [
        { value: "All", label: "All Groups" },
        ...centers.map((c) => ({ value: c.center_id, label: c.name })),
      ];
      onSelect = (val) => {
        setViewFilterGroup(val);
        setViewFilterLabel("All");
        if (val !== "All") fetchLabelsForGroup(val);
      };
    } else if (picker === "label") {
      options = [
        { value: "All", label: "All Labels" },
        ...(currentGroupLabels[viewFilterGroup] || []).map((l) => ({
          value: l.id,
          label: l.name,
        })),
      ];
      onSelect = (val) => setViewFilterLabel(val);
    } else if (picker === "type") {
      options = TYPE_FILTER_OPTIONS;
      onSelect = (val) => setViewFilterType(val);
    }

    return (
      <Modal transparent visible animationType="fade" onRequestClose={() => setPicker(null)}>
        <Pressable
          onPress={() => setPicker(null)}
          style={{ flex: 1, backgroundColor: "rgba(37,25,17,0.4)", justifyContent: "flex-end" }}
        >
          <Pressable
            className="bg-surface-container-lowest rounded-t-3xl p-4 pb-8"
            onPress={(e) => e.stopPropagation()}
          >
            <View className="h-1.5 w-12 self-center rounded-full bg-outline-variant mb-4" />
            <ScrollView style={{ maxHeight: 360 }}>
              {options.map((opt) => (
                <Pressable
                  key={String(opt.value)}
                  onPress={() => {
                    onSelect(opt.value);
                    setPicker(null);
                  }}
                  className="py-3.5 px-2 border-b border-hairline active:opacity-70"
                >
                  <Text className="text-body-md font-body-md text-on-surface">{opt.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    );
  };

  // ---- Library feed cards ----

  const renderCard = (item, idx) => {
    const ytId = extractYouTubeId(item.content);
    const isQuote =
      (item.content_type === "quote" ||
        item.content_type === "text" ||
        item.content_type === "") &&
      !ytId;
    const isImage =
      item.content_type === "image" || item.content_type === "image_quote";
    const isYouTube =
      item.content_type === "youtube" || item.content_type === "video" || ytId;
    const isUrl = item.content_type === "url";

    return (
      <MotiView
        key={item.id || idx}
        from={{ opacity: 0, translateY: 20 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition={{ type: "timing", duration: 300, delay: idx * 50 }}
        className="w-full mb-4"
      >
        {/* Quote / Text */}
        {isQuote && (
          <View
            className="p-6 rounded-2xl bg-tertiary border border-hairline"
            style={cardShadow}
          >
            <View className="flex-row justify-between items-start mb-4">
              <Icon name="format_quote" size={30} color="rgba(255,255,255,0.3)" />
              <Text className="text-[10px] font-label-sm text-white/70 uppercase tracking-widest">
                {fmtDate(item.created_at)}
              </Text>
            </View>
            <Text className="font-display text-xl text-white italic mb-4 leading-relaxed">
              {item.content}
            </Text>
            <View className="flex-row items-center justify-between border-t border-white/20 pt-4">
              <View className="bg-white/15 px-2 py-1 rounded-lg">
                <Text className="text-[10px] font-label-sm text-white uppercase tracking-widest">
                  Published Quote
                </Text>
              </View>
              <Text className="text-label-sm font-label-sm text-white">View Details</Text>
            </View>
          </View>
        )}

        {/* Image */}
        {isImage && (
          <View
            className="rounded-2xl bg-surface-container-lowest border border-hairline overflow-hidden"
            style={cardShadow}
          >
            <View className="relative" style={{ aspectRatio: 4 / 5 }}>
              <Image
                source={{
                  uri: item.content.startsWith("http")
                    ? item.content
                    : `${IMAGE_URL}${
                        item.content.includes("/")
                          ? item.content
                          : "/uploads/content/" + item.content
                      }`,
                }}
                style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
                resizeMode="cover"
              />
              <View className="absolute top-4 right-4 bg-surface/90 px-3 py-1 rounded-full border border-hairline">
                <Text className="text-[10px] font-label-md text-primary uppercase tracking-wider">
                  {fmtDate(item.created_at)}
                </Text>
              </View>
            </View>
            <View className="p-5 flex-row items-center justify-between">
              <View className="bg-primary-fixed px-2 py-1 rounded-lg">
                <Text className="text-[10px] font-label-sm text-primary uppercase tracking-widest">
                  Published Image
                </Text>
              </View>
              <Text className="text-label-sm font-label-sm text-primary">View Details</Text>
            </View>
          </View>
        )}

        {/* YouTube */}
        {isYouTube && (
          <View
            className="rounded-2xl bg-surface-container-lowest border border-hairline overflow-hidden"
            style={cardShadow}
          >
            <View style={{ aspectRatio: 16 / 9, backgroundColor: "#000" }}>
              {ytId ? (
                <WebView
                  style={{ flex: 1, backgroundColor: "#000" }}
                  javaScriptEnabled
                  domStorageEnabled
                  allowsFullscreenVideo
                  source={{ uri: `https://www.youtube.com/embed/${ytId}` }}
                />
              ) : (
                <View className="flex-1 items-center justify-center bg-gray-900">
                  <Text className="text-white text-label-sm font-label-sm px-4 text-center">
                    {item.content}
                  </Text>
                </View>
              )}
            </View>
            <View className="p-5">
              <View className="flex-row items-center justify-between mb-4">
                <View className="bg-tertiary-fixed/40 px-2 py-1 rounded-lg flex-row items-center gap-2">
                  <View className="w-1.5 h-1.5 rounded-full bg-tertiary" />
                  <Text className="text-[10px] font-label-sm text-tertiary uppercase tracking-widest">
                    YouTube Post
                  </Text>
                </View>
                <Text className="text-[10px] font-label-sm text-outline uppercase tracking-widest">
                  {fmtDate(item.created_at)}
                </Text>
              </View>
              <View className="flex-row items-center justify-between border-t border-outline-variant/20 pt-4">
                <Text
                  className="text-label-sm font-label-sm text-on-surface-variant flex-1"
                  numberOfLines={1}
                >
                  {item.content}
                </Text>
                <Text className="text-label-sm font-label-sm text-primary ml-4">
                  View Details
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* URL / Link */}
        {isUrl && (
          <Pressable
            onPress={() => Linking.openURL(item.content)}
            className="p-6 rounded-2xl bg-surface-container-lowest border border-hairline flex-row items-center gap-5 active:opacity-90"
            style={cardShadow}
          >
            <View className="w-14 h-14 rounded-xl bg-primary-fixed items-center justify-center">
              <Icon name="link" size={28} color={COLORS.primary} />
            </View>
            <View className="flex-1">
              <View className="flex-row items-center justify-between mb-1">
                <Text className="font-label-md text-label-md text-on-surface">
                  Published Link
                </Text>
                <Text className="text-[9px] font-label-sm text-outline uppercase tracking-widest">
                  {fmtDate(item.created_at)}
                </Text>
              </View>
              <Text
                className="text-label-sm font-label-sm text-on-surface-variant"
                numberOfLines={1}
              >
                {item.content}
              </Text>
            </View>
          </Pressable>
        )}
      </MotiView>
    );
  };

  const renderLibrary = () => (
    <View>
      {renderFilters()}

      {/* Published Feed */}
      <View style={{ minHeight: 320 }}>
        {isFetchingContent ? (
          <View className="items-center justify-center pt-20 gap-3">
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text className="text-on-surface-variant font-label-md text-label-md">
              Refreshing library...
            </Text>
          </View>
        ) : publishedContent.length > 0 ? (
          publishedContent.map((item, idx) => renderCard(item, idx))
        ) : (
          <View className="items-center justify-center py-20 bg-surface-container-low rounded-2xl border border-dashed border-outline-variant">
            <Text className="text-outline font-label-md text-label-md">
              No content found for this audience
            </Text>
          </View>
        )}

        {/* Load More */}
        {hasMoreContent && publishedContent.length >= 5 && (
          <View className="items-center pt-2 pb-10">
            <Pressable
              onPress={loadMoreLibrary}
              disabled={isFetchingMoreContents}
              className="px-8 py-3 bg-surface-container-lowest border border-hairline rounded-full flex-row items-center gap-2 active:opacity-90"
              style={{ opacity: isFetchingMoreContents ? 0.5 : 1 }}
            >
              {isFetchingMoreContents ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <Icon name="expand_more" size={18} color={COLORS.primary} />
              )}
              <Text className="text-label-md font-label-md text-primary">
                {isFetchingMoreContents ? "Loading..." : "Load More Content"}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );

  return (
    <Screen>
      {/* Header */}
      <View className="flex-row justify-between items-center px-4 py-3 border-b border-hairline bg-surface">
        <View className="flex-row items-center gap-2">
          <Pressable onPress={() => router.back()} className="active:opacity-70">
            <Icon name="arrow_back" size={24} color={COLORS.primary} />
          </Pressable>
          <Text className="font-headline-md text-lg text-tertiary">SadhanaGPT</Text>
        </View>
        <Icon name="notifications" size={24} color={COLORS.primary} />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 112 }}
        keyboardShouldPersistTaps="handled"
      >
        {renderTabToggle()}

        {activeTab === "Add" ? (
          <View>
            {renderContentTypeSelector()}
            {renderDynamicInput()}
            {renderAudience()}
            {renderActionButtons()}
          </View>
        ) : (
          renderLibrary()
        )}
      </ScrollView>

      {/* Feedback banner */}
      {(successMessage || errorMessage) && (
        <MotiView
          from={{ opacity: 0, translateY: 50 }}
          animate={{ opacity: 1, translateY: 0 }}
          className="absolute left-0 right-0 items-center"
          style={{ bottom: 96 }}
          pointerEvents="none"
        >
          <View
            className={`px-6 py-3 rounded-2xl border ${
              successMessage
                ? "bg-secondary-container/40 border-secondary-fixed-dim"
                : "bg-error-container border-error/30"
            }`}
          >
            <Text
              className="text-body-md font-label-md"
              style={{ color: successMessage ? COLORS.secondary : COLORS.onErrorContainer }}
            >
              {successMessage || errorMessage}
            </Text>
          </View>
        </MotiView>
      )}

      {renderPickerModal()}

      <BottomNav role="counsellor" />
    </Screen>
  );
};

const cardShadow = {
  shadowColor: "#2a1e16",
  shadowOpacity: 0.05,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

export default CounsellorAddContent;
