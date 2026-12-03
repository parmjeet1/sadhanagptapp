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
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MotiView } from "moti";
import Icon from "../../src/components/Icon";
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
  const [focusedField, setFocusedField] = useState(null);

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

  const showSelectedIndicator =
    !counselorEmailError &&
    (selectedCounselor || (!selectedCounselor && isValidEmail(formData.counselorEmail)));

  const canContinue = !!(formData.name.trim() && formData.email.trim());

  // Shared input classes (matches web: border #cbd5e1, focus #1a73e8).
  const inputBase =
    "w-full rounded-2xl border px-5 py-3.5 text-[15px] text-[#0f172a] bg-white";
  const borderFor = (field) =>
    focusedField === field ? "border-[#1a73e8]" : "border-[#cbd5e1]";
  const focusRing = (field) =>
    focusedField === field
      ? {
          shadowColor: "#1a73e8",
          shadowOpacity: 0.25,
          shadowRadius: 3,
          shadowOffset: { width: 0, height: 0 },
          elevation: 2,
        }
      : null;

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Sticky Header: back button + Step 2 of 3 + progress bars */}
        <View className="bg-white px-6 pt-2 pb-2">
          <View className="flex-row items-center justify-center">
            <Pressable
              onPress={() => router.back()}
              className="absolute left-0 -ml-1 h-9 w-9 items-center justify-center rounded-full active:bg-gray-50"
            >
              <Icon name="arrow_back" size={24} color="#0f172a" />
            </Pressable>
            <Text className="text-[14px] font-sans-semibold text-[#475569]">Step 2 of 3</Text>
          </View>

          {/* Progress Bars */}
          <View className="mt-4 flex-row" style={{ gap: 8 }}>
            <View className="flex-1 rounded-full bg-[#1a73e8]" style={{ height: 4 }} />
            <View className="flex-1 rounded-full bg-[#1a73e8]" style={{ height: 4 }} />
            <View className="flex-1 rounded-full bg-[#e2e8f0]" style={{ height: 4 }} />
          </View>
        </View>

        {/* Scrollable Content */}
        <ScrollView
          className="flex-1 bg-white"
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          <Text className="mb-2 text-[28px] font-sans-bold text-[#0f172a]" style={{ letterSpacing: -0.5 }}>
            Tell us a bit more
          </Text>
          <Text className="mb-8 text-[15px] font-sans-medium text-[#64748b]">
            This helps us personalize your journey
          </Text>

          <View style={{ gap: 24 }}>
            {/* Name Input */}
            <View>
              <Text className="mb-2 text-[15px] font-sans-medium text-[#0f172a]">Name</Text>
              <TextInput
                value={formData.name}
                onChangeText={(v) => handleFieldChange("name", v)}
                onFocus={() => setFocusedField("name")}
                onBlur={() => setFocusedField(null)}
                placeholder="Enter your full name"
                placeholderTextColor="#94a3b8"
                className={`${inputBase} ${borderFor("name")}`}
                style={focusRing("name")}
              />
            </View>

            {/* Email Input */}
            <View>
              <Text className="mb-2 text-[15px] font-sans-medium text-[#0f172a]">Email</Text>
              <TextInput
                value={formData.email}
                onChangeText={(v) => handleFieldChange("email", v)}
                onFocus={() => setFocusedField("email")}
                onBlur={() => setFocusedField(null)}
                placeholder="Enter your email address"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                keyboardType="email-address"
                className={`${inputBase} ${borderFor("email")}`}
                style={focusRing("email")}
              />
            </View>

            {/* Mobile Number Input */}
            <View>
              <Text className="mb-2 text-[15px] font-sans-medium text-[#0f172a]">Mobile Number</Text>
              <TextInput
                value={formData.mobile}
                onChangeText={(v) => handleFieldChange("mobile", v)}
                onFocus={() => setFocusedField("mobile")}
                onBlur={() => setFocusedField(null)}
                placeholder="Enter your mobile number, no country co"
                placeholderTextColor="#94a3b8"
                keyboardType="phone-pad"
                className={`${inputBase} ${borderFor("mobile")}`}
                style={focusRing("mobile")}
              />
            </View>

            {/* Lock Info Text */}
            <View className="flex-row items-center" style={{ gap: 8, marginTop: -8 }}>
              <Icon name="lock" size={14} color="#64748b" />
              <Text className="text-[13px] font-sans-medium text-[#64748b]">
                We'll only use this for important updates
              </Text>
            </View>

            {/* Date of Birth Input */}
            <View>
              <Text className="mb-2 text-[15px] font-sans-medium text-[#0f172a]">Date of Birth</Text>
              <TextInput
                value={formData.birthday}
                onChangeText={(v) => handleFieldChange("birthday", v)}
                onFocus={() => setFocusedField("birthday")}
                onBlur={() => setFocusedField(null)}
                placeholder="Select your date of birth"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                className={`${inputBase} ${borderFor("birthday")}`}
                style={focusRing("birthday")}
              />
            </View>

            {/* Divider */}
            <View style={{ height: 1, backgroundColor: "#f1f5f9", marginVertical: 8 }} />

            {/* Counsellor Search Section */}
            {!referredCounsellorId && (
              <View>
                <Text className="mb-2 text-[15px] font-sans-medium text-[#0f172a]">
                  Counsellor
                  <Text className="text-[13px] font-sans text-[#64748b]">
                    {"  "}(search by name or enter email)
                  </Text>
                </Text>

                <View>
                  <View className="relative flex-row items-center">
                    <TextInput
                      value={formData.counselorEmail}
                      onChangeText={(v) => handleFieldChange("counselorEmail", v)}
                      onFocus={() => setFocusedField("counselorEmail")}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Search by name or enter counsellor email"
                      placeholderTextColor="#94a3b8"
                      autoCapitalize="none"
                      className={`w-full rounded-2xl border py-3.5 text-[15px] text-[#0f172a] bg-white ${
                        counselorEmailError
                          ? "border-red-400"
                          : focusedField === "counselorEmail"
                          ? "border-[#1a73e8]"
                          : "border-[#cbd5e1]"
                      }`}
                      style={[
                        { paddingLeft: 20, paddingRight: 48 },
                        counselorEmailError
                          ? {
                              shadowColor: "#f87171",
                              shadowOpacity: 0.25,
                              shadowRadius: 3,
                              shadowOffset: { width: 0, height: 0 },
                              elevation: 2,
                            }
                          : focusRing("counselorEmail"),
                      ]}
                    />
                    <View
                      className="absolute"
                      style={{ right: 16, top: 0, bottom: 0, justifyContent: "center" }}
                      pointerEvents="none"
                    >
                      {isSearching ? (
                        <ActivityIndicator size="small" color="#1a73e8" />
                      ) : (
                        <Icon name="search" size={20} color="#64748b" />
                      )}
                    </View>
                  </View>

                  {/* Search Results Dropdown */}
                  {counselors.length > 0 && !selectedCounselor && (
                    <View
                      className="mt-2 overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white"
                      style={{
                        shadowColor: "#0f172a",
                        shadowOpacity: 0.12,
                        shadowRadius: 20,
                        shadowOffset: { width: 0, height: 8 },
                        elevation: 6,
                      }}
                    >
                      <ScrollView
                        style={{ maxHeight: 220 }}
                        keyboardShouldPersistTaps="handled"
                        nestedScrollEnabled
                      >
                        {counselors.map((counselor, idx) => (
                          <Pressable
                            key={counselor.user_id}
                            onPress={() => handleSelectCounselor(counselor)}
                            className="px-5 py-4 active:bg-gray-50"
                            style={
                              idx !== counselors.length - 1
                                ? { borderBottomWidth: 1, borderBottomColor: "#f1f5f9" }
                                : null
                            }
                          >
                            <Text className="text-[15px] font-sans-bold text-[#0f172a]">
                              {counselor.name}
                            </Text>
                            <Text className="text-[13px] font-sans text-[#64748b]">
                              {counselor.email}
                            </Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
                  )}

                  {/* Inline Error Message */}
                  {counselorEmailError ? (
                    <View
                      className="mt-2 flex-row items-center rounded-lg border border-red-100 bg-red-50 px-3 py-2"
                      style={{ gap: 8 }}
                    >
                      <Icon name="info" size={16} color="#dc2626" />
                      <Text className="flex-1 text-[13px] font-sans text-[#dc2626]">
                        {counselorEmailError}
                      </Text>
                    </View>
                  ) : null}

                  {/* Selected / Invited Indicator */}
                  {showSelectedIndicator ? (
                    <View
                      className={`mt-2 flex-row items-center rounded-lg border px-3 py-2 ${
                        selectedCounselor
                          ? "border-blue-100 bg-blue-50"
                          : "border-green-100 bg-green-50"
                      }`}
                      style={{ gap: 8 }}
                    >
                      <Icon
                        name="check_circle"
                        size={16}
                        color={selectedCounselor ? "#1d4ed8" : "#15803d"}
                      />
                      <Text
                        className="text-[13px] font-sans-medium"
                        style={{ color: selectedCounselor ? "#1d4ed8" : "#15803d" }}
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
                        <Icon
                          name="close"
                          size={16}
                          color={selectedCounselor ? "#60a5fa" : "#4ade80"}
                        />
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </View>
            )}
          </View>
        </ScrollView>

        {/* Sticky Bottom Continue Button */}
        <View className="bg-white px-6 pb-4 pt-4" style={{ borderTopWidth: 1, borderTopColor: "#f8fafc" }}>
          <Pressable
            onPress={handleContinue}
            disabled={!canContinue}
            className={`w-full items-center justify-center rounded-full py-4 ${
              canContinue ? "bg-[#1a73e8] active:opacity-90" : "bg-[#cbd5e1]"
            }`}
            style={
              canContinue
                ? {
                    shadowColor: "#1a73e8",
                    shadowOpacity: 0.3,
                    shadowRadius: 12,
                    shadowOffset: { width: 0, height: 6 },
                    elevation: 6,
                  }
                : null
            }
          >
            <Text
              className="text-[16px] font-sans-bold"
              style={{ color: canContinue ? "#ffffff" : "#94a3b8" }}
            >
              Continue
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Toast Notification */}
      {toast.show && (
        <MotiView
          from={{ opacity: 0, translateY: 20, scale: 0.95 }}
          animate={{ opacity: 1, translateY: 0, scale: 1 }}
          className="absolute self-center"
          style={{ bottom: 96, left: 0, right: 0, alignItems: "center" }}
          pointerEvents="none"
        >
          <View
            className={`flex-row items-center rounded-2xl border px-6 py-3 ${
              toast.type === "error"
                ? "border-red-100 bg-red-50"
                : "border-green-100 bg-green-50"
            }`}
            style={{
              gap: 12,
              shadowColor: "#0f172a",
              shadowOpacity: 0.15,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 8 },
              elevation: 8,
            }}
          >
            <Icon
              name={toast.type === "error" ? "info" : "check"}
              size={20}
              color={toast.type === "error" ? "#b91c1c" : "#15803d"}
            />
            <Text
              className="text-[14px] font-sans-bold"
              style={{ color: toast.type === "error" ? "#b91c1c" : "#15803d" }}
            >
              {toast.message}
            </Text>
          </View>
        </MotiView>
      )}
    </SafeAreaView>
  );
}
