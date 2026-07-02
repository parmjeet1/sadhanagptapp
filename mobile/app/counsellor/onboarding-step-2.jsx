import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Modal,
  ActivityIndicator,
  FlatList,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { MotiView } from "moti";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
import { postRequest, getRequest } from "../../src/services/api";
import { processResponse } from "../../src/utils/apiUtils";
import { useUser } from "../../src/hooks/useUser";
import { getUserDetails, setUserDetails } from "../../src/lib/storage";

export default function CounsellorOnboardingStepTwo() {
  const router = useRouter();
  const { userDetails } = useUser();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    mobile: "",
    birthday: "",
    templeId: "",
  });

  const [temples, setTemples] = useState([]);
  const [isFetchingTemples, setIsFetchingTemples] = useState(true);
  const [templeModalOpen, setTempleModalOpen] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  const showToast = (message, type = "success") => {
    const msg = Array.isArray(message) ? message[0] : message;
    setToast({ show: true, message: msg, type });
    setTimeout(() => setToast((prev) => ({ ...prev, show: false })), 4000);
  };

  // Prefill name/email from stored user, then fetch the dynamic temple/centre list.
  useEffect(() => {
    const initialDetails = userDetails;

    if (initialDetails) {
      setFormData((prev) => ({
        ...prev,
        name: initialDetails.name || prev.name,
        email: initialDetails.email || prev.email,
      }));
    }

    // Fetch the list of dynamically available temples/centers
    getRequest("/temple-list", { page_no: 1 }, (response) => {
      console.log("Temple API response:", response);
      const res = response.data;
      let templeData = [];
      if (Array.isArray(res)) {
        templeData = res;
      } else if (res && res.data) {
        if (Array.isArray(res.data)) templeData = res.data;
        else if (Array.isArray(res.data.temple_list)) templeData = res.data.temple_list;
        else if (Array.isArray(res.data.temples)) templeData = res.data.temples;
        else if (Array.isArray(res.data.data)) templeData = res.data.data;
      } else if (res && Array.isArray(res.temple_list)) {
        templeData = res.temple_list;
      } else if (res && Array.isArray(res.temples)) {
        templeData = res.temples;
      }

      if (Array.isArray(templeData) && templeData.length > 0) {
        setTemples(templeData);
      } else {
        console.warn("Could not find a valid temple array in response:", response);
      }
      setIsFetchingTemples(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.name, userDetails?.email]);

  const handleChange = (name, value) => {
    setFormData({ ...formData, [name]: value });
  };

  const handleContinue = async () => {
    const userRole = userDetails?.userRole || "counsellor";

    const finalData = {
      name: formData.name,
      email: formData.email,
      mobile: formData.mobile,
      temple_id: formData.templeId,
      birthday: formData.birthday || null,
      user_type: userRole,
      device_name: "Web Browser",
      added_from: "Web App",
      google_id: userDetails?.google_id || userDetails?.id,
      profile: userDetails?.picture || null,
    };

    postRequest("/on-boarding", finalData, async (response) => {
      const { message, type } = processResponse(response);
      const res = response.data;

      if (type === "success") {
        if (res?.data) {
          const existingDetails = (await getUserDetails()) || {};
          const updatedDetails = {
            ...existingDetails,
            ...(res.data || res),
          };
          await setUserDetails(updatedDetails);
        }
        router.push("/counsellor/dashboard");
      } else {
        showToast(message || "Failed to complete onboarding", "error");
        console.error("Failed to complete onboarding:", message);
      }
    });
  };

  const isDisabled =
    !formData.name || !formData.email || !formData.mobile || !formData.templeId;

  const selectedTempleName = (() => {
    const match = temples.find(
      (t) => String(t.temple_id || t.id) === String(formData.templeId)
    );
    if (match) return match.temple_name || match.name;
    if (isFetchingTemples) return "Fetching temples...";
    return "Select your base temple...";
  })();

  const inputClass =
    "w-full bg-surface-container-low border border-hairline rounded-xl px-4 py-3.5 font-body-md text-body-md text-on-surface";

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-1 bg-background">
        {/* Sticky Top Header */}
        <View className="px-6 py-4 border-b border-hairline bg-surface">
          <View className="flex-row items-center justify-between">
            <Pressable
              onPress={() => router.back()}
              className="w-10 h-10 items-start justify-center active:opacity-80"
            >
              <Icon name="arrow_back" size={24} color={COLORS.onSurfaceVariant} />
            </Pressable>
            {/* Progress dots — final counsellor step: 2 dots, 2nd active */}
            <View className="flex-row items-center gap-2">
              <View className="w-2.5 h-2.5 rounded-full bg-surface-container-high" />
              <View className="w-8 h-2.5 rounded-full bg-primary-container" />
            </View>
            <View className="w-10" />
          </View>
        </View>

        {/* Scrollable Content */}
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 32, paddingBottom: 140 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Hero Section */}
          <View className="mb-10">
            <Text className="font-display text-headline-lg-mobile text-tertiary mb-2">
              Almost there
            </Text>
            <Text className="font-body-md text-body-md text-outline">
              Complete your Counsellor profile
            </Text>
          </View>

          {/* Form Section */}
          <View className="gap-6">
            <View className="gap-1.5">
              <Text className="font-label-sm text-label-sm text-outline uppercase tracking-wider ml-1">
                Full Name
              </Text>
              <TextInput
                value={formData.name}
                onChangeText={(v) => handleChange("name", v)}
                placeholder="Arjuna Pandava"
                placeholderTextColor={COLORS.outlineVariant}
                className={inputClass}
              />
            </View>

            <View className="gap-1.5">
              <Text className="font-label-sm text-label-sm text-outline uppercase tracking-wider ml-1">
                Email Address
              </Text>
              <TextInput
                value={formData.email}
                onChangeText={(v) => handleChange("email", v)}
                placeholder="devotee@sadhana.com"
                placeholderTextColor={COLORS.outlineVariant}
                autoCapitalize="none"
                keyboardType="email-address"
                className={inputClass}
              />
            </View>

            <View className="flex-row gap-4">
              <View className="flex-1 gap-1.5">
                <Text className="font-label-sm text-label-sm text-outline uppercase tracking-wider ml-1">
                  Mobile
                </Text>
                <TextInput
                  value={formData.mobile}
                  onChangeText={(v) => handleChange("mobile", v)}
                  placeholder="+91 00000 00000"
                  placeholderTextColor={COLORS.outlineVariant}
                  keyboardType="phone-pad"
                  className={inputClass}
                />
              </View>

              <View className="flex-1 gap-1.5">
                <Text className="font-label-sm text-label-sm text-outline uppercase tracking-wider ml-1">
                  Date of Birth
                </Text>
                <TextInput
                  value={formData.birthday}
                  onChangeText={(v) => handleChange("birthday", v)}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.outlineVariant}
                  className={inputClass}
                />
              </View>
            </View>

            <View className="flex-row items-center gap-2 px-1 opacity-70">
              <Icon name="lock" size={16} color={COLORS.outline} />
              <Text className="font-label-sm text-label-sm text-outline">
                Your data is kept sacred and never shared.
              </Text>
            </View>

            {/* Divider */}
            <View className="py-4">
              <View className="border-b border-hairline" />
            </View>

            {/* Temple / Centre Section */}
            <View className="gap-4">
              <View className="gap-1">
                <Text className="font-headline-md text-headline-md text-tertiary font-display">
                  Find your centre
                </Text>
                <Text className="font-label-sm text-label-sm text-outline">
                  Select the temple or centre you serve
                </Text>
              </View>
              <Pressable
                onPress={() => setTempleModalOpen(true)}
                disabled={isFetchingTemples || temples.length === 0}
                className={`w-full flex-row items-center justify-between bg-surface-container-low border border-hairline rounded-xl px-4 py-3.5 active:opacity-90 ${
                  isFetchingTemples || temples.length === 0 ? "opacity-60" : ""
                }`}
              >
                <Text
                  className={`font-body-md text-body-md ${
                    formData.templeId ? "text-on-surface" : "text-outline"
                  }`}
                >
                  {selectedTempleName}
                </Text>
                {isFetchingTemples ? (
                  <ActivityIndicator size="small" color={COLORS.outline} />
                ) : (
                  <Icon name="expand_more" size={22} color={COLORS.outline} />
                )}
              </Pressable>
            </View>
          </View>
        </ScrollView>

        {/* Sticky Bottom Navigation */}
        <View className="absolute bottom-0 left-0 right-0 p-4 bg-surface border-t border-hairline">
          <Pressable
            onPress={handleContinue}
            disabled={isDisabled}
            className="active:opacity-90"
          >
            {isDisabled ? (
              <View className="w-full py-4 rounded-full bg-surface-variant items-center justify-center">
                <Text className="font-label-md text-label-md text-outline">Continue</Text>
              </View>
            ) : (
              <LinearGradient
                colors={SAFFRON_GRADIENT}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ borderRadius: 999, paddingVertical: 16, alignItems: "center", justifyContent: "center" }}
              >
                <Text className="font-label-md text-label-md" style={{ color: "#fff" }}>
                  Continue
                </Text>
              </LinearGradient>
            )}
          </Pressable>
        </View>

        {/* Temple/Centre selection modal (replaces the web <select>) */}
        <Modal
          visible={templeModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setTempleModalOpen(false)}
        >
          <Pressable
            className="flex-1 justify-end"
            style={{ backgroundColor: "rgba(37,25,17,0.4)" }}
            onPress={() => setTempleModalOpen(false)}
          >
            <Pressable
              className="bg-surface-container-lowest rounded-t-3xl border-t border-hairline"
              style={{ maxHeight: "70%" }}
              onPress={(e) => e.stopPropagation?.()}
            >
              <View className="flex-row items-center justify-between px-6 pt-5 pb-3 border-b border-hairline">
                <Text className="font-display text-headline-md text-tertiary">
                  Select your centre
                </Text>
                <Pressable
                  onPress={() => setTempleModalOpen(false)}
                  className="w-9 h-9 items-center justify-center rounded-full active:opacity-80"
                >
                  <Icon name="close" size={22} color={COLORS.onSurfaceVariant} />
                </Pressable>
              </View>
              <FlatList
                data={temples}
                keyExtractor={(item, index) =>
                  String(item.temple_id || item.id || index)
                }
                contentContainerStyle={{ paddingBottom: 24 }}
                renderItem={({ item }) => {
                  const id = item.temple_id || item.id;
                  const name = item.temple_name || item.name;
                  const active = String(id) === String(formData.templeId);
                  return (
                    <Pressable
                      onPress={() => {
                        handleChange("templeId", id);
                        setTempleModalOpen(false);
                      }}
                      className="flex-row items-center justify-between px-6 py-4 border-b border-hairline active:opacity-80"
                    >
                      <Text
                        className={`font-body-md text-body-md ${
                          active ? "text-primary" : "text-on-surface"
                        }`}
                      >
                        {name}
                      </Text>
                      {active && (
                        <Icon name="check" size={20} color={COLORS.primaryContainer} />
                      )}
                    </Pressable>
                  );
                }}
              />
            </Pressable>
          </Pressable>
        </Modal>

        {/* Toast */}
        {toast.show && (
          <MotiView
            from={{ opacity: 0, translateY: 50, scale: 0.95 }}
            animate={{ opacity: 1, translateY: 0, scale: 1 }}
            className={`absolute self-center bottom-28 px-6 py-3 rounded-xl border ${
              toast.type === "error"
                ? "bg-error-container border-error-container"
                : "bg-secondary-container border-secondary-container"
            }`}
            style={{ maxWidth: "90%" }}
          >
            <Text
              className={`font-label-md text-label-md ${
                toast.type === "error" ? "text-on-error-container" : "text-on-secondary-container"
              }`}
            >
              {toast.message}
            </Text>
          </MotiView>
        )}
      </View>
    </Screen>
  );
}
