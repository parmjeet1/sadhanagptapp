import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  TextInput,
  Switch,
  ActivityIndicator,
  Alert,
  Modal,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import ContributeButton from "../../src/components/ContributeButton";
import SadhnaAssistantLauncher from "../../src/components/SadhnaAssistantLauncher";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
import { getRequest, postRequest, postRequestWithFile } from "../../src/services/api";
import * as ImagePicker from "expo-image-picker";
import { processResponse } from "../../src/utils/apiUtils";
import { useUser } from "../../src/hooks/useUser";
import { getItem, setItem } from "../../src/lib/storage";
import { registerForPush, unregisterPush, clearPushOnLogout } from "../../src/lib/push";
import { toDateOnly } from "../../src/utils/dateOnly";

const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&h=400&fit=crop";

export default function Profile() {
  const router = useRouter();
  const { userDetails, logout, update } = useUser();

  const [isLoading, setIsLoading] = useState(true);
  const [banner, setBanner] = useState(null); // { message, type }

  const showToast = (message, type = "success") => {
    setBanner({ message, type });
    setTimeout(() => setBanner(null), 4000);
  };

  const [userInfo, setUserInfo] = useState({
    name: "",
    mobile: "",
    email: "",
    dob: "",
    profile_image: "",
    reminder_enabled: false,
    reminder_days: 3,
  });

  const [isSavingPreferences, setIsSavingPreferences] = useState(false);
  const [mentors, setMentors] = useState([]);
  const [feedbackText, setFeedbackText] = useState("");
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  const [isEditInfoOpen, setIsEditInfoOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editMobile, setEditMobile] = useState("");
  const [editDob, setEditDob] = useState("");

  const [topRankerBadge, setTopRankerBadge] = useState(null); // { hasBadge, from, to }
  const [dependencyData, setDependencyData] = useState(null);
  const [isPushEnabled, setIsPushEnabled] = useState(false);
  const [isTogglingPush, setIsTogglingPush] = useState(false);

  const openEditInfo = () => {
    setEditName(userInfo.name);
    setEditMobile(userInfo.mobile);
    setEditDob(toDateOnly(userInfo.dob));
    setIsEditInfoOpen(true);
  };

  const handleSavePreferences = (enabled, days) => {
    setUserInfo((prev) => ({ ...prev, reminder_enabled: enabled, reminder_days: days }));
    setIsSavingPreferences(true);

    const payload = {
      user_id: userDetails.user_id,
      reminder_enabled: enabled,
      reminder_days: days,
    };

    postRequest("/update-reminder-preferences", payload, (response) => {
      setIsSavingPreferences(false);
      const { message, type } = processResponse(response.data);
      if (type === "success" || response.data?.status === 1) {
        showToast("Preferences saved!", "success");
      } else {
        showToast(message || "Failed to save preferences", "error");
      }
    });
  };

  // Push/reminder toggle (mobile port of web handleTogglePush): persists the preference through
  // /update-reminder-preferences and unsubscribes server-side on disable.
  const handleTogglePush = () => {
    if (isTogglingPush || !userDetails?.user_id) return;
    const uid = userDetails.user_id;
    const apply = async (enable) => {
      setIsTogglingPush(true);
      setIsPushEnabled(enable);
      if (enable) {
        const { registered } = await registerForPush(userDetails);
        showToast(registered ? "Push notifications enabled!" : "Reminders enabled (device push unavailable or permission denied)", "success");
      } else {
        await unregisterPush(userDetails);
        showToast("Push notifications disabled", "success");
      }
      setIsTogglingPush(false);
    };
    if (isPushEnabled) {
      Alert.alert(
        "Disable Notifications",
        "Disable push notifications? You will no longer receive weekly push notifications from SadhnaGPT.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Disable", style: "destructive", onPress: () => apply(false) },
        ]
      );
    } else {
      apply(true);
    }
  };

  useEffect(() => {
    if (!userDetails?.user_id) return;
    let cancelled = false;
    (async () => {
      const cached = await getItem(`push_enabled_${userDetails.user_id}`);
      if (!cancelled && cached) setIsPushEnabled(cached === "true");
      getRequest("/check-push-status", { user_id: userDetails.user_id }, (response) => {
        if (cancelled) return;
        const backendHasSub = response?.data?.isSubscribed;
        if (cached !== "false" && backendHasSub !== undefined) setIsPushEnabled(Boolean(backendHasSub));
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [userDetails?.user_id]);

  // Top ranker badge (web calls both endpoint names)
  useEffect(() => {
    if (!userDetails?.user_id) return;
    const apply = (res) => {
      const d = res?.data?.data;
      if (d?.hasBadge) setTopRankerBadge(d);
    };
    getRequest("/top-ranker-badge", { user_id: userDetails.user_id }, apply);
    getRequest("/get-top-ranker-badge", { user_id: userDetails.user_id }, apply);
  }, [userDetails?.user_id]);

  // Remove a mentor -> POST /remove-counsellor { user_id, counsller_id }
  const confirmRemoveMentor = (mentor) => {
    const id = mentor?.mentor_id || mentor?.counsller_id || mentor?.user_id;
    if (!id) return;
    Alert.alert(
      "Remove Mentor",
      `Are you sure you want to remove ${mentor.name} from your mentors list?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Yes, Remove",
          style: "destructive",
          onPress: () => {
            postRequest("/remove-counsellor", { user_id: userDetails.user_id, counsller_id: id }, (response) => {
              const { message, type } = processResponse(response.data);
              if (type === "success" || response.data?.status === 1) {
                showToast("Mentor removed successfully!", "success");
                fetchProfile();
              } else {
                showToast(message || "Failed to remove mentor", "error");
              }
            });
          },
        },
      ]
    );
  };

  const handlePostFeedback = () => {
    if (!feedbackText.trim() || !userDetails?.user_id) return;
    setIsSubmittingFeedback(true);

    const payload = {
      user_id: userDetails.user_id,
      name: userInfo.name, // adding the name field
      message: feedbackText,
    };

    postRequest("/app-feedback", payload, (response) => {
      setIsSubmittingFeedback(false);
      const { message, type } = processResponse(response.data);
      if (type === "success" || response.data?.status === 1) {
        showToast("Feedback submitted successfully!", "success");
        setFeedbackText("");
      } else {
        showToast(message || "Failed to submit feedback", "error");
      }
    });
  };


  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const uploadPickedImage = async (asset) => {
    if (!asset?.uri) return;
    try {
      setIsUploadingImage(true);
      const uri = asset.uri;
      const ext = (asset.fileName || uri).split(".").pop().toLowerCase().replace(/[^a-z]/g, "") || "jpg";
      const type = asset.mimeType || (ext === "png" ? "image/png" : "image/jpeg");
      const formData = new FormData();
      formData.append("user_id", String(userDetails.user_id));
      formData.append("profile", { uri, name: asset.fileName || `profile_${Date.now()}.${ext === "jpeg" ? "jpg" : ext}`, type });

      postRequestWithFile("/upload-profile-image", formData, (response) => {
        setIsUploadingImage(false);
        const res = response?.data || response;
        const newImage = res?.data?.profile_image;
        if (res && (res.code === 200 || res.status === 1 || res.status === "success")) {
          if (newImage) {
            setUserInfo((prev) => ({ ...prev, profile_image: newImage }));
            if (update) update({ picture: newImage, profile: newImage, profile_image: newImage });
          }
          showToast("Profile picture updated!", "success");
          fetchProfile();
        } else {
          showToast((Array.isArray(res?.message) ? res.message[0] : res?.message) || "Failed to update profile picture", "error");
        }
      });
    } catch (err) {
      console.log("Profile image upload error:", err?.message);
      setIsUploadingImage(false);
      showToast("Failed to upload image", "error");
    }
  };

  const pickProfileImage = async (fromCamera) => {
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Permission needed", fromCamera ? "Allow camera access to take a photo." : "Allow photo library access to choose a photo.");
        return;
      }
      const opts = { mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.7 };
      const result = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (result.canceled) return;
      await uploadPickedImage(result.assets?.[0]);
    } catch (err) {
      console.log("Image pick error:", err?.message);
      showToast("Could not open the photo picker", "error");
    }
  };

  const handleChangePhoto = () => {
    if (isUploadingImage) return;
    Alert.alert("Profile photo", "Choose a source", [
      { text: "Take Photo", onPress: () => pickProfileImage(true) },
      { text: "Choose from Library", onPress: () => pickProfileImage(false) },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const fetchProfile = () => {
    if (!userDetails?.user_id) return;
    setIsLoading(true);
    getRequest("/user-profile", { user_id: userDetails.user_id }, (response) => {
      const res = response.data;
      const dataObj = res?.data || res;

      if (dataObj?.user) {
        setUserInfo({
          name: dataObj.user.name || "",
          mobile: dataObj.user.mobile || dataObj.user.phone || "",
          email: dataObj.user.email || "",
          dob: dataObj.user.dob || dataObj.user.birthday || "",
          profile_image: dataObj.user.profile || DEFAULT_AVATAR,
          reminder_enabled:
            dataObj.user.reminder_enabled === 1 ||
            dataObj.user.reminder_enabled === true ||
            dataObj.user.reminder_status === 1 ||
            dataObj.user.reminder_status === true,
          reminder_days: dataObj.user.report_frequency_days || dataObj.user.reminder_days || 3,
          top_ranker_from: dataObj.user.top_ranker_from,
          top_ranker_to: dataObj.user.top_ranker_to,
        });
      }

      const depObj = dataObj?.dependency || dataObj?.db_dependency || dataObj?.user?.dependency;
      if (depObj && typeof depObj === "object") setDependencyData(depObj);

      if (Array.isArray(dataObj?.mentors)) setMentors(dataObj.mentors);
      else if (dataObj?.mentor && Array.isArray(dataObj.mentor)) setMentors(dataObj.mentor);

      setIsLoading(false);
    });
  };

  useEffect(() => {
    fetchProfile();
    // web push-subscription sync omitted (no service worker / PushManager in RN)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails]);

  const handleAddMentor = (counselorData) => {
    let newMentor;
    if (typeof counselorData === "object" && counselorData !== null) {
      newMentor = {
        name: counselorData.name || "Unknown Mentor",
        email: counselorData.email || "",
        temple: "New Connection",
        avatar:
          counselorData.profile ||
          `https://ui-avatars.com/api/?name=${encodeURIComponent(counselorData.name || "Mentor")}&background=f97316&color=fff`,
      };

      const payload = {
        user_id: userDetails.user_id,
        counsller_id: counselorData.user_id,
      };

      postRequest("/add-counsllor", payload, (response) => {
        const { message, type } = processResponse(response.data);
        if (type === "success") {
          showToast(message);
          fetchProfile();
        } else {
          showToast(message, type);
        }
      });
    } else {
      const query = String(counselorData);
      newMentor = {
        name: query.includes("@") ? query.split("@")[0] : query,
        temple: "New Connection",
        avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(query)}&background=f97316&color=fff`,
      };
    }

    setMentors((prev) => [...prev, newMentor]);
  };

  const openAddMentorPrompt = () => {
    // Full AddMentorModal not ported; harmless prompt to capture an email/name.
    if (Alert.prompt) {
      Alert.prompt(
        "Add Mentor",
        "Enter your mentor's email or name",
        (value) => {
          if (value && value.trim()) handleAddMentor(value.trim());
        },
        "plain-text"
      );
    } else {
      // Android has no Alert.prompt; no-op keeps it harmless.
      Alert.alert("Add Mentor", "Adding a mentor is available on the web app.");
    }
  };

  const handleSaveInfo = (newInfo) => {
    // Update local state right away for snappy UI
    setUserInfo({ ...userInfo, ...newInfo });
    setIsEditInfoOpen(false);

    // Post to backend
    const payload = {
      user_id: userDetails.user_id,
      name: newInfo.name,
      mobile: newInfo.mobile,
      dob: newInfo.dob,
    };

    postRequest("/edit-profile", payload, (response) => {
      const { message, type } = processResponse(response.data);
      const res = response.data;
      if (type === "success" && res.data) {
        showToast(message);
        fetchProfile();
      } else {
        showToast(message, type);
      }
    });
  };

  const submitEditInfo = () => {
    if (editName.trim()) {
      handleSaveInfo({ name: editName, mobile: editMobile, dob: toDateOnly(editDob) });
    }
  };

  const handleLogout = async () => {
    await clearPushOnLogout(userDetails);
    await logout();
    router.replace("/");
  };

  return (
    <Screen>
      {/* Header */}
      <View className="flex-row items-center justify-between px-6 pb-6 pt-6">
        <View>
          <Text className="text-[28px] font-sans-extrabold text-[#0f172a]" style={{ letterSpacing: -0.5 }}>
            My Profile
          </Text>
          <Text className="mt-0.5 text-[14px] font-sans-bold text-[#94a3b8]">Account Details</Text>
        </View>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center gap-3">
          <ActivityIndicator color={COLORS.primary} size="large" />
          <Text className="font-body-md text-outline">Loading profile...</Text>
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 pb-28"
          showsVerticalScrollIndicator={false}
        >
          {/* Profile Identity */}
          <View className="mb-10 items-center">
            <View style={{ width: 160, height: 160 }}>
            <View
              className="h-40 w-40 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-white"
              style={{
                shadowColor: "#0f172a",
                shadowOpacity: 0.15,
                shadowRadius: 30,
                shadowOffset: { width: 0, height: 12 },
                elevation: 8,
              }}
            >
              <Image
                source={{ uri: userInfo.profile_image || DEFAULT_AVATAR }}
                className="h-full w-full"
                resizeMode="cover"
              />
            </View>
              <Pressable
                onPress={handleChangePhoto}
                disabled={isUploadingImage}
                style={{ position: "absolute", right: 0, bottom: 0, width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary, borderWidth: 3, borderColor: "#fff", alignItems: "center", justifyContent: "center" }}
              >
                {isUploadingImage ? <ActivityIndicator color="#fff" size="small" /> : <Icon name="photo_camera" size={20} color="#fff" />}
              </Pressable>
            </View>
            <Text className="mt-5 text-[24px] font-sans-extrabold text-[#0f172a]" style={{ letterSpacing: -0.5 }}>
              {userInfo.name}
            </Text>

            {(topRankerBadge?.hasBadge || userInfo?.top_ranker_from) && (
              <View
                className="mt-3 flex-row items-center"
                style={{
                  gap: 10,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 16,
                  backgroundColor: "rgba(255,215,0,0.16)",
                  borderWidth: 1.5,
                  borderColor: "rgba(255,215,0,0.45)",
                }}
              >
                <Text style={{ fontSize: 22 }}>{"\u{1F451}"}</Text>
                <View>
                  <Text style={{ fontSize: 12, fontWeight: "900", color: "#b45309" }}>Top Ranker #1</Text>
                  <Text style={{ fontSize: 10, fontWeight: "700", color: "#6b7280", marginTop: 2 }}>
                    From: {fmtBadgeDate(topRankerBadge?.from || userInfo?.top_ranker_from)}
                    {"  \u2022  "}
                    To:{" "}
                    {topRankerBadge?.to || userInfo?.top_ranker_to
                      ? fmtBadgeDate(topRankerBadge?.to || userInfo?.top_ranker_to)
                      : "Present"}
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Personal Info */}
          <View className="mb-10">
            <View className="mb-4 flex-row items-center justify-between px-2">
              <Text className="text-[13px] font-sans-extrabold uppercase tracking-widest text-[#94a3b8]">
                Personal Info
              </Text>
              <Pressable onPress={openEditInfo} className="active:opacity-60">
                <Text className="text-[13px] font-sans-extrabold text-[#1a73e8]">Edit</Text>
              </Pressable>
            </View>
            <Card>
              <InfoRow icon="mail" label="Email" value={userInfo.email} />
              <View className="my-6 h-px bg-[#f1f5f9]" />
              <InfoRow icon="call" label="Phone" value={userInfo.mobile} />
              <View className="my-6 h-px bg-[#f1f5f9]" />
              <InfoRow icon="cake" label="Date of Birth" value={formatDob(userInfo.dob)} />
            </Card>
          </View>

          {/* My Mentors */}
          <View className="mb-10">
            <View className="mb-4 flex-row items-center justify-between px-2">
              <Text className="text-[13px] font-sans-extrabold uppercase tracking-widest text-[#94a3b8]">
                My Mentors
              </Text>
              <Pressable
                onPress={openAddMentorPrompt}
                className="h-8 w-8 items-center justify-center rounded-full bg-[#eff6ff] active:opacity-70"
              >
                <Icon name="add" size={20} color={COLORS.primary} />
              </Pressable>
            </View>
            <View className="gap-4">
              {mentors.map((mentor, idx) => (
                <View
                  key={`${mentor.name}-${idx}`}
                  className="flex-row items-center justify-between rounded-[40px] border border-[#f1f5f9] bg-white p-5"
                  style={{
                    shadowColor: "#0f172a",
                    shadowOpacity: 0.04,
                    shadowRadius: 24,
                    shadowOffset: { width: 0, height: 10 },
                    elevation: 3,
                  }}
                >
                  <View className="flex-1 flex-row items-center gap-4">
                    <Image
                      source={{
                        uri:
                          mentor.avatar ||
                          mentor.profile_image ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(mentor.name || "")}&background=1a73e8&color=fff`,
                      }}
                      className="h-14 w-14 rounded-2xl bg-[#f1f5f9]"
                      resizeMode="cover"
                    />
                    <View className="flex-1">
                      <Text className="text-[16px] font-sans-extrabold text-[#1e293b]">{mentor.name}</Text>
                      <View className="mt-1 flex-row items-center gap-1.5">
                        <Icon name="home" size={14} color={COLORS.primary} />
                        <Text className="text-[12px] font-sans-bold text-[#94a3b8]">{mentor.temple}</Text>
                      </View>
                      {mentor.email ? (
                        <Text className="mt-0.5 text-[12px] font-sans-medium text-[#94a3b8]">{mentor.email}</Text>
                      ) : null}
                    </View>
                  </View>
                  <Pressable onPress={() => confirmRemoveMentor(mentor)} hitSlop={8} accessibilityLabel="Remove Mentor" className="active:opacity-60">
                    <Icon name="delete" size={22} color="#cbd5e1" />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>

          {/* Activity Reminders */}
          <View className="mb-10">
            <Card padding="p-6">
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-4">
                  <Text className="text-[16px] font-sans-extrabold text-[#1e293b]">Activity Reminders</Text>
                  <Text className="mt-1 text-[13px] font-sans-bold text-[#94a3b8]">
                    Get notified if you miss your Sadhana activities
                  </Text>
                </View>
                <Switch
                  value={!!userInfo.reminder_enabled}
                  onValueChange={(newEnabled) =>
                    handleSavePreferences(newEnabled, userInfo.reminder_days || 3)
                  }
                  disabled={isSavingPreferences}
                  trackColor={{ false: "#e2e8f0", true: COLORS.primary }}
                  thumbColor={COLORS.white}
                />
              </View>

              {userInfo.reminder_enabled && (
                <View className="mt-6">
                  <View className="mb-6 h-px bg-[#f1f5f9]" />
                  <View className="flex-row items-center justify-between">
                    <Text className="text-[14px] font-sans-bold text-[#1e293b]">Remind me after missing</Text>
                    <View className="flex-row items-center gap-2">
                      <View className="flex-row items-center overflow-hidden rounded-xl border border-[#f1f5f9] bg-[#f8fafc]">
                        <Pressable
                          onPress={() =>
                            userInfo.reminder_days > 1 &&
                            handleSavePreferences(userInfo.reminder_enabled, userInfo.reminder_days - 1)
                          }
                          className="h-10 w-10 items-center justify-center active:opacity-60"
                        >
                          <Icon name="remove" size={16} color={COLORS.outline} />
                        </Pressable>
                        <Text className="w-8 text-center text-[14px] font-sans-extrabold text-[#1e293b]">
                          {userInfo.reminder_days}
                        </Text>
                        <Pressable
                          onPress={() =>
                            userInfo.reminder_days < 10 &&
                            handleSavePreferences(!!userInfo.reminder_enabled, userInfo.reminder_days + 1)
                          }
                          className="h-10 w-10 items-center justify-center active:opacity-60"
                        >
                          <Icon name="add" size={16} color={COLORS.outline} />
                        </Pressable>
                      </View>
                      <Text className="text-[14px] font-sans-bold text-[#94a3b8]">days</Text>
                    </View>
                  </View>
                </View>
              )}

              <View className="mt-6 border-t border-[#f1f5f9] pt-4 flex-row items-center justify-between">
                <View className="flex-1 pr-4">
                  <Text className="text-[14px] font-sans-extrabold text-[#1e293b]">Push Notifications</Text>
                  <Text className="mt-1 text-[12px] font-sans-bold text-[#94a3b8]">
                    {isPushEnabled ? "On — you receive weekly push reminders" : "Off — turn on to get weekly push reminders"}
                  </Text>
                </View>
                <Switch
                  value={isPushEnabled}
                  onValueChange={handleTogglePush}
                  disabled={isTogglingPush}
                  trackColor={{ false: "#e2e8f0", true: COLORS.primary }}
                  thumbColor={COLORS.white}
                />
              </View>
            </Card>
          </View>

          {/* App Feedback */}
          <View className="mb-10">
            <View className="mb-4 px-2">
              <Text className="text-[13px] font-sans-extrabold uppercase tracking-widest text-[#94a3b8]">
                App Feedback
              </Text>
            </View>
            <Card padding="p-6">
              <TextInput
                value={feedbackText}
                onChangeText={setFeedbackText}
                placeholder="Tell us how we can improve this app..."
                placeholderTextColor={COLORS.outline}
                multiline
                textAlignVertical="top"
                className="h-28 rounded-3xl bg-[#f8fafc] p-5 text-[14px] font-sans-medium text-[#1e293b]"
              />
              <Pressable
                onPress={handlePostFeedback}
                disabled={isSubmittingFeedback || !feedbackText.trim()}
                className="mt-4 flex-row items-center justify-center gap-2 rounded-full bg-[#1a73e8] py-4 active:opacity-90"
                style={{
                  opacity: isSubmittingFeedback || !feedbackText.trim() ? 0.5 : 1,
                  shadowColor: "#1a73e8",
                  shadowOpacity: 0.25,
                  shadowRadius: 12,
                  shadowOffset: { width: 0, height: 6 },
                  elevation: 4,
                }}
              >
                <Icon name="send" size={18} color="#fff" />
                <Text className="text-[15px] font-sans-extrabold text-white">
                  {isSubmittingFeedback ? "Posting..." : "Post Feedback"}
                </Text>
              </Pressable>

              {/* Support / Contribution Button */}
              <View className="mt-4">
                <ContributeButton variant="full" />
              </View>
            </Card>
          </View>

          {/* Story behind SadhanaGPT */}
          <View className="mb-8 items-center">
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/story-behind-sadhanagpt",
                  params: dependencyData ? { dependency: JSON.stringify(dependencyData) } : {},
                })
              }
              className="flex-row items-center rounded-full active:opacity-80"
              style={{ gap: 8, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: "rgba(245,158,11,0.12)", borderWidth: 1, borderColor: "rgba(245,158,11,0.3)" }}
            >
              <Icon name="auto_awesome" size={14} color="#d97706" />
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#78350f" }}>Story behind SadhanaGpt</Text>
              <Icon name="chevron_right" size={14} color="#d97706" />
            </Pressable>
          </View>

          {/* Logout */}
          <Pressable
            onPress={handleLogout}
            className="flex-row items-center justify-center gap-3 rounded-[32px] border-2 border-[#fee2e2] bg-[#fef2f2] py-5 active:opacity-80"
          >
            <Icon name="logout" size={20} color="#dc2626" />
            <Text className="text-[15px] font-sans-extrabold text-[#dc2626]">Logout Account</Text>
          </Pressable>
        </ScrollView>
      )}

      {/* Toast Notification */}
      {banner && (
        <View
          className={`absolute bottom-28 left-6 right-6 flex-row items-center justify-center gap-3 rounded-2xl border px-6 py-3 ${
            banner.type === "error"
              ? "border-[#fecaca] bg-[#fef2f2]"
              : "border-[#bbf7d0] bg-[#f0fdf4]"
          }`}
          style={{
            shadowColor: "#0f172a",
            shadowOpacity: 0.15,
            shadowRadius: 20,
            shadowOffset: { width: 0, height: 8 },
            elevation: 8,
          }}
        >
          <Icon
            name={banner.type === "error" ? "error" : "check_circle"}
            size={20}
            color={banner.type === "error" ? "#b91c1c" : "#15803d"}
          />
          <Text
            className="text-[14px] font-sans-bold"
            style={{ color: banner.type === "error" ? "#b91c1c" : "#15803d" }}
          >
            {banner.message}
          </Text>
        </View>
      )}

      {/* Edit Personal Info Modal (bottom sheet) */}
      <Modal
        visible={isEditInfoOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsEditInfoOpen(false)}
      >
        <Pressable
          onPress={() => setIsEditInfoOpen(false)}
          className="flex-1 justify-end bg-inverse-surface/40"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="rounded-t-2xl border border-hairline bg-surface-container-lowest px-8 pb-12 pt-6"
            style={{
              shadowColor: "#0f172a",
              shadowOpacity: 0.05,
              shadowRadius: 30,
              shadowOffset: { width: 0, height: 10 },
              elevation: 8,
            }}
          >
            {/* Drag handle */}
            <Pressable
              onPress={() => setIsEditInfoOpen(false)}
              className="mb-8 items-center"
            >
              <View className="h-1.5 w-12 rounded-full bg-hairline" />
            </Pressable>

            <Text className="mb-2 font-serif-header text-[24px] text-tertiary">Edit Info</Text>
            <Text className="mb-8 font-body-md text-[14px] text-outline">
              Update your personal info below.
            </Text>

            <View className="gap-6">
              {/* Name Field */}
              <View className="gap-2">
                <Text className="ml-1 font-label-sm text-label-sm uppercase tracking-widest text-outline">
                  Full Name
                </Text>
                <TextInput
                  value={editName}
                  onChangeText={setEditName}
                  placeholder="Enter your name"
                  placeholderTextColor={COLORS.outline}
                  className="rounded-xl border border-hairline bg-surface-container-low px-6 py-4 font-sans-bold text-[16px] text-tertiary"
                />
              </View>

              {/* Mobile Field */}
              <View className="gap-2">
                <Text className="ml-1 font-label-sm text-label-sm uppercase tracking-widest text-outline">
                  Mobile Phone
                </Text>
                <TextInput
                  value={editMobile}
                  onChangeText={setEditMobile}
                  placeholder="+1 (555) 000-0000"
                  placeholderTextColor={COLORS.outline}
                  keyboardType="phone-pad"
                  className="rounded-xl border border-hairline bg-surface-container-low px-6 py-4 font-sans-bold text-[16px] text-tertiary"
                />
              </View>

              {/* Birthday Field (YYYY-MM-DD; no native date picker dependency) */}
              <View className="gap-2">
                <Text className="ml-1 font-label-sm text-label-sm uppercase tracking-widest text-outline">
                  Birthday (Date of Birth)
                </Text>
                <TextInput
                  value={editDob}
                  onChangeText={setEditDob}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.outline}
                  keyboardType="numbers-and-punctuation"
                  maxLength={10}
                  className="rounded-xl border border-hairline bg-surface-container-low px-6 py-4 font-sans-bold text-[16px] text-tertiary"
                />
              </View>

              <View className="flex-row gap-4 pt-4">
                <Pressable
                  onPress={() => setIsEditInfoOpen(false)}
                  className="flex-1 flex-row items-center justify-center gap-2 rounded-full border border-hairline bg-surface-container-lowest py-4 active:opacity-90"
                >
                  <Icon name="close" size={20} color={COLORS.tertiary} />
                  <Text className="font-label-md text-label-md uppercase tracking-widest text-tertiary">
                    Cancel
                  </Text>
                </Pressable>
                <Pressable
                  onPress={submitEditInfo}
                  disabled={!editName.trim()}
                  className="active:opacity-90"
                  style={{ flex: 2, opacity: !editName.trim() ? 0.5 : 1 }}
                >
                  <LinearGradient
                    colors={SAFFRON_GRADIENT}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      height: 56,
                      borderRadius: 999,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name="check" size={20} color={COLORS.white} />
                    <Text
                      className="ml-2 font-label-md text-label-md uppercase tracking-widest"
                      style={{ color: COLORS.white }}
                    >
                      Save Changes
                    </Text>
                  </LinearGradient>
                </Pressable>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <SadhnaAssistantLauncher bottom={110} />
      <BottomNav role="student" />
    </Screen>
  );
}

