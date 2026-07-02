import React, { useState } from "react";
import { View, Text, TextInput, Pressable, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { MotiView } from "moti";
import Icon from "../src/components/Icon";
import Screen from "../src/components/Screen";
import { COLORS, SAFFRON_GRADIENT } from "../src/theme";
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
    if (!email.trim()) return notify("Please enter your email.");
    setLoading(true);
    await postRequest("/send-email-otp", { email }, (res) => {
      const data = res?.data;
      if (data?.status === 1) {
        setStep("otp");
        notify(`OTP sent to ${email}`, "success");
      } else {
        const m = Array.isArray(data?.message) ? data.message[0] : data?.message;
        notify(m || "Could not send OTP.");
      }
    });
    setLoading(false);
  };

  const handleVerifyOtp = async () => {
    if (otp.trim().length < 4) return notify("Enter the code sent to your email.");
    setLoading(true);
    await postRequest("/verify-email-otp", { email, otp }, async (res) => {
      const data = res?.data;
      if (data?.status === 1) {
        const user = data.data?.user || data.data || {};
        await setUserDetails(user);
        if (user.access_token && user.user_type) router.replace(`/${user.user_type}/dashboard`);
        else router.replace("/onboarding");
      } else {
        const m = Array.isArray(data?.message) ? data.message[0] : data?.message;
        notify(m || "Invalid code.");
      }
    });
    setLoading(false);
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <LinearGradient
        colors={["rgba(245,130,32,0.16)", "rgba(255,248,245,0)"]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: 320 }}
      />
      <View className="flex-1 items-center justify-center px-6">
        <View className="mb-6 h-20 w-20 items-center justify-center rounded-full border border-hairline bg-surface-container-lowest">
          <Icon name="temple_hindu" size={38} color={COLORS.primaryContainer} />
        </View>
        <Text className="font-display text-display text-tertiary">Hare Krishna</Text>
        <Text className="font-body-md text-body-md text-on-surface-variant mb-8">Chant and be happy</Text>

        <View
          className="w-full max-w-sm rounded-2xl border border-hairline bg-surface-container-lowest p-6"
          style={{ shadowColor: "#2a1e16", shadowOpacity: 0.05, shadowRadius: 30, shadowOffset: { width: 0, height: 10 }, elevation: 4 }}
        >
          {step === "email" ? (
            <MotiView from={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Text className="font-label-md text-label-md text-outline mb-2">EMAIL ADDRESS</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="bhakta@sadhana.com"
                placeholderTextColor={COLORS.outline}
                autoCapitalize="none"
                keyboardType="email-address"
                className="mb-4 rounded-xl border border-hairline bg-surface-container-low px-4 py-3.5 font-body-md text-body-md text-on-surface"
              />
              <PrimaryButton loading={loading} label="Receive OTP" icon="arrow_forward" onPress={handleSendOtp} />
            </MotiView>
          ) : (
            <MotiView from={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Text className="font-body-md text-body-md text-on-surface-variant mb-4 text-center">
                OTP sent to <Text className="text-tertiary">{email}</Text>
              </Text>
              <TextInput
                value={otp}
                onChangeText={setOtp}
                placeholder="0 0 0 0 0 0"
                placeholderTextColor={COLORS.outline}
                keyboardType="number-pad"
                maxLength={6}
                className="mb-4 rounded-xl border border-hairline bg-surface-container-low px-4 py-4 text-center font-display text-headline-md text-on-surface"
                style={{ letterSpacing: 12 }}
              />
              <PrimaryButton loading={loading} label="Verify & Login" icon="check" onPress={handleVerifyOtp} />
              <Pressable onPress={() => { setStep("email"); setOtp(""); }} className="mt-3">
                <Text className="text-center font-body-md text-label-md text-outline">Use a different email</Text>
              </Pressable>
            </MotiView>
          )}
        </View>

        <Pressable onPress={() => router.replace("/")} className="mt-6 flex-row items-center gap-2">
          <Icon name="arrow_back" size={16} color={COLORS.outline} />
          <Text className="font-body-md text-label-md text-outline">Back to Google login</Text>
        </Pressable>

        {banner && (
          <View
            className={`absolute bottom-10 flex-row items-center gap-2 rounded-full px-5 py-3 ${
              banner.type === "success" ? "bg-secondary-fixed" : "bg-error-container"
            }`}
          >
            <Icon name={banner.type === "success" ? "eco" : "priority_high"} size={18} color={banner.type === "success" ? COLORS.secondary : COLORS.onErrorContainer} />
            <Text className="font-label-md text-label-md" style={{ color: banner.type === "success" ? COLORS.secondary : COLORS.onErrorContainer }}>
              {banner.message}
            </Text>
          </View>
        )}
      </View>
    </Screen>
  );
}

function PrimaryButton({ onPress, label, icon, loading }) {
  return (
    <Pressable onPress={onPress} disabled={loading} className="active:opacity-90">
      <LinearGradient
        colors={SAFFRON_GRADIENT}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ height: 52, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Text className="font-label-md text-label-md" style={{ color: "#fff" }}>{label}</Text>
            <Icon name={icon} size={18} color="#fff" />
          </>
        )}
      </LinearGradient>
    </Pressable>
  );
}
