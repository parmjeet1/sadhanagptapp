import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { MotiView } from "moti";
import { LinearGradient } from "expo-linear-gradient";
import Screen from "../../src/components/Screen";
import Icon from "../../src/components/Icon";
import { COLORS, SAFFRON_GRADIENT } from "../../src/theme";
import { postRequest } from "../../src/services/api";
import { processResponse } from "../../src/utils/apiUtils";
import { useUser } from "../../src/hooks/useUser";

const CARD_SHADOW = {
  shadowColor: "#2a1e16",
  shadowOpacity: 0.05,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

const AddGroup = () => {
  const router = useRouter();
  const { userDetails } = useUser();

  const [groupName, setGroupName] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const [toastState, setToastState] = useState({ show: false, message: "", type: "success" });
  const showToast = (message, type = "success") => {
    const msg = Array.isArray(message) ? message[0] : message;
    setToastState({ show: true, message: msg, type });
    setTimeout(() => setToastState((prev) => ({ ...prev, show: false })), 4000);
  };
  const toast = {
    success: (msg) => showToast(msg, "success"),
    error: (msg) => showToast(msg, "error"),
  };

  const handleSubmit = () => {
    if (!groupName.trim()) {
      setError("Please enter a group name");
      return;
    }
    setError("");
    setIsSubmitting(true);

    // EXACT payload from web handleAddGroup -> postRequest('/add-new-group', payload)
    const payload = {
      user_id: userDetails.user_id,
      name: groupName,
      city: city,
    };

    postRequest("/add-new-group", payload, (response) => {
      const { message, type } = processResponse(response.data);
      if (type === "success") {
        setIsSuccess(true);
        toast.success(message);
        setGroupName("");
        setCity("");
        setTimeout(() => {
          router.back();
        }, 1200);
      } else {
        setIsSubmitting(false);
        toast.error(message);
      }
    });
  };

  return (
    <Screen edges={["top"]}>
      {/* Header */}
      <View className="flex-row items-center gap-2 border-b border-hairline bg-surface px-6 py-4">
        <Pressable
          onPress={() => router.back()}
          className="active:opacity-70"
          hitSlop={8}
        >
          <Icon name="arrow_back" size={24} color={COLORS.primary} />
        </Pressable>
        <Text className="font-serif-header text-[22px] font-medium text-tertiary">
          New Group
        </Text>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 24, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
        >
          {isSuccess ? (
            <MotiView
              from={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="items-center justify-center gap-4 pt-24"
            >
              <View className="h-20 w-20 items-center justify-center rounded-full bg-primary-fixed">
                <Icon name="check_circle" size={44} color={COLORS.primary} />
              </View>
              <Text className="font-serif-header text-2xl font-medium text-tertiary">
                Group Created
              </Text>
              <Text className="text-center font-body-md text-body-md text-on-surface-variant">
                Your spiritual cohort is ready.
              </Text>
            </MotiView>
          ) : (
            <View className="gap-6">
              <Text className="font-body-md text-body-md text-on-surface-variant">
                Create a new spiritual cohort to organize and mentor your students.
              </Text>

              {/* Group Name */}
              <View>
                <Text className="mb-2 text-label-sm font-sans-bold uppercase text-outline">
                  Group Name
                </Text>
                <TextInput
                  value={groupName}
                  onChangeText={(text) => {
                    setGroupName(text);
                    if (text.trim()) setError("");
                  }}
                  placeholder="Enter group name"
                  placeholderTextColor={COLORS.outline}
                  className={`rounded-xl border bg-surface-container-low px-5 py-4 text-[15px] text-tertiary ${
                    error && !groupName.trim() ? "border-error" : "border-hairline"
                  }`}
                />
              </View>

              {/* City */}
              <View>
                <Text className="mb-2 text-label-sm font-sans-bold uppercase text-outline">
                  City <Text className="text-[12px] text-outline-variant">(optional)</Text>
                </Text>
                <TextInput
                  value={city}
                  onChangeText={setCity}
                  placeholder="Enter city"
                  placeholderTextColor={COLORS.outline}
                  className="rounded-xl border border-hairline bg-surface-container-low px-5 py-4 text-[15px] text-tertiary"
                />
              </View>

              {/* Error Message */}
              {error ? (
                <View className="flex-row items-center gap-1.5">
                  <Icon name="error" size={16} color={COLORS.error} />
                  <Text className="text-[13px] font-sans-bold text-error">{error}</Text>
                </View>
              ) : null}

              {/* Create Group */}
              <Pressable
                onPress={handleSubmit}
                disabled={isSubmitting}
                className="active:opacity-90"
                style={{ opacity: isSubmitting ? 0.6 : 1 }}
              >
                <LinearGradient
                  colors={SAFFRON_GRADIENT}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ borderRadius: 999, paddingVertical: 16, ...CARD_SHADOW }}
                >
                  <Text className="text-center font-sans-bold text-[16px]" style={{ color: "#fff" }}>
                    {isSubmitting ? "Creating..." : "Create Group"}
                  </Text>
                </LinearGradient>
              </Pressable>

              {/* Cancel */}
              <Pressable
                onPress={() => router.back()}
                className="rounded-full border border-hairline bg-surface-container-lowest py-4 active:opacity-90"
              >
                <Text className="text-center font-sans-bold text-[16px] text-tertiary">
                  Cancel
                </Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Toast Notification */}
      {toastState.show && (
        <View className="absolute bottom-10 left-0 right-0 items-center px-6">
          <View
            className={`flex-row items-center gap-3 rounded-2xl border border-hairline px-6 py-3 ${
              toastState.type === "error" ? "bg-error-container" : "bg-surface-container-lowest"
            }`}
            style={CARD_SHADOW}
          >
            <Icon
              name={toastState.type === "error" ? "error" : "check_circle"}
              size={20}
              color={toastState.type === "error" ? COLORS.error : COLORS.primary}
            />
            <Text
              numberOfLines={1}
              className={`text-sm font-sans-bold ${
                toastState.type === "error" ? "text-on-error-container" : "text-on-surface"
              }`}
            >
              {toastState.message}
            </Text>
          </View>
        </View>
      )}
    </Screen>
  );
};

export default AddGroup;