const formatDob = (dob) => {
  if (!dob) return "Not set";
  const d = new Date(dob);
  if (isNaN(d.getTime())) return String(dob);
  return d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
};

const fmtBadgeDate = (v) => {
  const d = new Date(v);
  return isNaN(d.getTime()) ? String(v) : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

function Card({ children, padding = "p-8" }) {
  return (
    <View
      className={`rounded-[40px] border border-[#f1f5f9] bg-white ${padding}`}
      style={{
        shadowColor: "#0f172a",
        shadowOpacity: 0.04,
        shadowRadius: 40,
        shadowOffset: { width: 0, height: 15 },
        elevation: 4,
      }}
    >
      {children}
    </View>
  );
}

function InfoRow({ icon, label, value }) {
  return (
    <View className="flex-row items-center gap-5">
      <View className="h-12 w-12 items-center justify-center rounded-2xl bg-[#eff6ff]">
        <Icon name={icon} size={22} color={COLORS.primary} />
      </View>
      <View className="flex-1">
        <Text className="mb-1 text-[11px] font-sans-extrabold uppercase tracking-widest text-[#cbd5e1]">
          {label}
        </Text>
        <Text className="text-[16px] font-sans-bold text-[#1e293b]">{value}</Text>
      </View>
    </View>
  );
}
