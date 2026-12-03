import React, { useState } from "react";
import { View, Text, TextInput, Pressable, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { MotiView } from "moti";
import Icon from "../src/components/Icon";
import Screen from "../src/components/Screen";
import { COLORS } from "../src/theme";
import { postRequest } from "../src/services/api";
import { setUserDetails } from "../src/lib/storage";

export default function EmailLogin() {
  const router = useRouter();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState(null); // {type, message}

  const notify = (message, type = "error") => setBanner({ message, type });

  const handleSendOtp = async () => {
    if (!email || !email.includes("@")) return notify("Please enter a valid email.");
    setLoading(true);
    await postRequest("/send-email-otp", { email }, (res) => {
      const data = res?.data;
      if (data?.status === 1) {
        setStep("otp");
        notify(data.message || "OTP sent to your email.", "success");
      } else {
        const m = Array.isArray(data?.message) ? data.message[0] : data?.message;
        notify(m || "Failed to send OTP.");
      }
    });
    setLoading(false);
  };

  const handleVerifyOtp = async () => {
    if (!otp || otp.length < 4) return notify("Please enter a valid OTP.");
    setLoading(true);
    await postRequest("/verify-email-otp", { email, otp }, async (res) => {
      const data = res?.data;
      if (data?.status === 1) {
        const user = data.data?.user || data.data || {};
        if (!user.email) user.email = email; // carry email into onboarding
        await setUserDetails(user);
        if (user.access_token && user.user_type) {
          router.replace(`/${user.user_type}/dashboard`);
        } else {
          // New email (backend status:'new_user') or not-yet-onboarded → registration.
          notify("Welcome! Let's set up your account.", "success");
          router.replace("/onboarding");
        }
      } else {
        const m = Array.isArray(data?.message) ? data.message[0] : data?.message;
        notify(m || "Invalid OTP.");
      }
    });
    setLoading(false);
  };

  return (
    <Screen edges={["top", "bottom"]}>
      {/* Cream/white gradient bg like web */}
      <LinearGradient
        colors={["#f1f5f9", "#f8fafc", "#eef2f6"]}
        start={{ x: 0, y: 1 }}
        end={{ x: 1, y: 0 }}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      />

      <View className="flex-1 items-center justify-center px-6">
        {/* Logo — blue rounded square with white circle + blue check */}
        <View
          className="mb-8 items-center justify-center"
          style={{
            width: 88,
            height: 88,
            borderRadius: 30,
            backgroundColor: "#1a73e8",
            shadowColor: "#1a73e8",
            shadowOpacity: 0.25,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 8 },
            elevation: 8,
          }}
        >
          <View
            className="items-center justify-center"
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#ffffff" }}
          >
            <Icon name="check" size={24} color="#1a73e8" />
          </View>
        </View>

        <Text className="font-display text-display text-center" style={{ color: "#0f172a" }}>
          Hare Krishna
        </Text>
        <Text
          className="font-sans-medium text-body-lg text-center mt-3 mb-10"
          style={{ color: "#64748b" }}
        >
          Chant and be happy
        </Text>

        {/* White card */}
        <View
          className="w-full"
          style={{
            maxWidth: 340,
            backgroundColor: "#ffffff",
            borderRadius: 20,
            borderWidth: 1,
            borderColor: "#f3f4f6",
            padding: 24,
            shadowColor: "#0f172a",
            shadowOpacity: 0.05,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 4 },
            elevation: 3,
          }}
        >
          {step === "email" ? (
            <MotiView from={{ opacity: 0, translateX: -12 }} animate={{ opacity: 1, translateX: 0 }}>
              <Text className="font-sans-bold text-label-md mb-2" style={{ color: "#374151" }}>
                Email Address
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="name@example.com"
                placeholderTextColor="#9ca3af"
                autoCapitalize="none"
                keyboardType="email-address"
                editable={!loading}
                className="font-sans text-body-md"
                style={{
                  backgroundColor: "#f9fafb",
                  borderWidth: 1,
                  borderColor: "#e5e7eb",
                  borderRadius: 12,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  color: "#1f2937",
                  marginBottom: 16,
                }}
              />
              <PrimaryButton loading={loading} label="Receive OTP" loadingLabel="Sending…" onPress={handleSendOtp} />
              <Text className="mt-3 text-center font-sans text-label-sm" style={{ color: "#94a3b8" }}>
                New here? Enter your email — we'll create your account.
              </Text>
            </MotiView>
          ) : (
            <MotiView from={{ opacity: 0, translateX: 12 }} animate={{ opacity: 1, translateX: 0 }}>
              <View className="items-center mb-2">
                <Text className="font-sans text-label-sm" style={{ color: "#6b7280" }}>
                  OTP sent to
                </Text>
                <Text className="font-sans-bold text-body-md" style={{ color: "#1f2937" }}>
                  {email}
                </Text>
              </View>
              <Text className="font-sans-bold text-label-md mb-2 mt-2" style={{ color: "#374151" }}>
                Verification Code
              </Text>
              <TextInput
                value={otp}
                onChangeText={setOtp}
                placeholder="Enter code"
                placeholderTextColor="#9ca3af"
                keyboardType="number-pad"
                maxLength={6}
                editable={!loading}
                className="font-sans-bold text-headline-md"
                style={{
                  backgroundColor: "#f9fafb",
                  borderWidth: 1,
                  borderColor: "#e5e7eb",
                  borderRadius: 12,
                  paddingHorizontal: 16,
                  paddingVertical: 14,
                  color: "#1f2937",
                  textAlign: "center",
                  letterSpacing: 8,
                  marginBottom: 16,
                }}
              />
              <PrimaryButton loading={loading} label="Verify & Login" loadingLabel="Verifying…" onPress={handleVerifyOtp} />
              <Pressable
                onPress={() => {
                  setStep("email");
                  setOtp("");
                }}
                className="mt-3 active:opacity-70"
              >
                <Text className="text-center font-sans-medium text-label-md" style={{ color: "#6b7280" }}>
                  Use a different email
                </Text>
              </Pressable>
            </MotiView>
          )}
        </View>

        {/* Back to Google login */}
        <Pressable onPress={() => router.replace("/")} className="mt-8 flex-row items-center active:opacity-70" style={{ gap: 6 }}>
          <Icon name="arrow_back" size={16} color="#6b7280" />
          <Text className="font-sans-bold text-label-md" style={{ color: "#6b7280" }}>
            Back to Google login
          </Text>
        </Pressable>

        {/* Footer note */}
        <View className="flex-row items-center mt-8" style={{ gap: 6 }}>
          <Icon name="lock" size={14} color="#94a3b8" />
          <Text className="font-sans-medium text-label-sm" style={{ color: "#94a3b8" }}>
            We never post without permission
          </Text>
        </View>

        {banner && (
          <View
            className="absolute flex-row items-center"
            style={{
              bottom: 40,
              gap: 8,
              borderRadius: 999,
              paddingHorizontal: 20,
              paddingVertical: 12,
              backgroundColor: banner.type === "success" ? "#ecfdf5" : "#fef2f2",
              borderWidth: 1,
              borderColor: banner.type === "success" ? "#d1fae5" : "#fee2e2",
            }}
          >
            <Icon
              name={banner.type === "success" ? "check_circle" : "error"}
              size={18}
              color={banner.type === "success" ? "#16a34a" : "#b91c1c"}
            />
            <Text
              className="font-sans-bold text-label-md"
              style={{ color: banner.type === "success" ? "#15803d" : "#b91c1c" }}
            >
              {banner.message}
            </Text>
          </View>
        )}
      </View>
    </Screen>
  );
}

function PrimaryButton({ onPress, label, loadingLabel, loading }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      className="w-full flex-row items-center justify-center active:opacity-90"
      style={{
        backgroundColor: "#1a73e8",
        borderRadius: 12,
        paddingVertical: 13,
        gap: 8,
        opacity: loading ? 0.7 : 1,
        shadowColor: "#1a73e8",
        shadowOpacity: 0.25,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        elevation: 3,
      }}
    >
      {loading ? (
        <>
          <ActivityIndicator color="#ffffff" size="small" />
          <Text className="font-sans-bold text-body-md" style={{ color: "#ffffff" }}>{loadingLabel}</Text>
        </>
      ) : (
        <Text className="font-sans-bold text-body-md" style={{ color: "#ffffff" }}>{label}</Text>
      )}
    </Pressable>
  );
}
