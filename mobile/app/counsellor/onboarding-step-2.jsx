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
import { MotiView } from "moti";
import Icon from "../../src/components/Icon";
import Screen from "../../src/components/Screen";
import { COLORS } from "../../src/theme";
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
    "w-full bg-[#f8fafc] rounded-xl px-4 py-3.5 font-sans-semibold text-[15px] text-[#0f172a]";
  const labelClass =
    "font-sans-bold text-[13px] uppercase tracking-wider text-[#475569] mb-2 ml-1";

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-1 bg-white">
        {/* Sticky Top Header */}
        <View className="pt-6 pb-2 px-6 gap-4 bg-white">
          <View className="flex-row items-center justify-between">
            <Pressable
              onPress={() => router.back()}
              className="p-1 -ml-1 active:opacity-70"
            >
              <Icon name="arrow_back" size={24} color="#0f172a" />
            </Pressable>
            {/* Progress dots — final counsellor step: dot + active blue bar */}
            <View className="flex-row items-center gap-1.5">
              <View className="w-2 h-2 rounded-full bg-[#e2e8f0]" />
              <View className="w-8 h-2 rounded-full bg-[#1a73e8]" />
            </View>
          </View>
          <View>
            <Text className="font-display text-[28px] leading-tight text-[#0f172a]">
              Almost there
            </Text>
            <Text className="font-sans-medium text-[15px] text-[#64748b] mt-1.5">
              Complete your Counsellor profile
            </Text>
          </View>
        </View>

        {/* Scrollable Content */}
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="gap-5">
            {/* Full Name */}
            <View>
              <Text className={labelClass}>Full Name</Text>
              <TextInput
                value={formData.name}
                onChangeText={(v) => handleChange("name", v)}
                placeholder="Enter your name"
                placeholderTextColor="#94a3b8"
                className={inputClass}
              />
            </View>

            {/* Email Address */}
            <View>
              <Text className={labelClass}>Email Address</Text>
              <TextInput
                value={formData.email}
                onChangeText={(v) => handleChange("email", v)}
                placeholder="Enter your email"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                keyboardType="email-address"
                className={inputClass}
              />
            </View>

            {/* Mobile Number */}
            <View>
              <Text className={labelClass}>Mobile Number</Text>
              <TextInput
                value={formData.mobile}
                onChangeText={(v) => handleChange("mobile", v)}
                placeholder="Enter your mobile number"
                placeholderTextColor="#94a3b8"
                keyboardType="phone-pad"
                className={inputClass}
              />
            </View>

            {/* Birthday */}
            <View>
              <Text className={labelClass}>Birthday</Text>
              <TextInput
                value={formData.birthday}
                onChangeText={(v) => handleChange("birthday", v)}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#94a3b8"
                className={inputClass}
              />
            </View>

            {/* Temple / Center Name */}
            <View>
              <Text className={labelClass}>Temple / Center Name</Text>
              <Pressable
                onPress={() => setTempleModalOpen(true)}
                disabled={isFetchingTemples || temples.length === 0}
                className={`w-full flex-row items-center justify-between bg-[#f8fafc] rounded-xl px-4 py-3.5 active:opacity-90 ${
                  isFetchingTemples || temples.length === 0 ? "opacity-60" : ""
                }`}
              >
                <Text
                  className={`font-sans-semibold text-[15px] ${
                    formData.templeId ? "text-[#0f172a]" : "text-[#94a3b8]"
                  }`}
                >
                  {selectedTempleName}
                </Text>
                {isFetchingTemples ? (
                  <ActivityIndicator size="small" color="#64748b" />
                ) : (
                  <Icon name="expand_more" size={20} color="#64748b" />
                )}
              </Pressable>
            </View>
          </View>
        </ScrollView>

        {/* Sticky Bottom Navigation */}
        <View className="p-6 bg-white border-t border-[#f1f5f9]">
          <Pressable
            onPress={handleContinue}
            disabled={isDisabled}
            className="w-full py-4 rounded-xl items-center justify-center active:opacity-90"
            style={{
              backgroundColor: isDisabled ? "#d1d5db" : "#1a73e8",
              shadowColor: "#1a73e8",
              shadowOpacity: isDisabled ? 0 : 0.3,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 4 },
              elevation: isDisabled ? 0 : 4,
            }}
          >
            <Text className="font-sans-bold text-[15px] text-white">Continue to Dashboard</Text>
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
            style={{ backgroundColor: "rgba(15,23,42,0.4)" }}
            onPress={() => setTempleModalOpen(false)}
          >
            <Pressable
              className="bg-white rounded-t-[40px]"
              style={{ maxHeight: "70%" }}
              onPress={(e) => e.stopPropagation?.()}
            >
              <View className="flex-row items-center justify-between px-6 pt-5 pb-3 border-b border-[#f1f5f9]">
                <Text className="font-display text-[20px] text-[#0f172a]">Select your centre</Text>
                <Pressable
                  onPress={() => setTempleModalOpen(false)}
                  className="w-9 h-9 items-center justify-center rounded-full bg-[#f1f5f9] active:opacity-80"
                >
                  <Icon name="close" size={22} color="#64748b" />
                </Pressable>
              </View>
              <FlatList
                data={temples}
                keyExtractor={(item, index) => String(item.temple_id || item.id || index)}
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
                      className="flex-row items-center justify-between px-6 py-4 border-b border-[#f1f5f9] active:opacity-80"
                    >
                      <Text
                        className={`font-sans-semibold text-[15px] ${
                          active ? "text-[#1a73e8]" : "text-[#0f172a]"
                        }`}
                      >
                        {name}
                      </Text>
                      {active && <Icon name="check" size={20} color="#1a73e8" />}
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
                ? "bg-[#fef2f2] border-[#fee2e2]"
                : "bg-[#f0fdf4] border-[#dcfce7]"
            }`}
            style={{ maxWidth: "90%" }}
          >
            <Text
              className={`font-sans-bold text-[14px] ${
                toast.type === "error" ? "text-[#b91c1c]" : "text-[#15803d]"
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
