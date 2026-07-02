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
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
import { getRequest, postRequest } from "../../src/services/api";
import { processResponse } from "../../src/utils/apiUtils";
import { useUser } from "../../src/hooks/useUser";

const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&h=400&fit=crop";

export default function Profile() {
  const router = useRouter();
  const { userDetails, logout } = useUser();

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

  const openEditInfo = () => {
    setEditName(userInfo.name);
    setEditMobile(userInfo.mobile);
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
          profile_image: dataObj.user.profile || DEFAULT_AVATAR,
          reminder_enabled:
            dataObj.user.reminder_enabled === 1 || dataObj.user.reminder_enabled === true,
          reminder_days: dataObj.user.reminder_days || 3,
        });
      }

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
      {/* Top App Bar */}
      <View className="flex-row items-center justify-between border-b border-hairline bg-surface px-4 py-2">
        <View className="flex-row items-center gap-2">
          <Icon name="arrow_back" size={24} color={COLORS.primary} />
          <Text className="font-headline-md text-headline-md text-tertiary">SadhanaGPT</Text>
        </View>
        <Icon name="notifications" size={24} color={COLORS.primary} />
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center gap-3">
          <ActivityIndicator color={COLORS.primaryContainer} size="large" />
          <Text className="font-body-md text-outline">Loading profile...</Text>
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 pt-8 pb-28"
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Profile Section */}
          <View className="items-center">
            <View
              className="h-32 w-32 items-center justify-center overflow-hidden rounded-full border-4 border-secondary-container bg-surface-container-lowest"
              style={{
                shadowColor: "#2a1e16",
                shadowOpacity: 0.15,
                shadowRadius: 30,
                shadowOffset: { width: 0, height: 10 },
                elevation: 6,
              }}
            >
              <Image
                source={{ uri: userInfo.profile_image || DEFAULT_AVATAR }}
                className="h-full w-full"
                resizeMode="cover"
              />
            </View>
            <View className="mt-4 items-center">
              <Text className="font-display text-headline-lg text-tertiary">{userInfo.name}</Text>
              <Text className="mt-1 font-label-md text-label-md uppercase tracking-widest text-outline">
                Nitya-Sadhaka
              </Text>
            </View>
          </View>

          {/* Personal Info Card */}
          <Card>
            <View className="flex-row items-center justify-between">
              <Text className="font-label-sm text-label-sm uppercase tracking-widest text-outline">
                Personal Info
              </Text>
              <Pressable onPress={openEditInfo} className="active:opacity-70">
                <Text className="font-label-sm text-label-sm uppercase tracking-widest text-primary">
                  Edit
                </Text>
              </Pressable>
            </View>
            <View className="mt-4 gap-4">
              <InfoRow icon="mail" label="Email Address" value={userInfo.email} chip="bg-secondary-fixed" />
              <InfoRow icon="call" label="Phone Number" value={userInfo.mobile} chip="bg-primary-fixed" />
            </View>
          </Card>

          {/* My Mentors Card */}
          <Card>
            <View className="flex-row items-center justify-between">
              <Text className="font-label-sm text-label-sm uppercase tracking-widest text-outline">
                My Mentors
              </Text>
              <Pressable
                onPress={openAddMentorPrompt}
                className="h-8 w-8 items-center justify-center rounded-full bg-primary-container active:opacity-90"
                style={{
                  shadowColor: "#2a1e16",
                  shadowOpacity: 0.15,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 3 },
                  elevation: 3,
                }}
              >
                <Icon name="add" size={20} color={COLORS.white} />
              </Pressable>
            </View>
            <View className="mt-6 gap-4">
              {mentors.map((mentor, idx) => (
                <View
                  key={`${mentor.name}-${idx}`}
                  className="flex-row items-center gap-4"
                >
                  <View className="h-12 w-12 overflow-hidden rounded-full border border-hairline">
                    <Image
                      source={{
                        uri:
                          mentor.avatar ||
                          mentor.profile_image ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(mentor.name || "")}&background=f58220&color=fff`,
                      }}
                      className="h-full w-full"
                      resizeMode="cover"
                    />
                  </View>
                  <View
                    className={`flex-1 pb-2 ${idx < mentors.length - 1 ? "border-b border-hairline" : ""}`}
                  >
                    <Text className="font-sans-bold text-body-md text-on-surface">{mentor.name}</Text>
                    <Text className="font-body-md text-label-sm text-outline">{mentor.temple}</Text>
                  </View>
                  <Icon name="chevron_right" size={22} color={COLORS.outline} />
                </View>
              ))}
            </View>
          </Card>

          {/* Daily Reminders Card */}
          <Card>
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-4">
                <Text className="font-label-sm text-label-sm uppercase tracking-widest text-outline">
                  Daily Reminders
                </Text>
                <Text className="mt-1 font-body-md text-label-sm text-outline">
                  Get notified if you miss your Sadhana activities
                </Text>
              </View>
              <Switch
                value={!!userInfo.reminder_enabled}
                onValueChange={(newEnabled) =>
                  handleSavePreferences(newEnabled, userInfo.reminder_days || 3)
                }
                disabled={isSavingPreferences}
                trackColor={{ false: COLORS.surfaceVariant, true: COLORS.primaryContainer }}
                thumbColor={COLORS.white}
              />
            </View>

            {userInfo.reminder_enabled && (
              <View className="mt-6 gap-3">
                <Text className="font-body-md text-body-md text-on-surface-variant">
                  Remind me to log my Sadhana for the past:
                </Text>
                <View className="flex-row items-center gap-6">
                  <Pressable
                    onPress={() =>
                      userInfo.reminder_days > 1 &&
                      handleSavePreferences(userInfo.reminder_enabled, userInfo.reminder_days - 1)
                    }
                    className="h-10 w-10 items-center justify-center rounded-lg border border-hairline active:opacity-70"
                  >
                    <Icon name="remove" size={22} color={COLORS.primary} />
                  </Pressable>
                  <View className="min-w-[60px] items-center">
                    <Text className="font-display text-headline-md text-primary">
                      {userInfo.reminder_days}
                    </Text>
                    <Text className="font-body-md text-label-sm text-outline">Days</Text>
                  </View>
                  <Pressable
                    onPress={() =>
                      userInfo.reminder_days < 10 &&
                      handleSavePreferences(!!userInfo.reminder_enabled, userInfo.reminder_days + 1)
                    }
                    className="h-10 w-10 items-center justify-center rounded-lg border border-hairline active:opacity-70"
                  >
                    <Icon name="add" size={22} color={COLORS.primary} />
                  </Pressable>
                </View>
              </View>
            )}
          </Card>

          {/* Share Feedback Card */}
          <Card>
            <Text className="font-label-sm text-label-sm uppercase tracking-widest text-outline">
              Share Feedback
            </Text>
            <View className="mt-4 gap-4">
              <TextInput
                value={feedbackText}
                onChangeText={setFeedbackText}
                placeholder="How can we help your spiritual practice?"
                placeholderTextColor={COLORS.outlineVariant}
                multiline
                textAlignVertical="top"
                className="h-24 rounded-xl border border-hairline bg-surface-container-low p-4 font-body-md text-body-md text-on-surface"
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
                    height: 48,
                    borderRadius: 999,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text className="font-label-md text-label-md" style={{ color: "#fff" }}>
                    {isSubmittingFeedback ? "Submitting..." : "Submit Feedback"}
                  </Text>
                </LinearGradient>
              </Pressable>
            </View>
          </Card>

          {/* Logout Button */}
          <Pressable
            onPress={handleLogout}
            className="mt-10 flex-row items-center justify-center gap-2 rounded-full border border-tertiary/20 bg-error-container py-4 active:opacity-90"
          >
            <Icon name="logout" size={20} color={COLORS.onErrorContainer} />
            <Text className="font-label-md text-label-md" style={{ color: COLORS.onErrorContainer }}>
              LOG OUT
            </Text>
          </Pressable>
        </ScrollView>
      )}

      {/* Toast Notification */}
      {banner && (
        <View
          className={`absolute bottom-28 left-6 right-6 flex-row items-center justify-center gap-3 rounded-2xl border px-6 py-3 ${
            banner.type === "error"
              ? "border-tertiary/20 bg-error-container"
              : "border-hairline bg-surface-container-lowest"
          }`}
          style={{
            shadowColor: "#2a1e16",
            shadowOpacity: 0.15,
            shadowRadius: 20,
            shadowOffset: { width: 0, height: 8 },
            elevation: 8,
          }}
        >
          <Icon
            name={banner.type === "error" ? "error" : "check_circle"}
            size={20}
            color={banner.type === "error" ? COLORS.onErrorContainer : COLORS.primary}
          />
          <Text
            className="font-label-md text-label-md"
            style={{ color: banner.type === "error" ? COLORS.onErrorContainer : COLORS.primary }}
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

      <BottomNav role="student" />
    </Screen>
  );
}

function Card({ children }) {
  return (
    <View
      className="mt-10 rounded-2xl border border-hairline bg-surface-container-lowest p-6"
      style={{
        shadowColor: "#2a1e16",
        shadowOpacity: 0.05,
        shadowRadius: 30,
        shadowOffset: { width: 0, height: 10 },
        elevation: 4,
      }}
    >
      {children}
    </View>
  );
}

function InfoRow({ icon, label, value, chip }) {
  return (
    <View className="flex-row items-center gap-4">
      <View className={`h-10 w-10 items-center justify-center rounded-full ${chip}`}>
        <Icon name={icon} size={20} color={COLORS.primary} />
      </View>
      <View className="flex-1">
        <Text className="font-body-md text-label-sm text-outline">{label}</Text>
        <Text className="font-body-md text-body-md text-on-surface">{value}</Text>
      </View>
    </View>
  );
}
