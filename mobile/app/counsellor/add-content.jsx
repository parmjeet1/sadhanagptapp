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
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import Icon from "../../src/components/Icon";
import { COLORS } from "../../src/theme";
import { IMAGE_URL } from "../../src/config";
import { getRequest, postRequestWithFile } from "../../src/services/api";
import { processResponse } from "../../src/utils/apiUtils";
import { useUser } from "../../src/hooks/useUser";
import { LiveCounsellorArea } from "../../src/reading-lecture/components/LiveAreas";
import { TabBar } from "../../src/reading-lecture/components/Areas";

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
  { id: "quote", title: "Text Quote", icon: "format_quote" },
  { id: "Image", title: "Image", icon: "image" },
  { id: "YouTube", title: "YouTube", icon: "smart_display" },
  { id: "URL", title: "URL Link", icon: "link" },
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

// Blue-web card shadow: shadow-[0_15px_40px_rgba(0,0,0,0.03)]
const cardShadow = {
  shadowColor: "#000",
  shadowOpacity: 0.04,
  shadowRadius: 24,
  shadowOffset: { width: 0, height: 12 },
  elevation: 3,
};

const CounsellorAddContent = () => {
  const router = useRouter();
  const { userDetails } = useUser();

  const [activeTab, setActiveTab] = useState("Add"); // 'Add' (Post) or 'View' (Library); only used when one of those tabs is open
  const [section, setSection] = useState("hearing"); // 'hearing' | 'reading' | 'mentees' | 'library' | 'post'
  const isArea = ["reading", "hearing", "mentees"].includes(section);
  const pickSection = (k) => {
    setSection(k);
    if (k === "library") setActiveTab("View");
    if (k === "post") setActiveTab("Add");
  };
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
    if (activeTab === "View" && !isArea) {
      setContentPage(1);
      fetchPublishedContent(1, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, isArea, viewFilterGroup, viewFilterLabel, viewFilterType]);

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
          setSection("library");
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

  // ---- Header (title + Hear & Read tab bar + status row) ----

  const renderHeader = () => (
    <View className="bg-white border-b border-gray-100 px-6 py-6">
      <Text className="text-[24px] font-sans-extrabold text-[#0f172a] tracking-tight mb-4">
        Hear & Read
      </Text>
      <View className="mb-4">
        <TabBar
          tabs={[
            ["hearing", "Hearing"],
            ["reading", "Reading"],
            ["mentees", "Mentees Report"],
            ["library", "Library"],
            ["post", "Post"],
          ]}
          value={section}
          onChange={pickSection}
        />
      </View>

      {!isArea && (
        <View className="flex-row items-center gap-2">
          <View
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: activeTab === "Add" ? "#f97316" : "#3b82f6" }}
          />
          <Text className="text-[12px] font-sans-bold text-gray-400 uppercase tracking-widest">
            {activeTab === "Add" ? "Publishing Mode" : "Content Management"}
          </Text>
        </View>
      )}
    </View>
  );

  // ---- Content Type selector (round pills) ----

  const renderContentTypeSelector = () => (
    <View className="mb-8">
      <Text className="text-[12px] font-sans-bold text-[#64748b] tracking-wider mb-3 uppercase">
        Content Type
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12, paddingVertical: 6, paddingHorizontal: 4 }}
      >
        {contentTypes.map((type) => {
          const isActive = contentType === type.id;
          return (
            <Pressable
              key={type.id}
              onPress={() => setContentType(type.id)}
              className="items-center justify-center rounded-full active:opacity-90"
              style={{
                width: 100,
                height: 100,
                borderWidth: 2,
                backgroundColor: isActive ? "#1a73e8" : "#ffffff",
                borderColor: isActive ? "#1a73e8" : "#f3f4f6",
                ...(isActive ? activeCircleShadow : cardSoftShadow),
              }}
            >
              <View className="mb-2">
                <Icon name={type.icon} size={26} color={isActive ? "#fff" : "#64748b"} />
              </View>
              <Text
                className="text-[12px] font-sans-semibold"
                style={{ color: isActive ? "#fff" : "#64748b" }}
              >
                {type.title}
              </Text>
              {isActive && (
                <View
                  className="rounded-full"
                  style={{
                    position: "absolute",
                    bottom: 12,
                    width: 6,
                    height: 6,
                    backgroundColor: "#fff",
                  }}
                />
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  // ---- Dynamic input per content type ----

  const dynamicHeading =
    contentType === "quote"
      ? "Quote Content"
      : contentType === "Image"
      ? "Upload Image"
      : contentType === "YouTube"
      ? "YouTube Link"
      : "Website URL";

  const ToolbarButton = ({ children, italic, underline }) => (
    <View className="w-8 h-8 rounded items-center justify-center">
      <Text
        className="text-[15px] font-sans-bold text-gray-500"
        style={{
          fontStyle: italic ? "italic" : "normal",
          textDecorationLine: underline ? "underline" : "none",
        }}
      >
        {children}
      </Text>
    </View>
  );

  const renderDynamicInput = () => (
    <View className="mb-8">
      <Text className="text-[12px] font-sans-bold text-[#64748b] tracking-wider mb-3 uppercase">
        {dynamicHeading}
      </Text>

      {contentType === "quote" && (
        <View
          className="border border-gray-200 rounded-[28px] overflow-hidden bg-white"
          style={cardSoftShadow}
        >
          {/* Formatting toolbar mock */}
          <View className="flex-row items-center gap-2 p-3 border-b border-gray-100 bg-gray-50">
            <ToolbarButton>B</ToolbarButton>
            <ToolbarButton italic>I</ToolbarButton>
            <ToolbarButton underline>U</ToolbarButton>
            <View className="w-px h-5 bg-gray-300 mx-1" />
            <View className="w-8 h-8 rounded items-center justify-center">
              <Icon name="notes" size={16} color="#6b7280" />
            </View>
            <View className="w-8 h-8 rounded items-center justify-center">
              <Icon name="format_list_bulleted" size={16} color="#6b7280" />
            </View>
          </View>
          <View className="relative">
            <TextInput
              value={quoteContent}
              onChangeText={(t) => {
                if (t.length <= 500) setQuoteContent(t);
              }}
              placeholder="Type the inspirational quote here..."
              placeholderTextColor="#94a3b8"
              multiline
              textAlignVertical="top"
              className="p-5 text-[16px] text-[#0f172a] font-sans"
              style={{ minHeight: 140 }}
            />
            <Text className="absolute bottom-3 right-5 text-[12px] font-sans-medium text-[#c0cbd8]">
              {quoteContent.length}/500
            </Text>
          </View>
        </View>
      )}

      {contentType === "Image" && (
        <View
          className="w-full border-2 border-dashed border-[#cbd5e1] rounded-[28px] bg-[#f8fafc] items-center justify-center px-6 py-10"
          style={{ minHeight: 200 }}
        >
          <View
            className="w-14 h-14 rounded-full bg-white items-center justify-center mb-3"
            style={cardSoftShadow}
          >
            <Icon name="add_a_photo" size={26} color="#1a73e8" />
          </View>
          <Text className="text-[14px] font-sans-bold text-[#0f172a] text-center">
            Image upload available on device build
          </Text>
          <Text className="text-[12px] font-sans text-[#94a3b8] mt-1 text-center">
            Use quote, YouTube, or URL content here
          </Text>
        </View>
      )}

      {contentType === "YouTube" && (
        <View
          className="relative flex-row items-center bg-white border border-gray-200 rounded-[28px]"
          style={cardSoftShadow}
        >
          <View className="pl-5">
            <Icon name="smart_display" size={24} color="#ef4444" />
          </View>
          <TextInput
            value={youtubeLink}
            onChangeText={setYoutubeLink}
            placeholder="Paste YouTube link here..."
            placeholderTextColor="#94a3b8"
            autoCapitalize="none"
            autoCorrect={false}
            className="flex-1 p-5 pl-3 text-[16px] text-[#0f172a] font-sans"
          />
        </View>
      )}

      {contentType === "URL" && (
        <View
          className="relative flex-row items-center bg-white border border-gray-200 rounded-[28px]"
          style={cardSoftShadow}
        >
          <View className="pl-5">
            <Icon name="link" size={24} color="#1a73e8" />
          </View>
          <TextInput
            value={urlLink}
            onChangeText={setUrlLink}
            placeholder="Paste website URL here..."
            placeholderTextColor="#94a3b8"
            autoCapitalize="none"
            autoCorrect={false}
            className="flex-1 p-5 pl-3 text-[16px] text-[#0f172a] font-sans"
          />
        </View>
      )}
    </View>
  );

  // ---- Manage Audience ----

  const renderAudience = () => (
    <View className="mb-8">
      <Text className="text-[12px] font-sans-bold text-[#64748b] tracking-wider mb-3 uppercase">
        Manage Audience
      </Text>

      {isLoadingGroups ? (
        <View className="p-4 bg-gray-50 rounded-2xl flex-row items-center justify-center gap-2">
          <ActivityIndicator size="small" color="#1a73e8" />
          <Text className="text-[13px] text-gray-500 font-sans-bold">Loading groups...</Text>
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
                  className="px-4 py-2 rounded-full active:opacity-90"
                  style={{
                    borderWidth: 2,
                    backgroundColor: isSelected ? "#1a73e8" : "#ffffff",
                    borderColor: isSelected ? "#1a73e8" : "#f3f4f6",
                  }}
                >
                  <Text
                    className="text-[13px] font-sans-bold"
                    style={{ color: isSelected ? "#fff" : "#64748b" }}
                  >
                    {center.name}
                  </Text>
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
                className="bg-[#f8fafc] rounded-[24px] p-5 border border-gray-100"
              >
                <View className="flex-row items-center justify-between mb-1">
                  <View className="flex-row items-center gap-2 flex-1">
                    <View className="w-6 h-6 rounded-full bg-blue-100 items-center justify-center">
                      <Icon name="groups" size={14} color="#2563eb" />
                    </View>
                    <Text className="text-[14px] font-sans-extrabold text-[#0f172a]">
                      {center?.name}
                    </Text>
                  </View>
                  {audienceItem.labels.length === 0 && (
                    <View className="bg-green-50 border border-green-200 px-2 py-0.5 rounded-md">
                      <Text className="text-[10px] font-sans-bold text-green-600 uppercase tracking-wider">
                        Broadcast to All
                      </Text>
                    </View>
                  )}
                </View>
                <Text className="text-[11.5px] font-sans-medium text-gray-500 leading-snug mb-4 pl-8">
                  Target specific students, or leave unselected to broadcast to everyone in{" "}
                  {center?.name}.
                </Text>
                {labels.length > 0 ? (
                  <View className="flex-row flex-wrap gap-2">
                    {labels.map((lbl) => {
                      const isLabelSelected = audienceItem.labels.includes(lbl.id);
                      return (
                        <Pressable
                          key={lbl.id}
                          onPress={() => toggleLabel(audienceItem.center_id, lbl.id)}
                          className="px-3 py-1.5 rounded-xl active:opacity-90"
                          style={{
                            borderWidth: 2,
                            backgroundColor: isLabelSelected ? "#dbeafe" : "#ffffff",
                            borderColor: isLabelSelected ? "#bfdbfe" : "transparent",
                          }}
                        >
                          <Text
                            className="text-[12px] font-sans-bold"
                            style={{ color: isLabelSelected ? "#1d4ed8" : "#6b7280" }}
                          >
                            {lbl.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <Text className="text-[12px] font-sans-medium text-gray-400 italic">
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

  // ---- Action Buttons ----

  const renderActionButtons = () => (
    <View className="gap-4">
      <Pressable
        onPress={handlePublish}
        disabled={publishDisabled}
        className="w-full rounded-[24px] py-4 flex-row justify-center items-center gap-2 active:opacity-90"
        style={{ backgroundColor: "#1a73e8", opacity: publishDisabled ? 0.5 : 1, ...blueShadow }}
      >
        {isPublishing ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Icon name="send" size={20} color="#fff" />
        )}
        <Text className="text-[16px] font-sans-bold" style={{ color: "#fff" }}>
          {isPublishing ? "Publishing..." : "Publish Post"}
        </Text>
      </Pressable>
      <Pressable
        onPress={() => router.back()}
        className="w-full py-4 items-center active:opacity-70"
      >
        <Text className="text-[16px] font-sans-semibold text-[#64748b]">Cancel</Text>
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

  const SelectRow = ({ value, onPress }) => (
    <Pressable
      onPress={onPress}
      className="w-full flex-row items-center justify-between bg-white p-4 rounded-2xl active:opacity-90"
      style={cardSoftShadow}
    >
      <Text className="text-[14px] font-sans-bold text-[#0f172a]" numberOfLines={1}>
        {value}
      </Text>
      <Icon name="expand_more" size={20} color="#94a3b8" />
    </Pressable>
  );

  const renderFilters = () => (
    <View className="bg-blue-50 rounded-[32px] p-6 border border-blue-100 mb-6" style={cardSoftShadow}>
      <View className="flex-row items-center gap-3 mb-6">
        <View
          className="w-10 h-10 rounded-full items-center justify-center"
          style={{ backgroundColor: "#1a73e8", ...blueShadow }}
        >
          <Icon name="filter_list" size={20} color="#fff" />
        </View>
        <View>
          <Text className="text-[15px] font-sans-extrabold text-[#0f172a]">Filter Library</Text>
          <Text className="text-[12px] font-sans-bold text-blue-600/60 uppercase tracking-wider">
            By target audience
          </Text>
        </View>
      </View>

      <View className="gap-4">
        {/* Group Filter */}
        <View>
          <Text className="text-[11px] font-sans-extrabold text-gray-400 uppercase tracking-widest mb-2 px-1">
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
            <Text className="text-[11px] font-sans-extrabold text-gray-400 uppercase tracking-widest mb-2 px-1">
              Specific Label
            </Text>
            <SelectRow value={currentLabelLabel} onPress={() => openPicker("label")} />
          </MotiView>
        )}

        {/* Content Type Filter */}
        <View>
          <Text className="text-[11px] font-sans-extrabold text-gray-400 uppercase tracking-widest mb-2 px-1">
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
          style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.4)", justifyContent: "flex-end" }}
        >
          <Pressable
            className="bg-white rounded-t-3xl p-4 pb-8"
            onPress={(e) => e.stopPropagation()}
          >
            <View className="h-1.5 w-12 self-center rounded-full bg-gray-200 mb-4" />
            <ScrollView style={{ maxHeight: 360 }}>
              {options.map((opt) => (
                <Pressable
                  key={String(opt.value)}
                  onPress={() => {
                    onSelect(opt.value);
                    setPicker(null);
                  }}
                  className="py-3.5 px-2 border-b border-gray-100 active:opacity-70"
                >
                  <Text className="text-[15px] font-sans-medium text-[#0f172a]">{opt.label}</Text>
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
        className="w-full mb-6"
      >
        {/* Quote / Text */}
        {isQuote && (
          <View
            className="bg-white rounded-[40px] p-8 border border-gray-50"
            style={{ borderLeftWidth: 8, borderLeftColor: "#3b82f6", ...cardShadow }}
          >
            <View className="flex-row items-center justify-between mb-4">
              <View style={{ opacity: 0.2 }}>
                <Icon name="format_quote" size={32} color="#1a73e8" />
              </View>
              <Text className="text-[10px] font-sans-extrabold text-gray-300 uppercase tracking-widest">
                {fmtDate(item.created_at)}
              </Text>
            </View>
            <Text className="text-[18px] font-sans-bold text-[#1e293b] leading-relaxed italic mb-6">
              {item.content}
            </Text>
            <View className="flex-row items-center justify-between pt-4 border-t border-gray-50">
              <View className="bg-blue-50 px-2 py-1 rounded-lg">
                <Text className="text-[10px] font-sans-extrabold text-blue-600 uppercase tracking-widest">
                  Published Quote
                </Text>
              </View>
              <Text className="text-[11px] font-sans-extrabold text-[#1a73e8]">View Details</Text>
            </View>
          </View>
        )}

        {/* Image */}
        {isImage && (
          <View
            className="bg-white rounded-[40px] overflow-hidden border border-gray-50"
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
              <View
                className="absolute top-4 right-4 px-3 py-1.5 rounded-full border border-white/20"
                style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
              >
                <Text className="text-[10px] font-sans-extrabold text-white uppercase tracking-widest">
                  {fmtDate(item.created_at)}
                </Text>
              </View>
            </View>
            <View className="p-6 flex-row items-center justify-between">
              <View className="bg-blue-50 px-2 py-1 rounded-lg">
                <Text className="text-[10px] font-sans-extrabold text-blue-600 uppercase tracking-widest">
                  Published Image
                </Text>
              </View>
              <Text className="text-[11px] font-sans-extrabold text-[#1a73e8]">View Details</Text>
            </View>
          </View>
        )}

        {/* YouTube */}
        {isYouTube && (
          <View
            className="bg-white rounded-[40px] overflow-hidden border border-gray-50"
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
                  <Text className="text-white text-[12px] font-sans-bold px-4 text-center">
                    {item.content}
                  </Text>
                </View>
              )}
            </View>
            <View className="p-6">
              <View className="flex-row items-center justify-between mb-4">
                <View className="bg-red-50 px-2 py-1 rounded-lg flex-row items-center gap-2">
                  <View className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: "#ef4444" }} />
                  <Text className="text-[10px] font-sans-extrabold text-red-600 uppercase tracking-widest">
                    YouTube Post
                  </Text>
                </View>
                <Text className="text-[10px] font-sans-extrabold text-gray-300 uppercase tracking-widest">
                  {fmtDate(item.created_at)}
                </Text>
              </View>
              <View className="flex-row items-center justify-between pt-4 border-t border-gray-50">
                <Text
                  className="text-[11px] font-sans-medium text-gray-400 flex-1"
                  numberOfLines={1}
                >
                  {item.content}
                </Text>
                <Text className="text-[11px] font-sans-extrabold text-[#1a73e8] ml-4">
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
            className="bg-white rounded-[40px] p-8 border border-gray-50 flex-row items-center gap-6 active:opacity-90"
            style={cardShadow}
          >
            <View className="w-14 h-14 rounded-[20px] bg-blue-50 items-center justify-center">
              <Icon name="link" size={28} color="#2563eb" />
            </View>
            <View className="flex-1">
              <View className="flex-row items-center justify-between mb-1">
                <Text className="text-[15px] font-sans-extrabold text-[#1e293b]">
                  Published Link
                </Text>
                <Text className="text-[9px] font-sans-extrabold text-gray-300 uppercase tracking-widest">
                  {fmtDate(item.created_at)}
                </Text>
              </View>
              <Text
                className="text-[12px] font-sans-medium text-gray-400"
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
            <ActivityIndicator size="large" color="#1a73e8" />
            <Text className="text-gray-500 font-sans-bold">Refreshing library...</Text>
          </View>
        ) : publishedContent.length > 0 ? (
          publishedContent.map((item, idx) => renderCard(item, idx))
        ) : (
          <View className="items-center justify-center py-20 bg-gray-50 rounded-[40px] border border-dashed border-gray-200">
            <Text className="text-gray-400 font-sans-bold">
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
              className="px-8 py-3 bg-white rounded-full flex-row items-center gap-2 active:opacity-90"
              style={{ borderWidth: 2, borderColor: "#f3f4f6", opacity: isFetchingMoreContents ? 0.5 : 1, ...cardSoftShadow }}
            >
              {isFetchingMoreContents ? (
                <ActivityIndicator size="small" color="#1a73e8" />
              ) : (
                <Icon name="expand_more" size={18} color="#1a73e8" />
              )}
              <Text className="text-[13px] font-sans-extrabold text-[#1a73e8]">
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
      <View className="flex-1 bg-white">
        {renderHeader()}

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 24, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
        >
          {isArea ? (
            <LiveCounsellorArea key={section} section={section} />
          ) : activeTab === "Add" ? (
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
      </View>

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
            className="px-6 py-3 rounded-2xl border"
            style={{
              backgroundColor: successMessage ? "#f0fdf4" : "#fef2f2",
              borderColor: successMessage ? "#bbf7d0" : "#fecaca",
            }}
          >
            <Text
              className="text-[14px] font-sans-bold"
              style={{ color: successMessage ? "#15803d" : "#b91c1c" }}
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

// Shadows tuned to the blue web look
const pillShadow = {
  shadowColor: "#000",
  shadowOpacity: 0.08,
  shadowRadius: 3,
  shadowOffset: { width: 0, height: 1 },
  elevation: 2,
};

const cardSoftShadow = {
  shadowColor: "#0f172a",
  shadowOpacity: 0.05,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
};

const activeCircleShadow = {
  shadowColor: "#1a73e8",
  shadowOpacity: 0.4,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 4 },
  elevation: 6,
};

const blueShadow = {
  shadowColor: "#1a73e8",
  shadowOpacity: 0.2,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 6 },
  elevation: 5,
};

export default CounsellorAddContent;
