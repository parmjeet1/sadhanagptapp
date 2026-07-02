import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "../../../../src/components/Icon";
import Screen from "../../../../src/components/Screen";
import { COLORS, SAFFRON_GRADIENT } from "../../../../src/theme";
import { getRequest, postRequest } from "../../../../src/services/api";
import { useUser } from "../../../../src/hooks/useUser";

// Strip any HTML tags that older web notes may contain (web used a contentEditable
// rich-text editor storing innerHTML). RN has no HTML rendering, so we render plain text.
const stripHtml = (html) => {
  if (!html) return "";
  return String(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

const todayStr = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function MenteeConversation() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { id } = params;
  const { userDetails } = useUser();
  // Web read the student from router location.state; RN passes it via query params.
  const studentInfo = { name: params.name || "Student" };

  const [date, setDate] = useState(todayStr);
  const [noteText, setNoteText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notesList, setNotesList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Editing state
  const [editingNoteId, setEditingNoteId] = useState(null);

  const fetchNotes = () => {
    setIsLoading(true);
    getRequest(
      "/student-notes-list",
      { student_id: id, user_id: userDetails?.user_id },
      (res) => {
        if (res.data?.status === 1 || res.data?.success) {
          setNotesList(res.data.data || []);
        }
        setIsLoading(false);
      }
    );
  };

  useEffect(() => {
    if (userDetails?.user_id) fetchNotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.user_id, id]);

  const handleEditClick = (note) => {
    // Determine the ID field (it could be id or note_id depending on backend)
    const nid = note.id || note.note_id;
    setEditingNoteId(nid);

    // Set date safely converting from UTC to local
    if (note.meeting_date) {
      const d = new Date(note.meeting_date);
      if (!isNaN(d.getTime())) {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        setDate(`${year}-${month}-${day}`);
      } else {
        setDate(String(note.meeting_date).split("T")[0]);
      }
    }

    setNoteText(stripHtml(note.note_text || ""));
  };

  const handleCancelEdit = () => {
    setEditingNoteId(null);
    setDate(todayStr());
    setNoteText("");
  };

  const handleDelete = (note) => {
    const nid = note.id || note.note_id;
    Alert.alert("Delete Log", "Are you sure you want to delete this log?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          postRequest(
            "/delete-note",
            { note_id: nid, user_id: userDetails.user_id },
            (res) => {
              if (res.data?.status === 1 || res.data?.success) {
                fetchNotes();
              } else {
                Alert.alert("Error", res.data?.message || "Failed to delete note");
              }
            }
          );
        },
      },
    ]);
  };

  const handleSubmit = () => {
    // Plain-text body (web-only contentEditable/execCommand dropped for RN).
    const text = noteText || "";
    if (!text.trim()) return;

    setIsSubmitting(true);

    if (editingNoteId) {
      postRequest(
        "/edit-note",
        {
          note_id: editingNoteId,
          user_id: userDetails.user_id,
          note_text: text,
          meeting_date: date,
        },
        (res) => {
          setIsSubmitting(false);
          if (res.data?.status === 1 || res.data?.success) {
            handleCancelEdit();
            fetchNotes();
          } else {
            Alert.alert("Error", res.data?.message || "Failed to update note");
          }
        }
      );
    } else {
      postRequest(
        "/add-note",
        {
          user_id: userDetails.user_id,
          student_id: id,
          note_text: text,
          meeting_date: date,
        },
        (res) => {
          setIsSubmitting(false);
          if (res.data?.status === 1 || res.data?.success) {
            handleCancelEdit();
            fetchNotes();
          } else {
            Alert.alert("Error", res.data?.message || "Failed to save note");
          }
        }
      );
    }
  };

  const formatDateLabel = (dateStr) => {
    if (!dateStr) return "";

    let y, m, d_day;
    const d = new Date(dateStr);

    // If it's a valid date, extract local time parts to counter UTC shift
    if (!isNaN(d.getTime())) {
      y = d.getFullYear();
      m = d.getMonth() + 1;
      d_day = d.getDate();
    } else {
      // Fallback for raw strings
      const datePart = String(dateStr).split("T")[0];
      if (!datePart.includes("-")) return dateStr;
      const parts = datePart.split("-");
      y = parseInt(parts[0], 10);
      m = parseInt(parts[1], 10);
      d_day = parseInt(parts[2], 10);
    }

    const months = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ];
    return `${d_day}-${months[m - 1]}-${y}`;
  };

  const cardShadow = {
    shadowColor: "#2a1e16",
    shadowOpacity: 0.05,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  };

  return (
    <Screen edges={["top"]}>
      <View className="flex-1 bg-background">
        {/* Header */}
        <View className="w-full flex-row justify-between items-center px-6 py-3 bg-surface border-b border-hairline">
          <View className="flex-row items-center gap-3">
            <Pressable
              onPress={() => router.back()}
              className="p-2 -ml-2 active:opacity-80"
            >
              <Icon name="arrow_back" size={24} color={COLORS.primary} />
            </Pressable>
            <Text className="font-serif-header text-xl text-tertiary">
              Conversation Logs
            </Text>
          </View>
          <View className="w-9 h-9" />
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Mentee Info Card */}
          <View
            className="flex-row items-center gap-4 p-4 bg-surface-container-lowest border border-hairline rounded-2xl mb-8"
            style={cardShadow}
          >
            <View className="w-12 h-12 rounded-full items-center justify-center overflow-hidden bg-primary-container/20 border-2 border-primary-fixed">
              <Text className="font-headline-md text-lg text-primary">
                {String(studentInfo.name).charAt(0)}
              </Text>
            </View>
            <View className="flex-col">
              <Text className="font-headline-md text-lg text-on-surface leading-tight">
                {studentInfo.name}
              </Text>
              <Text className="font-label-sm text-on-surface-variant opacity-70">
                Log a new discussion
              </Text>
            </View>
          </View>

          {/* Editor Block */}
          <View className="gap-4 mb-8">
            <View className="flex-row items-center justify-between">
              <Text className="font-label-md text-xs uppercase tracking-widest text-on-surface-variant ml-1">
                Meeting Date
              </Text>
              {editingNoteId && (
                <Pressable onPress={handleCancelEdit} className="active:opacity-70 mr-1">
                  <Text className="text-xs font-label-md text-error">Cancel Edit</Text>
                </Pressable>
              )}
            </View>

            {/* Date Input (YYYY-MM-DD plain text — RN has no native date input) */}
            <View className="bg-surface-container-low border border-hairline rounded-xl px-4 py-3">
              <View className="flex-row items-center gap-2">
                <Icon name="calendar_today" size={18} color={COLORS.outline} />
                <TextInput
                  value={date}
                  onChangeText={setDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.outlineVariant}
                  autoCapitalize="none"
                  className="flex-1 p-0 text-sm font-label-md text-on-surface"
                />
              </View>
            </View>

            {/* Note Body (plain multiline — web rich-text toolbar omitted for RN) */}
            <View
              className="bg-surface-container-lowest border border-hairline rounded-2xl overflow-hidden"
              style={cardShadow}
            >
              <TextInput
                value={noteText}
                onChangeText={setNoteText}
                placeholder="Begin journaling the session details here..."
                placeholderTextColor={COLORS.outline}
                multiline
                textAlignVertical="top"
                className="p-4 text-body-md text-on-surface"
                style={{ minHeight: 160 }}
              />
            </View>

            {/* Save Action */}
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
                style={{
                  borderRadius: 999,
                  paddingVertical: 16,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Icon name="save" size={18} color="#fff" />
                    <Text
                      className="font-label-md text-sm"
                      style={{ color: "#fff", letterSpacing: 0.5 }}
                    >
                      {editingNoteId ? "Update Log" : "Save Log"}
                    </Text>
                  </>
                )}
              </LinearGradient>
            </Pressable>
          </View>

          {/* Timeline Section */}
          <View className="gap-6">
            <View className="flex-row items-center justify-between">
              <Text className="font-headline-md text-xl text-on-surface">Past Notes</Text>
              <View className="h-px flex-1 bg-hairline ml-4 opacity-50" />
            </View>

            {isLoading ? (
              <View className="items-center justify-center py-10">
                <ActivityIndicator size="large" color={COLORS.primary} />
              </View>
            ) : notesList.length === 0 ? (
              <View className="items-center justify-center py-12">
                <View className="w-16 h-16 rounded-full bg-surface-container items-center justify-center mb-4">
                  <Icon name="auto_stories" size={32} color={COLORS.outlineVariant} />
                </View>
                <Text className="font-headline-md text-lg text-on-surface-variant">
                  No logs yet
                </Text>
                <Text className="text-body-md text-outline text-center px-8 mt-1">
                  Start recording your spiritual guidance journey for this seeker.
                </Text>
              </View>
            ) : (
              <View className="gap-5">
                {notesList.map((note) => (
                  <View
                    key={note.id || note.note_id}
                    className="bg-surface-container-lowest border border-hairline rounded-2xl p-5 relative overflow-hidden"
                    style={cardShadow}
                  >
                    <View className="absolute top-0 right-0 p-3 flex-row gap-2 z-10">
                      <Pressable
                        onPress={() => handleEditClick(note)}
                        className="p-1 active:opacity-70"
                      >
                        <Icon name="edit" size={18} color={COLORS.outline} />
                      </Pressable>
                      <Pressable
                        onPress={() => handleDelete(note)}
                        className="p-1 active:opacity-70"
                      >
                        <Icon name="delete" size={18} color={COLORS.outline} />
                      </Pressable>
                    </View>
                    <View className="self-start px-3 py-1 bg-secondary-container border border-hairline rounded-full mb-3">
                      <Text className="text-label-sm font-label-sm text-on-secondary-container">
                        {formatDateLabel(note.meeting_date)}
                      </Text>
                    </View>
                    <Text className="text-body-md text-on-surface-variant leading-relaxed pr-16">
                      {stripHtml(note.note_text)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    </Screen>
  );
}
