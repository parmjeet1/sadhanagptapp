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
  Modal,
} from "react-native";
import { useRouter } from "expo-router";
import { MotiView } from "moti";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import BottomNav from "../../src/components/BottomNav";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
import { getRequest, postRequest } from "../../src/services/api";
import { useUser } from "../../src/hooks/useUser";

const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&h=400&fit=crop";

export default function CounsellorProfile() {
  const router = useRouter();
  const { userDetails, logout } = useUser();

  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  const showToast = (message, type = "success") => {
    const msg = Array.isArray(message) ? message[0] : message;
    setToast({ show: true, message: msg, type });
    setTimeout(() => setToast((prev) => ({ ...prev, show: false })), 4000);
  };

  const [userInfo, setUserInfo] = useState({
    name: "",
    mobile: "",
    email: "",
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

  const [mentors, setMentors] = useState([]);
  const [feedbackText, setFeedbackText] = useState("");
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  const [isEditInfoOpen, setIsEditInfoOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editMobile, setEditMobile] = useState("");

  const openEditInfo = () => {
    setEditName(userInfo.name);
    setEditMobile(userInfo.mobile);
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
          profile_image: profile.profile || DEFAULT_AVATAR,
          reminder_enabled: profile.reminder_enabled === 1 || profile.reminder_enabled === true,
          reminder_days: profile.reminder_days || 3,
        });

        if (Array.isArray(resData.data.mentors)) setMentors(resData.data.mentors);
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
    };

    postRequest("/edit-profile", payload, (response) => {
      const res = response?.data || response;
      if (res && (res.code === 200 || res.status === "success" || res.status === 1)) {
        showToast(res.message || "CounsellorProfile updated successfully!");
        fetchCounsellorProfile();
      } else {
        showToast(res.message || "Failed to update profile", "error");
      }
    });
  };

  const submitEditInfo = () => {
    if (editName.trim() && editMobile.trim()) {
      handleSaveInfo({ name: editName, mobile: editMobile });
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/");
  };

  return (
    <Screen>
      <View className="flex-1 bg-background">
        {/* Top App Bar */}
        <View className="flex-row items-center justify-between px-6 py-4 border-b border-hairline bg-surface">
          <View className="flex-row items-center gap-2">
            <Icon name="person" size={22} color={COLORS.primary} />
            <Text className="font-headline-md text-headline-md-mobile text-tertiary">
              SadhanaGPT
            </Text>
          </View>
          <Text className="font-label-md text-label-sm text-outline uppercase tracking-widest">
            Profile
          </Text>
        </View>

        {isLoading ? (
          <View className="flex-1 items-center justify-center gap-3">
            <ActivityIndicator size="large" color={COLORS.primaryContainer} />
            <Text className="font-body-md text-outline">Loading profile...</Text>
          </View>
        ) : (
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 24, paddingBottom: 112 }}
            keyboardShouldPersistTaps="handled"
          >
            {/* Profile Identity */}
            <View className="items-center gap-4 pt-2 mb-8">
              <View
                className="w-32 h-32 rounded-full overflow-hidden bg-surface-container-lowest"
                style={{
                  borderWidth: 4,
                  borderColor: COLORS.hairline,
                  shadowColor: "#2a1e16",
                  shadowOpacity: 0.15,
                  shadowRadius: 30,
                  shadowOffset: { width: 0, height: 10 },
                  elevation: 6,
                }}
              >
                <Image
                  source={{ uri: userInfo.profile_image || DEFAULT_AVATAR }}
                  style={{ width: "100%", height: "100%" }}
                  resizeMode="cover"
                />
              </View>
              <View className="items-center">
                <Text className="font-display text-headline-lg-mobile text-tertiary">
                  {userInfo.name}
                </Text>
                <Text className="font-label-md text-label-md text-outline uppercase tracking-widest mt-1">
                  Counsellor
                </Text>
              </View>
            </View>

            {/* Personal Info */}
            <View className="gap-4 mb-8">
              <View className="flex-row items-center justify-between px-1">
                <Text className="font-label-sm text-label-sm text-outline uppercase tracking-widest">
                  Personal Info
                </Text>
                <Pressable onPress={openEditInfo} className="active:opacity-70">
                  <Text className="font-label-md text-label-sm font-semibold text-primary">
                    Edit
                  </Text>
                </Pressable>
              </View>
              <View
                className="bg-surface-container-lowest border border-hairline rounded-2xl p-6 gap-4"
                style={{
                  shadowColor: "#2a1e16",
                  shadowOpacity: 0.05,
                  shadowRadius: 30,
                  shadowOffset: { width: 0, height: 10 },
                  elevation: 4,
                }}
              >
                <View className="flex-row items-center gap-4">
                  <View className="w-11 h-11 rounded-full bg-secondary-fixed items-center justify-center">
                    <Icon name="mail" size={22} color={COLORS.primary} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-label-sm text-label-sm text-outline uppercase tracking-widest">
                      Email Address
                    </Text>
                    <Text
                      className="font-body-md text-body-md text-on-surface"
                      numberOfLines={1}
                    >
                      {userInfo.email}
                    </Text>
                  </View>
                </View>

                <View className="w-full h-px bg-hairline" />

                <View className="flex-row items-center gap-4">
                  <View className="w-11 h-11 rounded-full bg-primary-fixed items-center justify-center">
                    <Icon name="call" size={22} color={COLORS.primary} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-label-sm text-label-sm text-outline uppercase tracking-widest">
                      Phone Number
                    </Text>
                    <Text className="font-body-md text-body-md text-on-surface">
                      {userInfo.mobile}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* My Mentors */}
            <View className="gap-4 mb-8">
              <View className="flex-row items-center justify-between px-1">
                <Text className="font-label-sm text-label-sm text-outline uppercase tracking-widest">
                  My Mentors
                </Text>
                <Pressable
                  className="w-9 h-9 rounded-full bg-primary-container items-center justify-center active:opacity-90"
                  style={{
                    shadowColor: "#f58220",
                    shadowOpacity: 0.3,
                    shadowRadius: 16,
                    shadowOffset: { width: 0, height: 6 },
                    elevation: 4,
                  }}
                >
                  <Icon name="add" size={20} color={COLORS.white} />
                </Pressable>
              </View>
              <View
                className="bg-surface-container-lowest border border-hairline rounded-2xl p-6"
                style={{
                  shadowColor: "#2a1e16",
                  shadowOpacity: 0.05,
                  shadowRadius: 30,
                  shadowOffset: { width: 0, height: 10 },
                  elevation: 4,
                }}
              >
                {mentors.length === 0 ? (
                  <Text className="font-body-md text-body-md text-outline text-center py-2">
                    No mentors added yet.
                  </Text>
                ) : (
                  mentors.map((mentor, idx) => (
                    <MotiView
                      key={mentor.name ?? idx}
                      from={{ opacity: 0, translateX: -20 }}
                      animate={{ opacity: 1, translateX: 0 }}
                      transition={{ delay: idx * 100 }}
                      className="flex-row items-center gap-4 py-2"
                    >
                      <View className="w-12 h-12 rounded-full overflow-hidden border border-hairline">
                        <Image
                          source={{
                            uri:
                              mentor.avatar ||
                              mentor.profile_image ||
                              `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                mentor.name || "Mentor"
                              )}&background=f58220&color=fff`,
                          }}
                          style={{ width: "100%", height: "100%" }}
                          resizeMode="cover"
                        />
                      </View>
                      <View
                        className={`flex-1 pb-2 ${
                          idx < mentors.length - 1 ? "border-b border-hairline" : ""
                        }`}
                      >
                        <Text
                          className="font-sans-bold text-body-md text-on-surface"
                          numberOfLines={1}
                        >
                          {mentor.name}
                        </Text>
                        <Text className="font-label-sm text-label-sm text-outline" numberOfLines={1}>
                          {mentor.temple}
                        </Text>
                      </View>
                      <Icon name="chevron_right" size={22} color={COLORS.outline} />
                    </MotiView>
                  ))
                )}
              </View>
            </View>

            {/* Daily Reminders */}
            <View className="gap-4 mb-8">
              <Text className="font-label-sm text-label-sm text-outline uppercase tracking-widest px-1">
                Daily Reminders
              </Text>
              <View
                className="bg-surface-container-lowest border border-hairline rounded-2xl p-6 gap-6"
                style={{
                  shadowColor: "#2a1e16",
                  shadowOpacity: 0.05,
                  shadowRadius: 30,
                  shadowOffset: { width: 0, height: 10 },
                  elevation: 4,
                }}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-4">
                    <Text className="font-sans-bold text-body-md text-on-surface">
                      Activity Reminders
                    </Text>
                    <Text className="font-label-sm text-label-sm text-outline mt-1">
                      Get notified if you miss your Sadhana activities
                    </Text>
                  </View>
                  <Switch
                    value={!!userInfo.reminder_enabled}
                    disabled={isSavingPreferences}
                    onValueChange={(newEnabled) =>
                      handleSavePreferences(newEnabled, userInfo.reminder_days || 3)
                    }
                    trackColor={{ false: COLORS.surfaceVariant, true: COLORS.primaryContainer }}
                    thumbColor={COLORS.white}
                    ios_backgroundColor={COLORS.surfaceVariant}
                  />
                </View>

                {userInfo.reminder_enabled && (
                  <MotiView
                    from={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    <View className="h-px bg-hairline w-full mb-6" />
                    <View className="flex-row items-center justify-between">
                      <Text className="font-body-md text-body-md text-on-surface-variant pr-4 flex-1">
                        Remind me after missing
                      </Text>
                      <View className="flex-row items-center gap-3">
                        <View className="flex-row items-center rounded-xl border border-hairline overflow-hidden">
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
                            <Icon name="remove" size={20} color={COLORS.primary} />
                          </Pressable>
                          <View className="w-12 items-center justify-center">
                            <Text className="font-headline-md text-headline-md text-primary text-center">
                              {userInfo.reminder_days}
                            </Text>
                          </View>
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
                            <Icon name="add" size={20} color={COLORS.primary} />
                          </Pressable>
                        </View>
                        <Text className="font-label-sm text-label-sm text-outline">days</Text>
                      </View>
                    </View>
                  </MotiView>
                )}
              </View>
            </View>

            {/* Share Feedback */}
            <View className="gap-4 mb-8">
              <Text className="font-label-sm text-label-sm text-outline uppercase tracking-widest px-1">
                Share Feedback
              </Text>
              <View
                className="bg-surface-container-lowest border border-hairline rounded-2xl p-6 gap-4"
                style={{
                  shadowColor: "#2a1e16",
                  shadowOpacity: 0.05,
                  shadowRadius: 30,
                  shadowOffset: { width: 0, height: 10 },
                  elevation: 4,
                }}
              >
                <TextInput
                  value={feedbackText}
                  onChangeText={setFeedbackText}
                  placeholder="How can we help your spiritual practice?"
                  placeholderTextColor={COLORS.outlineVariant}
                  multiline
                  textAlignVertical="top"
                  className="w-full bg-surface-container-low border border-hairline text-on-surface font-body-md text-body-md rounded-xl p-4"
                  style={{ height: 96 }}
                />
                <Pressable
                  onPress={handlePostFeedback}
                  disabled={isSubmittingFeedback || !feedbackText.trim()}
                  className="active:opacity-90"
                  style={{ opacity: isSubmittingFeedback || !feedbackText.trim() ? 0.5 : 1 }}
                >
                  <LinearGradient
                    colors={SAFFRON_GRADIENT}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      borderRadius: 999,
                      paddingVertical: 12,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name="send" size={20} color={COLORS.white} />
                    <Text
                      className="font-label-md text-label-md ml-2"
                      style={{ color: COLORS.white }}
                    >
                      {isSubmittingFeedback ? "Posting..." : "Submit Feedback"}
                    </Text>
                  </LinearGradient>
                </Pressable>
              </View>
            </View>

            {/* Logout */}
            <View>
              <Pressable
                onPress={handleLogout}
                className="w-full py-4 rounded-full bg-error-container flex-row items-center justify-center gap-2 active:opacity-90"
              >
                <Icon name="logout" size={20} color={COLORS.onErrorContainer} />
                <Text className="font-label-md text-label-md text-on-error-container">
                  Logout Account
                </Text>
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
                ? "bg-error-container border-error-container"
                : "bg-surface-container-lowest border-hairline"
            }`}
            style={{
              maxWidth: "90%",
              shadowColor: "#2a1e16",
              shadowOpacity: 0.15,
              shadowRadius: 30,
              shadowOffset: { width: 0, height: 10 },
              elevation: 8,
            }}
          >
            <Icon
              name={toast.type === "error" ? "error" : "check_circle"}
              size={20}
              color={toast.type === "error" ? COLORS.onErrorContainer : COLORS.primary}
            />
            <Text
              className={`font-label-md text-label-sm ${
                toast.type === "error" ? "text-on-error-container" : "text-primary"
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
            className="flex-1 justify-end bg-inverse-surface/40"
          >
            <Pressable
              onPress={(e) => e.stopPropagation()}
              className="rounded-t-2xl border border-hairline bg-surface-container-lowest px-8 pb-12 pt-6"
              style={{
                shadowColor: "#2a1e16",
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
                Update your name and mobile number below.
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
                    disabled={!editName.trim() || !editMobile.trim()}
                    className="active:opacity-90"
                    style={{ flex: 2, opacity: !editName.trim() || !editMobile.trim() ? 0.5 : 1 }}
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

        <BottomNav role="counsellor" />
      </View>
    </Screen>
  );
}
