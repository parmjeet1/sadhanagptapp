import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { MotiView } from "moti";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
import { getRequest, postRequest } from "../../src/services/api";
import { processResponse } from "../../src/utils/apiUtils";
import { getUserDetails, setUserDetails, getItem } from "../../src/lib/storage";
import { useUser } from "../../src/hooks/useUser";

export default function OnboardingStepTwo() {
  const router = useRouter();
  const { userDetails: ctxUser } = useUser();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    mobile: "",
    dob: "",
    counselorEmail: "",
  });

  const [counselors, setCounselors] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCounselor, setSelectedCounselor] = useState(null);
  const [userDetails, setLocalUserDetails] = useState(null);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [counselorEmailError, setCounselorEmailError] = useState("");
  const [referredCounsellorId, setReferredCounsellorId] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast((prev) => ({ ...prev, show: false })), 4000);
  };

  // Load stored user details + referred counsellor id (replaces localStorage + URL params).
  useEffect(() => {
    (async () => {
      const stored = await getUserDetails();
      const initialDetails = stored && Object.keys(stored).length ? stored : ctxUser;
      setLocalUserDetails(initialDetails);

      const refId = await getItem("referred_counsellor_id");
      setReferredCounsellorId(refId);

      if (initialDetails) {
        setFormData((prev) => ({
          ...prev,
          name: initialDetails.name || prev.name,
          email: initialDetails.email || prev.email,
        }));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch counselor list based on search text
  const fetchCounselors = async (searchText) => {
    if (!searchText || searchText.length < 2) {
      setCounselors([]);
      return;
    }

    setIsSearching(true);
    getRequest(`/counsellor-list`, { search_text: searchText }, (response) => {
      const res = response.data;

      // Handle the specific format: { data: [...], message: [...] }
      if (res && res.data && Array.isArray(res.data)) {
        setCounselors(res.data);
      } else if (Array.isArray(res)) {
        setCounselors(res);
      } else {
        setCounselors([]);
      }
      setIsSearching(false);
    });
  };

  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleFieldChange = (name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (name === "counselorEmail") {
      // Always clear error while user is actively typing/searching
      setCounselorEmailError("");
      fetchCounselors(value);
      // Reset selected counselor if user is typing a new search
      if (selectedCounselor) setSelectedCounselor(null);
    }
  };

  const handleSelectCounselor = (counselor) => {
    setSelectedCounselor(counselor);
    setCounselorEmailError(""); // Clear any error when a counsellor is picked from search
    setFormData((prev) => ({ ...prev, counselorEmail: counselor.email || counselor.name }));
    setCounselors([]);
  };

  const handleContinue = async () => {
    const referred_counsellor_id = referredCounsellorId;

    // Validate counsellor field before submitting
    const counselorVal = formData.counselorEmail.trim();
    if (!referred_counsellor_id && counselorVal && !selectedCounselor && !isValidEmail(counselorVal)) {
      setCounselorEmailError(
        "Please enter a valid email address or select a counsellor from the search results."
      );
      showToast("Invalid counsellor input. Please enter an email or pick from search.", "error");
      return;
    }
    const userRole = userDetails?.user_type || "student";

    // Construct the payload — if no counsellor selected, send the raw email for backend to auto-create
    const finalData = {
      counsellor_id: referred_counsellor_id
        ? referred_counsellor_id
        : selectedCounselor
        ? selectedCounselor.user_id
        : null,
      new_counsellor_email:
        !selectedCounselor && formData.counselorEmail ? formData.counselorEmail.trim() : null,
      name: formData.name,
      email: formData.email,
      mobile: formData.mobile,
      birthday: formData.birthday,
      user_type: userRole,
      device_name: "Web Browser",
      added_from: "Web App",
      google_id: userDetails?.google_id,
      profile: userDetails?.picture || null, // profile refers to picture URL
    };

    console.log("Final Onboarding Data Payload:", finalData);

    postRequest("/on-boarding", finalData, async (response) => {
      const { message, type } = processResponse(response.data);
      const res = response.data;
      const resData = res.data || res;

      if (type === "success") {
        // Update storage with the latest tokens and user info from server
        if (resData) {
          const existingDetails = await getUserDetails();
          const updatedDetails = {
            ...existingDetails,
            ...resData,
          };
          await setUserDetails(updatedDetails);
          setLocalUserDetails(resData);
        }

        showToast(message, "success");
        router.push("/student/dashboard");
      } else {
        showToast(message, type);
        console.error("Failed to complete onboarding:", message);
      }
    });
  };

  // Build initials for counsellor avatar circle
  const getInitials = (name) => {
    if (!name) return "?";
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("");
  };

  const showSelectedIndicator =
    !counselorEmailError &&
    (selectedCounselor || (!selectedCounselor && isValidEmail(formData.counselorEmail)));

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Sticky Top Header */}
        <View className="border-b border-hairline bg-surface px-6 py-4">
          <View className="mb-4 flex-row items-center justify-between">
            <Pressable
              onPress={() => router.back()}
              className="h-10 w-10 items-start justify-center active:opacity-80"
            >
              <Icon name="arrow_back" size={24} color={COLORS.onSurfaceVariant} />
            </Pressable>
            <Text className="font-label-md text-label-sm uppercase text-outline" style={{ letterSpacing: 2 }}>
              Step 2 of 3
            </Text>
            <View className="w-10" />
          </View>

          {/* Progress Bar */}
          <View className="flex-row gap-2 px-1" style={{ height: 4 }}>
            <LinearGradient
              colors={SAFFRON_GRADIENT}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ flex: 1, borderRadius: 999 }}
            />
            <LinearGradient
              colors={SAFFRON_GRADIENT}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ flex: 1, borderRadius: 999 }}
            />
            <View className="flex-1 rounded-full bg-surface-variant" />
          </View>
        </View>

        {/* Scrollable Content */}
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 32, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Hero Section */}
          <View className="mb-10">
            <Text className="mb-2 font-display text-headline-lg-mobile text-primary">
              Tell us a bit more
            </Text>
            <Text className="font-body-md text-body-md text-on-surface-variant">
              This personalises your spiritual journey and helps us connect you with the right community.
            </Text>
          </View>

          {/* Form Section */}
          <View style={{ gap: 24 }}>
            {/* Name Input */}
            <View style={{ gap: 6 }}>
              <Text className="ml-1 font-label-sm text-label-sm text-outline">Full Name</Text>
              <TextInput
                value={formData.name}
                onChangeText={(v) => handleFieldChange("name", v)}
                placeholder="Arjuna Pandava"
                placeholderTextColor={COLORS.outlineVariant}
                className="rounded-xl border border-hairline bg-surface-container-low px-4 py-3.5 font-body-md text-body-md text-on-surface"
              />
            </View>

            {/* Email Input */}
            <View style={{ gap: 6 }}>
              <Text className="ml-1 font-label-sm text-label-sm text-outline">Email Address</Text>
              <TextInput
                value={formData.email}
                onChangeText={(v) => handleFieldChange("email", v)}
                placeholder="devotee@sadhana.com"
                placeholderTextColor={COLORS.outlineVariant}
                autoCapitalize="none"
                keyboardType="email-address"
                className="rounded-xl border border-hairline bg-surface-container-low px-4 py-3.5 font-body-md text-body-md text-on-surface"
              />
            </View>

            {/* Mobile + Date of Birth */}
            <View className="flex-row" style={{ gap: 16 }}>
              <View className="flex-1" style={{ gap: 6 }}>
                <Text className="ml-1 font-label-sm text-label-sm text-outline">Mobile</Text>
                <TextInput
                  value={formData.mobile}
                  onChangeText={(v) => handleFieldChange("mobile", v)}
                  placeholder="+91 00000 00000"
                  placeholderTextColor={COLORS.outlineVariant}
                  keyboardType="phone-pad"
                  className="rounded-xl border border-hairline bg-surface-container-low px-4 py-3.5 font-body-md text-body-md text-on-surface"
                />
              </View>
              <View className="flex-1" style={{ gap: 6 }}>
                <Text className="ml-1 font-label-sm text-label-sm text-outline">Date of Birth</Text>
                <TextInput
                  value={formData.birthday}
                  onChangeText={(v) => handleFieldChange("birthday", v)}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.outlineVariant}
                  autoCapitalize="none"
                  className="rounded-xl border border-hairline bg-surface-container-low px-4 py-3.5 font-body-md text-body-md text-on-surface"
                />
              </View>
            </View>

            {/* Lock Info Text */}
            <View className="flex-row items-center px-1" style={{ gap: 8, opacity: 0.7 }}>
              <Icon name="lock" size={16} color={COLORS.outline} />
              <Text className="font-label-sm text-label-sm text-outline">
                Your data is kept sacred and never shared.
              </Text>
            </View>

            {/* Divider */}
            <View className="py-4">
              <View style={{ height: 1, backgroundColor: COLORS.hairline }} />
            </View>

            {/* Counsellor Search Section */}
            {!referredCounsellorId && (
              <View style={{ gap: 16 }}>
                <View style={{ gap: 4 }}>
                  <Text className="font-headline-md text-headline-md text-primary">
                    Find your counsellor
                  </Text>
                  <Text className="font-label-sm text-label-sm text-on-surface-variant">
                    Search by name, temple, or city
                  </Text>
                </View>

                <View className="relative">
                  <View
                    className="absolute z-10"
                    style={{ left: 16, top: 0, bottom: 0, justifyContent: "center" }}
                    pointerEvents="none"
                  >
                    <Icon name="search" size={22} color={COLORS.outline} />
                  </View>
                  <TextInput
                    value={formData.counselorEmail}
                    onChangeText={(v) => handleFieldChange("counselorEmail", v)}
                    placeholder="Search for a guide..."
                    placeholderTextColor={COLORS.outlineVariant}
                    autoCapitalize="none"
                    className={`rounded-xl border bg-surface-container-low py-3.5 font-body-md text-body-md text-on-surface ${
                      counselorEmailError ? "border-error" : "border-hairline"
                    }`}
                    style={{ paddingLeft: 48, paddingRight: 48 }}
                  />
                  {isSearching && (
                    <View
                      className="absolute"
                      style={{ right: 16, top: 0, bottom: 0, justifyContent: "center" }}
                    >
                      <ActivityIndicator size="small" color={COLORS.primaryContainer} />
                    </View>
                  )}

                  {/* Search Results Dropdown */}
                  {counselors.length > 0 && !selectedCounselor && (
                    <View
                      className="mt-2 overflow-hidden rounded-2xl border border-hairline bg-surface-container-low"
                      style={{
                        shadowColor: "#2a1e16",
                        shadowOpacity: 0.12,
                        shadowRadius: 20,
                        shadowOffset: { width: 0, height: 8 },
                        elevation: 6,
                      }}
                    >
                      <ScrollView
                        style={{ maxHeight: 240 }}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={{ padding: 8, gap: 4 }}
                        nestedScrollEnabled
                      >
                        {counselors.map((counselor) => (
                          <Pressable
                            key={counselor.user_id}
                            onPress={() => handleSelectCounselor(counselor)}
                            className="flex-row items-center justify-between rounded-xl p-3 active:bg-surface-container"
                          >
                            <View className="flex-row items-center" style={{ gap: 12 }}>
                              <View className="h-10 w-10 items-center justify-center rounded-full bg-primary-fixed">
                                <Text className="font-sans-bold text-label-md text-on-primary-container">
                                  {getInitials(counselor.name)}
                                </Text>
                              </View>
                              <View>
                                <Text className="font-label-md text-label-md text-on-surface">
                                  {counselor.name}
                                </Text>
                                <Text className="text-outline" style={{ fontSize: 11 }}>
                                  {counselor.email}
                                </Text>
                              </View>
                            </View>
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
                  )}
                </View>

                {/* Inline Error Message */}
                {counselorEmailError ? (
                  <View className="flex-row items-center rounded-xl border border-error-container bg-error-container/30 px-3 py-2" style={{ gap: 8 }}>
                    <Icon name="info" size={18} color={COLORS.tertiary} />
                    <Text className="flex-1 font-label-sm text-label-sm text-tertiary">
                      {counselorEmailError}
                    </Text>
                  </View>
                ) : null}

                {/* Selected / Invited Indicator */}
                {showSelectedIndicator ? (
                  <View
                    className={`flex-row items-center rounded-xl border px-3 py-2.5 ${
                      selectedCounselor
                        ? "border-secondary-fixed-dim bg-secondary-fixed"
                        : "border-hairline bg-surface-container"
                    }`}
                    style={{ gap: 8 }}
                  >
                    <Icon name="check_circle" size={18} color={COLORS.sage} />
                    <Text
                      className={`font-label-md text-label-md ${
                        selectedCounselor ? "text-on-secondary-fixed" : "text-on-surface-variant"
                      }`}
                    >
                      {selectedCounselor ? "Counsellor selected" : "New counsellor will be invited"}
                    </Text>
                    <Pressable
                      onPress={() => {
                        setSelectedCounselor(null);
                        setCounselorEmailError("");
                        setFormData((prev) => ({ ...prev, counselorEmail: "" }));
                      }}
                      className="ml-auto active:opacity-70"
                    >
                      <Icon name="close" size={18} color={COLORS.outline} />
                    </Pressable>
                  </View>
                ) : null}
              </View>
            )}
          </View>
        </ScrollView>

        {/* Sticky Bottom Continue Button */}
        <View className="border-t border-hairline bg-surface px-4 pb-2 pt-4">
          <Pressable onPress={handleContinue} className="active:opacity-90">
            <LinearGradient
              colors={SAFFRON_GRADIENT}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                height: 56,
                borderRadius: 999,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text className="font-label-md text-label-md" style={{ color: "#fff" }}>
                Continue
              </Text>
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Toast Notification */}
      {toast.show && (
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          className="absolute self-center"
          style={{ bottom: 96, left: 0, right: 0, alignItems: "center" }}
          pointerEvents="none"
        >
          <View
            className={`flex-row items-center rounded-2xl border px-6 py-3 ${
              toast.type === "error"
                ? "border-error-container bg-error-container"
                : "border-secondary-fixed-dim bg-secondary-fixed"
            }`}
            style={{ gap: 12 }}
          >
            <Icon
              name={toast.type === "error" ? "error" : "check_circle"}
              size={20}
              color={toast.type === "error" ? COLORS.onErrorContainer : COLORS.secondary}
            />
            <Text
              className="font-label-md text-label-md"
              style={{ color: toast.type === "error" ? COLORS.onErrorContainer : "#281900" }}
            >
              {toast.message}
            </Text>
          </View>
        </MotiView>
      )}
    </Screen>
  );
}
