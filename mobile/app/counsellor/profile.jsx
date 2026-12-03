import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Modal,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { MotiView } from "moti";
import ContributeButton from "../../src/components/ContributeButton";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import { COLORS } from "../../src/theme";
import { getRequest, postRequest, postRequestWithFile } from "../../src/services/api";
import * as ImagePicker from "expo-image-picker";
import { useUser } from "../../src/hooks/useUser";
import { registerForPush, unregisterPush, clearPushOnLogout } from "../../src/lib/push";
import { buildInviteLink, copyInviteLink, shareInviteLink } from "../../src/lib/inviteLink";
import { toDateOnly } from "../../src/utils/dateOnly";

const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&h=400&fit=crop";

const CARD_SHADOW = {
  shadowColor: "#0f172a",
  shadowOpacity: 0.03,
  shadowRadius: 40,
  shadowOffset: { width: 0, height: 15 },
  elevation: 3,
};

export default function CounsellorProfile() {
  const router = useRouter();
  const { userDetails, logout, update } = useUser();

  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  const showToast = (message, type = "success") => {
    const msg = Array.isArray(message) ? message[0] : message;
    setToast({ show: true, message: msg, type });
    setTimeout(() => setToast((prev) => ({ ...prev, show: false })), 4000);
  };

  const inviteLink = userDetails?.user_id ? buildInviteLink(userDetails.user_id) : "";

  const handleCopyInvite = async () => {
    if (!inviteLink) return;
    const ok = await copyInviteLink(inviteLink);
    showToast(
      ok ? "Link copied. Please share it with mentees to join the group." : "Could not copy the link. Please try again.",
      ok ? "success" : "error"
    );
  };

  const handleShareInvite = async () => {
    if (!inviteLink) return;
    const result = await shareInviteLink(inviteLink);
    if (result === "unsupported") handleCopyInvite();
    else if (result === "failed") showToast("Could not open sharing. Please try again.", "error");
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
      const res = response?.data || response;
      if (res && (res.code === 200 || res.status === "success" || res.status === 1)) {
        showToast("Preferences saved!", "success");
      } else {
        showToast(res?.message || "Failed to save preferences", "error");
      }
    });
  };

  const [isPushEnabled, setIsPushEnabled] = useState(false);
  const [isTogglingPush, setIsTogglingPush] = useState(false);

  useEffect(() => {
    if (!userDetails?.user_id) return;
    getRequest("/check-push-status", { user_id: userDetails.user_id }, (response) => {
      const sub = response?.data?.isSubscribed;
      if (sub !== undefined) setIsPushEnabled(Boolean(sub));
    });
  }, [userDetails?.user_id]);

  const doTogglePush = () => {
    setIsTogglingPush(true);
    if (isPushEnabled) {
      unregisterPush(userDetails).then(() => {
        setIsTogglingPush(false);
        setIsPushEnabled(false);
        setUserInfo((prev) => ({ ...prev, reminder_enabled: false }));
        showToast("Push notifications disabled", "success");
      });
    } else {
      registerForPush(userDetails).then(({ registered }) => {
        setIsTogglingPush(false);
        setIsPushEnabled(true);
        showToast(registered ? "Push notifications enabled!" : "Reminders enabled (device push unavailable or permission denied)", "success");
      });
    }
  };

  const handleTogglePush = () => {
    if (isTogglingPush || !userDetails?.user_id) return;
    if (isPushEnabled) {
      Alert.alert(
        "Disable Notifications",
        "Disable push notifications? You will no longer receive weekly push notifications from SadhnaGPT.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Disable", style: "destructive", onPress: doTogglePush },
        ]
      );
    } else {
      doTogglePush();
    }
  };

  // Top ranker badge
  const [topRankerBadge, setTopRankerBadge] = useState(null);
  const [dependencyData, setDependencyData] = useState(null);
  useEffect(() => {
    if (!userDetails?.user_id) return;
    getRequest("/top-ranker-badge", { user_id: userDetails.user_id }, (res) => {
      if (res?.data?.data?.hasBadge) setTopRankerBadge(res.data.data);
    });
  }, [userDetails?.user_id]);

  const fmtBadgeDate = (d) => {
    const dt = new Date(d);
    return isNaN(dt.getTime())
      ? String(d)
      : dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  };

  // Add / remove mentors
  const [isAddMentorOpen, setIsAddMentorOpen] = useState(false);
  const [mentorQuery, setMentorQuery] = useState("");
  const [counselors, setCounselors] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCounselor, setSelectedCounselor] = useState(null);
  const [mentorToRemove, setMentorToRemove] = useState(null);

  const closeAddMentor = () => {
    setIsAddMentorOpen(false);
    setMentorQuery("");
    setCounselors([]);
    setSelectedCounselor(null);
  };

  const fetchCounselors = (text) => {
    if (!text || text.length < 2) {
      setCounselors([]);
      return;
    }
    setIsSearching(true);
    getRequest("/counsellor-list", { search_text: text }, (response) => {
      const res = response.data;
      if (res && res.data && Array.isArray(res.data)) setCounselors(res.data);
      else if (Array.isArray(res)) setCounselors(res);
      else setCounselors([]);
      setIsSearching(false);
    });
  };

  const handleMentorQueryChange = (text) => {
    setMentorQuery(text);
    if (selectedCounselor) setSelectedCounselor(null);
    fetchCounselors(text);
  };

  const handleAddMentor = () => {
    // Only a mentor picked from the search list (it has a user id) can be added.
    if (!selectedCounselor?.user_id) {
      showToast("Please pick a mentor from the search list", "error");
      return;
    }
    const payload = { user_id: userDetails.user_id, counsller_id: selectedCounselor.user_id };
    postRequest("/add-counsllor", payload, (response) => {
      // the callback gets the full axios response; the server's answer is in response.data
      const res = response?.data || response;
      const msg = Array.isArray(res?.message) ? res.message[0] : res?.message;
      if (res && (res.code === 200 || res.status === 1 || res.status === "success")) {
        showToast(msg || "Mentor added successfully!");
        fetchCounsellorProfile();
      } else {
        showToast(msg || "Failed to add mentor", "error");
      }
    });
    closeAddMentor();
  };

  const confirmRemoveMentor = () => {
    if (!mentorToRemove?.id) return;
    const payload = { user_id: userDetails.user_id, counsller_id: mentorToRemove.id };
    postRequest("/remove-counsellor", payload, (response) => {
      setMentorToRemove(null);
      const res = response?.data || response;
      if (res && (res.code === 200 || res.status === "success" || res.status === 1)) {
        showToast("Mentor removed successfully!", "success");
        fetchCounsellorProfile();
      } else {
        showToast(res?.message || "Failed to remove mentor", "error");
      }
    });
  };

  const [mentors, setMentors] = useState([]);
  const [feedbackText, setFeedbackText] = useState("");
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  const [isEditInfoOpen, setIsEditInfoOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editMobile, setEditMobile] = useState("");
  const [editDob, setEditDob] = useState("");

  const openEditInfo = () => {
    setEditName(userInfo.name);
    setEditMobile(userInfo.mobile);
    setEditDob(toDateOnly(userInfo.dob));
    setIsEditInfoOpen(true);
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
      const res = response.data || response;
      if (res && (res.code === 200 || res.status === "success" || res.status === 1)) {
        showToast("Feedback submitted successfully!", "success");
        setFeedbackText("");
      } else {
        showToast(res.message || "Failed to submit feedback", "error");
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
          fetchCounsellorProfile();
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

  const fetchCounsellorProfile = () => {
    if (!userDetails?.user_id) return;
    setIsLoading(true);
    getRequest("/counslor-user-profile", { user_id: userDetails.user_id }, (res) => {
      const resData = res?.data;

      if (resData && resData.status === 1 && resData.data) {
        const profile = resData.data.user || {};
        setUserInfo({
          name: profile.name || "",
          mobile: profile.mobile || profile.phone || "",
          email: profile.email || "",
          dob: toDateOnly(profile.birthday || profile.dob),
          profile_image: profile.profile || DEFAULT_AVATAR,
          reminder_enabled:
            profile.reminder_enabled === 1 ||
            profile.reminder_enabled === true ||
            profile.reminder_status === 1 ||
            profile.reminder_status === true,
          reminder_days: profile.report_frequency_days || profile.reminder_days || 3,
        });

        if (Array.isArray(resData.data.mentors)) setMentors(resData.data.mentors);

        const depObj = resData.data.dependency || resData.data.db_dependency || resData.data.user?.dependency;
        if (depObj && typeof depObj === "object") setDependencyData(depObj);
      }

      setIsLoading(false);
    });
  };

  useEffect(() => {
    fetchCounsellorProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.user_id]);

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
      const res = response?.data || response;
      if (res && (res.code === 200 || res.status === "success" || res.status === 1)) {
        showToast(res.message || "Profile updated successfully!");
        fetchCounsellorProfile();
      } else {
        showToast(res.message || "Failed to update profile", "error");
      }
    });
  };

  const submitEditInfo = () => {
    if (editName.trim() && editMobile.trim()) {
      handleSaveInfo({ name: editName, mobile: editMobile, dob: toDateOnly(editDob) }); // always YYYY-MM-DD, never a full timestamp
    }
  };

  const handleLogout = async () => {
    await clearPushOnLogout(userDetails);
    await logout();
    router.replace("/");
  };

  const editDisabled = !editName.trim() || !editMobile.trim();

  return (
    <Screen>
      <View className="flex-1 bg-[#f8fafc]">
        {isLoading ? (
          <View className="flex-1 items-center justify-center gap-3">
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text className="font-sans-medium text-[15px] text-[#64748b]">Loading profile...</Text>
          </View>
        ) : (
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 128 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View className="px-8 pt-10 pb-8">
              <Text className="font-display text-[28px] leading-tight text-[#0f172a]">My Profile</Text>
              <Text className="font-sans-bold text-[14px] text-[#94a3b8] mt-0.5">Account Details</Text>
            </View>

            {/* Profile Identity */}
            <View className="items-center mb-10">
              <View style={{ width: 160, height: 160 }}>
              <View
                className="w-40 h-40 rounded-full overflow-hidden bg-white"
                style={{
                  borderWidth: 4,
                  borderColor: "#ffffff",
                  shadowColor: "#0f172a",
                  shadowOpacity: 0.15,
                  shadowRadius: 30,
                  shadowOffset: { width: 0, height: 12 },
                  elevation: 8,
                }}
              >
                <Image
                  source={{ uri: userInfo.profile_image || DEFAULT_AVATAR }}
                  style={{ width: "100%", height: "100%" }}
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
              <Text className="font-display text-[24px] text-[#0f172a] mt-5">{userInfo.name}</Text>
              {(topRankerBadge?.hasBadge || userInfo?.top_ranker_from) && (
                <View
                  className="mt-3 flex-row items-center rounded-2xl"
                  style={{
                    gap: 10,
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    backgroundColor: "rgba(255,215,0,0.16)",
                    borderWidth: 1.5,
                    borderColor: "rgba(255,215,0,0.45)",
                  }}
                >
                  <Icon name="emoji_events" size={24} color="#f59e0b" />
                  <View>
                    <Text className="font-sans-extrabold" style={{ fontSize: 12, color: "#b45309" }}>Top Ranker #1</Text>
                    <Text className="font-sans-bold" style={{ fontSize: 10, color: "#6b7280", marginTop: 2 }}>
                      From: {fmtBadgeDate(topRankerBadge?.from || userInfo?.top_ranker_from)}
                      {"  •  "}To:{" "}
                      {topRankerBadge?.to || userInfo?.top_ranker_to
                        ? fmtBadgeDate(topRankerBadge?.to || userInfo?.top_ranker_to)
                        : "Present"}
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {/* Personal Info */}
            <View className="px-8 mb-10">
              <View className="flex-row items-center justify-between mb-4 px-2">
                <Text className="font-display text-[13px] uppercase tracking-widest text-[#94a3b8]">
                  Personal Info
                </Text>
                <Pressable onPress={openEditInfo} className="active:opacity-70">
                  <Text className="font-display text-[13px] text-[#1a73e8]">Edit</Text>
                </Pressable>
              </View>
              <View className="bg-white rounded-[40px] p-8 gap-8" style={CARD_SHADOW}>
                {/* Email */}
                <View className="flex-row items-center gap-5">
                  <View className="w-12 h-12 rounded-2xl bg-[#eff6ff] items-center justify-center">
                    <Icon name="mail" size={22} color="#1a73e8" />
                  </View>
                  <View className="flex-1">
                    <Text className="font-display text-[11px] uppercase tracking-widest text-[#cbd5e1] mb-1">
                      Email
                    </Text>
                    <Text className="font-sans-bold text-[16px] text-[#1e293b]" numberOfLines={1}>
                      {userInfo.email}
                    </Text>
                  </View>
                </View>

                <View className="w-full h-px bg-[#f1f5f9]" />

                {/* Phone */}
                <View className="flex-row items-center gap-5">
                  <View className="w-12 h-12 rounded-2xl bg-[#eff6ff] items-center justify-center">
                    <Icon name="call" size={22} color="#1a73e8" />
                  </View>
                  <View className="flex-1">
                    <Text className="font-display text-[11px] uppercase tracking-widest text-[#cbd5e1] mb-1">
                      Phone
                    </Text>
                    <Text className="font-sans-bold text-[16px] text-[#1e293b]">{userInfo.mobile}</Text>
                  </View>
                </View>

                <View className="w-full h-px bg-[#f1f5f9]" />

                {/* Birthday */}
                <View className="flex-row items-center gap-5">
                  <View className="w-12 h-12 rounded-2xl bg-[#eff6ff] items-center justify-center">
                    <Icon name="cake" size={22} color="#1a73e8" />
                  </View>
                  <View className="flex-1">
                    <Text className="font-display text-[11px] uppercase tracking-widest text-[#cbd5e1] mb-1">
                      Birthday
                    </Text>
                    <Text className="font-sans-bold text-[16px] text-[#1e293b]">
                      {userInfo.dob
                        ? new Date(userInfo.dob).toString() !== "Invalid Date"
                          ? new Date(userInfo.dob).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })
                          : userInfo.dob
                        : "Not set"}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Add Mentees (invite link) */}
            <View className="px-8 mb-10">
              <View className="mb-4 px-2">
                <Text className="font-display text-[13px] uppercase tracking-widest text-[#94a3b8]">Add Mentees</Text>
              </View>
              <View className="bg-white rounded-[28px] border border-[#f1f5f9] p-5" style={CARD_SHADOW}>
                <Text className="font-sans-bold text-[14px] text-[#1e293b] mb-3">
                  Please share this link with mentees to join your group.
                </Text>
                <View className="flex-row items-center bg-[#fcf8ed] rounded-2xl pl-4 pr-2 py-2" style={{ gap: 8 }}>
                  <Text selectable className="flex-1 font-sans-bold text-[13px] text-[#4b5563]">
                    {inviteLink || "Link not available"}
                  </Text>
                  <Pressable
                    onPress={handleCopyInvite}
                    disabled={!inviteLink}
                    accessibilityLabel="Copy link"
                    className="w-10 h-10 rounded-xl items-center justify-center active:opacity-70"
                    style={{ opacity: inviteLink ? 1 : 0.5 }}
                  >
                    <Icon name="content_copy" size={20} color="#f97316" />
                  </Pressable>
                  <Pressable
                    onPress={handleShareInvite}
                    disabled={!inviteLink}
                    accessibilityLabel="Share link"
                    className="w-10 h-10 rounded-xl bg-[#f97316] items-center justify-center active:opacity-80"
                    style={{ opacity: inviteLink ? 1 : 0.5 }}
                  >
                    <Icon name="share" size={20} color="#fff" />
                  </Pressable>
                </View>
              </View>
            </View>

            {/* My Mentors */}
            <View className="px-8 mb-10">
              <View className="flex-row items-center justify-between mb-4 px-2">
                <Text className="font-display text-[13px] uppercase tracking-widest text-[#94a3b8]">
                  My Mentors
                </Text>
                <Pressable
                  onPress={() => setIsAddMentorOpen(true)}
                  className="w-8 h-8 rounded-full bg-[#eff6ff] items-center justify-center active:opacity-80"
                >
                  <Icon name="add" size={18} color="#1a73e8" />
                </Pressable>
              </View>
              <View className="gap-4">
                {mentors.map((mentor, idx) => (
                  <MotiView
                    key={mentor.name ?? idx}
                    from={{ opacity: 0, translateX: -20 }}
                    animate={{ opacity: 1, translateX: 0 }}
                    transition={{ delay: idx * 100 }}
                    style={CARD_SHADOW}
                    className="bg-white rounded-[40px] p-5 flex-row items-center justify-between"
                  >
                    <View className="flex-row items-center gap-4 flex-1">
                      <View className="w-14 h-14 rounded-2xl overflow-hidden bg-[#f1f5f9]">
                        <Image
                          source={{
                            uri:
                              mentor.avatar ||
                              mentor.profile_image ||
                              `https://ui-avatars.com/api/?name=${encodeURIComponent(mentor.name || "Mentor")}&background=1a73e8&color=fff`,
                          }}
                          style={{ width: "100%", height: "100%" }}
                          resizeMode="cover"
                        />
                      </View>
                      <View className="flex-1">
                        <Text className="font-display text-[16px] text-[#1e293b]" numberOfLines={1}>
                          {mentor.name}
                        </Text>
                        {!!mentor.email && (
                          <View className="flex-row items-center gap-1.5 mt-1">
                            <Icon name="mail" size={14} color="#1a73e8" />
                            <Text className="font-sans-bold text-[12px] text-[#6b7280]" numberOfLines={1}>
                              {mentor.email}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <Pressable
                      onPress={() =>
                        setMentorToRemove({
                          id: mentor.mentor_id || mentor.counsller_id || mentor.user_id,
                          name: mentor.name,
                        })
                      }
                      hitSlop={8}
                      className="p-2.5 rounded-full active:opacity-70"
                    >
                      <Icon name="delete" size={20} color="#f43f5e" />
                    </Pressable>
                  </MotiView>
                ))}
              </View>
            </View>

            {/* Story behind SadhanaGpt */}
            <View className="items-center mt-2 mb-8">
              <Pressable
                onPress={() => router.push({ pathname: "/story-behind-sadhanagpt", params: { dependency: dependencyData ? JSON.stringify(dependencyData) : "" } })}
                className="flex-row items-center rounded-full active:opacity-80"
                style={{ gap: 8, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: "rgba(245,158,11,0.12)", borderWidth: 1, borderColor: "rgba(245,158,11,0.3)" }}
              >
                <Icon name="auto_awesome" size={14} color="#d97706" />
                <Text className="font-sans-bold" style={{ fontSize: 12, color: "#78350f" }}>Story behind SadhanaGpt</Text>
                <Icon name="chevron_right" size={14} color="#d97706" />
              </Pressable>
            </View>

            {/* Push notifications on/off */}
            <View className="px-8 mb-6">
              <View className="bg-white rounded-[40px] p-6 flex-row items-center justify-between" style={CARD_SHADOW}>
                <View className="flex-1 pr-4">
                  <Text className="font-display text-[16px] text-[#1e293b]">Push Notifications</Text>
                  <Text className="font-sans-bold text-[13px] text-[#94a3b8] mt-1">
                    {isPushEnabled
                      ? "On — you receive weekly push reminders"
                      : "Off — turn on to get weekly push reminders"}
                  </Text>
                </View>
                <Pressable
                  disabled={isTogglingPush}
                  onPress={handleTogglePush}
                  accessibilityLabel={isPushEnabled ? "Disable push notifications" : "Enable push notifications"}
                  className="w-12 h-6 rounded-full justify-center px-1"
                  style={{ backgroundColor: isPushEnabled ? "#1a73e8" : "#e2e8f0", opacity: isTogglingPush ? 0.6 : 1 }}
                >
                  <View
                    className="w-4 h-4 rounded-full bg-white"
                    style={{ transform: [{ translateX: isPushEnabled ? 24 : 0 }] }}
                  />
                </Pressable>
              </View>
            </View>

            {/* Notification Preferences */}
            <View className="px-8 mb-10">
              <View className="flex-row items-center justify-between mb-4 px-2">
                <Text className="font-display text-[13px] uppercase tracking-widest text-[#94a3b8]">
                  Notification Preferences
                </Text>
              </View>
              <View className="bg-white rounded-[40px] p-6 gap-6" style={CARD_SHADOW}>
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-4">
                    <Text className="font-display text-[16px] text-[#1e293b]">Activity Reminders</Text>
                    <Text className="font-sans-bold text-[13px] text-[#94a3b8] mt-1">
                      Get notified if you miss your Sadhana activities
                    </Text>
                  </View>
                  {/* Custom pill toggle to match the web */}
                  <Pressable
                    disabled={isSavingPreferences}
                    onPress={() =>
                      handleSavePreferences(!userInfo.reminder_enabled, userInfo.reminder_days || 3)
                    }
                    className="w-12 h-6 rounded-full justify-center px-1"
                    style={{ backgroundColor: userInfo.reminder_enabled ? "#1a73e8" : "#e2e8f0" }}
                  >
                    <View
                      className="w-4 h-4 rounded-full bg-white"
                      style={{
                        transform: [{ translateX: userInfo.reminder_enabled ? 24 : 0 }],
                        shadowColor: "#0f172a",
                        shadowOpacity: 0.2,
                        shadowRadius: 2,
                        shadowOffset: { width: 0, height: 1 },
                        elevation: 2,
                      }}
                    />
                  </Pressable>
                </View>

                {userInfo.reminder_enabled && (
                  <MotiView from={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <View className="h-px bg-[#f1f5f9] w-full mb-6" />
                    <View className="flex-row items-center justify-between">
                      <Text className="font-sans-bold text-[14px] text-[#1e293b] flex-1 pr-3">
                        Remind me after missing
                      </Text>
                      <View className="flex-row items-center gap-2">
                        <View className="flex-row items-center bg-[#f8fafc] rounded-xl border-2 border-transparent overflow-hidden">
                          <Pressable
                            onPress={() =>
                              userInfo.reminder_days > 1 &&
                              handleSavePreferences(
                                userInfo.reminder_enabled,
                                userInfo.reminder_days - 1
                              )
                            }
                            className="w-10 h-10 items-center justify-center active:opacity-70"
                          >
                            <Icon name="remove" size={16} color="#94a3b8" />
                          </Pressable>
                          <TextInput
                            keyboardType="number-pad"
                            value={String(userInfo.reminder_days)}
                            onChangeText={(text) => {
                              if (text === "") {
                                setUserInfo((prev) => ({ ...prev, reminder_days: "" }));
                                return;
                              }
                              const val = parseInt(text, 10);
                              if (!isNaN(val) && val > 0 && val <= 10) {
                                handleSavePreferences(!!userInfo.reminder_enabled, val);
                              }
                            }}
                            onBlur={() => {
                              if (userInfo.reminder_days === "" || userInfo.reminder_days < 1) {
                                handleSavePreferences(!!userInfo.reminder_enabled, 3);
                              }
                            }}
                            className="w-12 text-center font-display text-[14px] text-[#1e293b]"
                          />
                          <Pressable
                            onPress={() =>
                              userInfo.reminder_days < 10 &&
                              handleSavePreferences(
                                userInfo.reminder_enabled,
                                userInfo.reminder_days + 1
                              )
                            }
                            className="w-10 h-10 items-center justify-center active:opacity-70"
                          >
                            <Icon name="add" size={16} color="#94a3b8" />
                          </Pressable>
                        </View>
                        <Text className="font-sans-bold text-[14px] text-[#94a3b8]">days</Text>
                      </View>
                    </View>
                  </MotiView>
                )}

              </View>
            </View>

            {/* App Feedback */}
            <View className="px-8 mb-10">
              <View className="flex-row items-center justify-between mb-4 px-2">
                <Text className="font-display text-[13px] uppercase tracking-widest text-[#94a3b8]">
                  App Feedback
                </Text>
              </View>
              <View className="bg-white rounded-[40px] p-6 items-center" style={CARD_SHADOW}>
                <TextInput
                  value={feedbackText}
                  onChangeText={setFeedbackText}
                  placeholder="Tell us how we can improve this app..."
                  placeholderTextColor="#94a3b8"
                  multiline
                  textAlignVertical="top"
                  className="w-full bg-[#f8fafc] text-[#1e293b] font-sans-medium text-[14px] rounded-3xl p-5"
                  style={{ height: 112 }}
                />
                <Pressable
                  onPress={handlePostFeedback}
                  disabled={isSubmittingFeedback || !feedbackText.trim()}
                  className="mt-4 w-full bg-[#1a73e8] py-4 rounded-full flex-row items-center justify-center gap-2 active:opacity-90"
                  style={{
                    opacity: isSubmittingFeedback || !feedbackText.trim() ? 0.5 : 1,
                    shadowColor: "#1a73e8",
                    shadowOpacity: 0.3,
                    shadowRadius: 14,
                    shadowOffset: { width: 0, height: 4 },
                    elevation: 4,
                  }}
                >
                  <Icon name="send" size={18} color="#ffffff" />
                  <Text className="font-display text-[15px] text-white">
                    {isSubmittingFeedback ? "Posting..." : "Post Feedback"}
                  </Text>
                </Pressable>
                <View style={{ marginTop: 16, alignSelf: "stretch" }}>
                  <ContributeButton variant="full" />
                </View>
              </View>
            </View>

            {/* Logout */}
            <View className="px-8 mb-10">
              <Pressable
                onPress={handleLogout}
                className="w-full bg-[#fef2f2] py-5 rounded-[32px] flex-row items-center justify-center gap-3 active:opacity-90"
                style={{ borderWidth: 2, borderColor: "#fee2e2" }}
              >
                <Icon name="logout" size={20} color="#dc2626" />
                <Text className="font-display text-[15px] text-[#dc2626]">Logout Account</Text>
              </Pressable>
            </View>
          </ScrollView>
        )}

        {/* Toast */}
        {toast.show && (
          <MotiView
            from={{ opacity: 0, translateY: 50, scale: 0.95 }}
            animate={{ opacity: 1, translateY: 0, scale: 1 }}
            className={`absolute self-center bottom-28 px-6 py-3 rounded-2xl border flex-row items-center gap-3 ${
              toast.type === "error"
                ? "bg-[#fef2f2] border-[#fee2e2]"
                : "bg-white border-[#f1f5f9]"
            }`}
            style={{
              maxWidth: "90%",
              shadowColor: "#0f172a",
              shadowOpacity: 0.15,
              shadowRadius: 30,
              shadowOffset: { width: 0, height: 10 },
              elevation: 8,
            }}
          >
            <Icon
              name={toast.type === "error" ? "error" : "check_circle"}
              size={20}
              color={toast.type === "error" ? "#dc2626" : "#1a73e8"}
            />
            <Text
              className={`font-sans-bold text-[14px] ${
                toast.type === "error" ? "text-[#b91c1c]" : "text-[#1e293b]"
              }`}
            >
              {toast.message}
            </Text>
          </MotiView>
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
            className="flex-1 justify-end"
            style={{ backgroundColor: "rgba(15,23,42,0.4)" }}
          >
            <Pressable
              onPress={(e) => e.stopPropagation?.()}
              className="rounded-t-[40px] bg-white px-8 pb-12 pt-6"
              style={{
                shadowColor: "#0f172a",
                shadowOpacity: 0.1,
                shadowRadius: 30,
                shadowOffset: { width: 0, height: -10 },
                elevation: 12,
              }}
            >
              {/* Drag handle */}
              <Pressable onPress={() => setIsEditInfoOpen(false)} className="mb-8 items-center">
                <View className="h-1.5 w-12 rounded-full bg-[#e2e8f0]" />
              </Pressable>

              <Text className="mb-2 font-display text-[24px] text-[#0f172a]">Edit Info</Text>
              <Text className="mb-8 font-sans-medium text-[14px] text-[#64748b]">
                Update your name, mobile number and birthday below.
              </Text>

              <View className="gap-6">
                <View className="gap-2">
                  <Text className="ml-1 font-display text-[12px] uppercase tracking-widest text-[#94a3b8]">
                    Full Name
                  </Text>
                  <TextInput
                    value={editName}
                    onChangeText={setEditName}
                    placeholder="Enter your name"
                    placeholderTextColor="#94a3b8"
                    className="rounded-xl bg-[#f8fafc] px-6 py-4 font-sans-bold text-[16px] text-[#0f172a]"
                  />
                </View>

                <View className="gap-2">
                  <Text className="ml-1 font-display text-[12px] uppercase tracking-widest text-[#94a3b8]">
                    Mobile Phone
                  </Text>
                  <TextInput
                    value={editMobile}
                    onChangeText={setEditMobile}
                    placeholder="+1 (555) 000-0000"
                    placeholderTextColor="#94a3b8"
                    keyboardType="phone-pad"
                    className="rounded-xl bg-[#f8fafc] px-6 py-4 font-sans-bold text-[16px] text-[#0f172a]"
                  />
                </View>

                <View className="gap-2">
                  <Text className="ml-1 font-display text-[12px] uppercase tracking-widest text-[#94a3b8]">
                    Birthday
                  </Text>
                  <TextInput
                    value={editDob}
                    onChangeText={setEditDob}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#94a3b8"
                    keyboardType="numbers-and-punctuation"
                    maxLength={10}
                    className="rounded-xl bg-[#f8fafc] px-6 py-4 font-sans-bold text-[16px] text-[#0f172a]"
                  />
                </View>

                <View className="flex-row gap-4 pt-4">
                  <Pressable
                    onPress={() => setIsEditInfoOpen(false)}
                    className="flex-1 flex-row items-center justify-center gap-2 rounded-full bg-[#f1f5f9] py-4 active:opacity-90"
                  >
                    <Icon name="close" size={20} color="#64748b" />
                    <Text className="font-display text-[14px] text-[#64748b]">Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={submitEditInfo}
                    disabled={editDisabled}
                    className="flex-row items-center justify-center gap-2 rounded-full bg-[#1a73e8] py-4 active:opacity-90"
                    style={{ flex: 2, opacity: editDisabled ? 0.5 : 1 }}
                  >
                    <Icon name="check" size={20} color="#ffffff" />
                    <Text className="font-display text-[14px] text-white">Save Changes</Text>
                  </Pressable>
                </View>
              </View>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Add Mentor Modal */}
        <Modal visible={isAddMentorOpen} transparent animationType="slide" onRequestClose={closeAddMentor}>
          <Pressable onPress={closeAddMentor} className="flex-1 justify-end" style={{ backgroundColor: "rgba(15,23,42,0.4)" }}>
            <Pressable onPress={() => {}} className="rounded-t-[40px] bg-white px-8 pb-10 pt-6" style={{ maxHeight: "80%" }}>
              <Text className="mb-2 font-display text-[24px] text-[#0f172a]">Add Mentor</Text>
              <Text className="mb-6 font-sans-medium text-[14px] text-[#64748b]">Search for a counsellor by name or email.</Text>
              <TextInput
                value={mentorQuery}
                onChangeText={handleMentorQueryChange}
                placeholder="Search counsellor..."
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                className="rounded-xl bg-[#f8fafc] px-6 py-4 font-sans-bold text-[16px] text-[#0f172a]"
              />
              {isSearching && <ActivityIndicator size="small" color={COLORS.primary} style={{ marginTop: 12 }} />}
              <ScrollView style={{ maxHeight: 220, marginTop: 8 }} keyboardShouldPersistTaps="handled">
                {counselors.map((c, i) => (
                  <Pressable
                    key={c.user_id ?? i}
                    onPress={() => {
                      setSelectedCounselor(c);
                      setMentorQuery(c.name || c.email);
                      setCounselors([]);
                    }}
                    className="py-3 active:opacity-70"
                    style={{ borderBottomWidth: 1, borderBottomColor: "#f1f5f9" }}
                  >
                    <Text className="font-sans-bold text-[15px] text-[#1e293b]">{c.name}</Text>
                    {!!c.email && <Text className="font-sans-medium text-[12px] text-[#94a3b8]">{c.email}</Text>}
                  </Pressable>
                ))}
              </ScrollView>
              <View className="flex-row gap-4 pt-6">
                <Pressable onPress={closeAddMentor} className="flex-1 items-center rounded-full bg-[#f1f5f9] py-4 active:opacity-90">
                  <Text className="font-display text-[14px] text-[#64748b]">Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleAddMentor}
                  disabled={!selectedCounselor}
                  className="items-center rounded-full bg-[#1a73e8] py-4 active:opacity-90"
                  style={{ flex: 2, opacity: selectedCounselor ? 1 : 0.5 }}
                >
                  <Text className="font-display text-[14px] text-white">Add Mentor</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Remove Mentor Confirm */}
        <Modal visible={!!mentorToRemove} transparent animationType="fade" onRequestClose={() => setMentorToRemove(null)}>
          <Pressable onPress={() => setMentorToRemove(null)} className="flex-1 items-center justify-center px-6" style={{ backgroundColor: "rgba(15,23,42,0.6)" }}>
            <Pressable onPress={() => {}} className="w-full rounded-3xl bg-white p-6" style={{ maxWidth: 380 }}>
              <Text className="mb-2 text-center font-display text-[20px] text-[#0f172a]">Remove Mentor?</Text>
              <Text className="mb-6 text-center font-sans-medium text-[14px] text-[#64748b]">
                Are you sure you want to remove {mentorToRemove?.name || "this mentor"}?
              </Text>
              <Pressable onPress={confirmRemoveMentor} className="mb-3 items-center rounded-2xl bg-[#ef4444] py-3.5 active:opacity-90">
                <Text className="font-sans-bold text-white">Yes, Remove</Text>
              </Pressable>
              <Pressable onPress={() => setMentorToRemove(null)} className="items-center rounded-2xl bg-[#f3f4f6] py-3.5 active:opacity-80">
                <Text className="font-sans-bold" style={{ color: "#374151" }}>Cancel</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>

        <BottomNav role="counsellor" />
      </View>
    </Screen>
  );
}
