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
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import Icon from "../../../../src/components/Icon";
import { getRequest, postRequest } from "../../../../src/services/api";
import { useUser } from "../../../../src/hooks/useUser";

// Blue web palette (matches src/pages/counsellor/mentees_module/MenteeConversation.jsx)
const INDIGO = "#4c51bf";
const INDIGO_50 = "#eef2ff";
const SLATE_900 = "#0f172a";
const SLATE_700 = "#334155";
const SLATE_500 = "#64748b";
const SLATE_400 = "#94a3b8";
const HAIRLINE = "#f1f5f9";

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

  // white card shadow (shadow-sm)
  const cardShadow = {
    shadowColor: SLATE_900,
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <View className="flex-1 bg-[#f8fafc]">
        {/* Header */}
        <View className="bg-white border-b border-[#f1f5f9] flex-row items-center justify-between px-6 py-4">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-[#f8fafc] items-center justify-center active:opacity-80"
          >
            <Icon name="chevron_left" size={22} color={SLATE_900} />
          </Pressable>
          <Text className="text-lg font-sans-extrabold text-[#0f172a]">
            Conversation Logs
          </Text>
          <View className="w-10 h-10" />
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingTop: 32,
            paddingBottom: 48,
            maxWidth: 448,
            width: "100%",
            alignSelf: "center",
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Mentee Info Card */}
          <View
            className="bg-white p-6 rounded-3xl border border-[#f1f5f9] mb-6 flex-row items-center gap-4"
            style={cardShadow}
          >
            <View className="w-12 h-12 rounded-full bg-[#eef2ff] items-center justify-center">
              <Text className="text-lg font-sans-bold text-[#4c51bf]">
                {String(studentInfo.name).charAt(0)}
              </Text>
            </View>
            <View className="flex-col">
              <Text className="font-sans-bold text-[#0f172a]">
                {studentInfo.name}
              </Text>
              <Text className="text-xs font-sans-bold text-[#94a3b8] mt-0.5">
                Log new discussion
              </Text>
            </View>
          </View>

          {/* Input Area */}
          <View className="mb-10" style={{ gap: 24 }}>
            <View>
              <View className="flex-row items-center justify-between mb-2">
                <Text
                  className="text-xs font-sans-extrabold text-[#94a3b8] uppercase ml-2"
                  style={{ letterSpacing: 1.5 }}
                >
                  Meeting Date
                </Text>
                {editingNoteId && (
                  <Pressable onPress={handleCancelEdit} className="active:opacity-70 mr-2">
                    <Text className="text-xs font-sans-bold text-[#ef4444]">
                      Cancel Edit
                    </Text>
                  </Pressable>
                )}
              </View>
              {/* RN has no native date input — plain YYYY-MM-DD text field */}
              <TextInput
                value={date}
                onChangeText={setDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={SLATE_400}
                autoCapitalize="none"
                className="w-full bg-white p-4 rounded-2xl border border-[#f1f5f9] font-sans-bold text-[#0f172a]"
              />
            </View>

            <View>
              <Text
                className="text-xs font-sans-extrabold text-[#94a3b8] uppercase mb-2 ml-2"
                style={{ letterSpacing: 1.5 }}
              >
                Notes
              </Text>

              {/* Simple editor container */}
              <View className="bg-white rounded-2xl border border-[#f1f5f9] overflow-hidden">
                {/* Toolbar (visual only — RN has no contentEditable rich-text) */}
                <View className="flex-row items-center gap-1 px-4 py-2 bg-[#f8fafc] border-b border-[#f1f5f9]">
                  <View className="w-8 h-8 rounded-lg items-center justify-center">
                    <Text className="font-sans-bold text-[#334155]">B</Text>
                  </View>
                  <View className="w-8 h-8 rounded-lg items-center justify-center">
                    <Text className="italic text-[#334155]">I</Text>
                  </View>
                  <View className="w-8 h-8 rounded-lg items-center justify-center">
                    <Text className="underline text-[#334155]">U</Text>
                  </View>
                  <View className="w-px h-4 bg-[#cbd5e1] mx-1" />
                  <View className="w-8 h-8 rounded-lg items-center justify-center">
                    <Icon name="format_list_bulleted" size={16} color={SLATE_700} />
                  </View>
                </View>

                {/* Editable area */}
                <TextInput
                  value={noteText}
                  onChangeText={setNoteText}
                  placeholder="Type your meeting notes here..."
                  placeholderTextColor={SLATE_400}
                  multiline
                  textAlignVertical="top"
                  className="p-4 font-sans-medium text-[#334155]"
                  style={{ minHeight: 150 }}
                />
              </View>

              {/* Save */}
              <Pressable
                onPress={handleSubmit}
                disabled={isSubmitting}
                className="w-full mt-4 py-4 bg-[#4c51bf] rounded-2xl items-center justify-center active:opacity-90"
                style={{
                  opacity: isSubmitting ? 0.5 : 1,
                  shadowColor: INDIGO,
                  shadowOpacity: 0.25,
                  shadowRadius: 16,
                  shadowOffset: { width: 0, height: 8 },
                  elevation: 4,
                }}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text className="text-white font-sans-extrabold">
                    {editingNoteId ? "Update Log" : "Save Log"}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>

          {/* Past Logs */}
          <View>
            <Text className="text-sm font-sans-extrabold text-[#0f172a] mb-4 px-2">
              Past Conversations
            </Text>

            {isLoading ? (
              <View className="items-center justify-center py-10">
                <ActivityIndicator size="small" color={INDIGO} />
              </View>
            ) : notesList.length === 0 ? (
              <View className="items-center py-10 bg-white rounded-3xl border border-dashed border-[#e2e8f0]">
                <Text className="text-[#94a3b8] font-sans-bold text-sm">
                  No logs found.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 16 }}>
                {notesList.map((note) => (
                  <View
                    key={note.id || note.note_id}
                    className="bg-white p-5 rounded-3xl border border-[#f1f5f9]"
                    style={cardShadow}
                  >
                    <View className="flex-row justify-between items-center mb-3">
                      <View className="self-start bg-[#eef2ff] px-3 py-1 rounded-full">
                        <Text className="text-xs font-sans-extrabold text-[#4c51bf]">
                          {formatDateLabel(note.meeting_date)}
                        </Text>
                      </View>
                      <View className="flex-row gap-2">
                        <Pressable
                          onPress={() => handleEditClick(note)}
                          className="p-1.5 active:opacity-70"
                        >
                          <Icon name="edit" size={16} color={SLATE_400} />
                        </Pressable>
                        <Pressable
                          onPress={() => handleDelete(note)}
                          className="p-1.5 active:opacity-70"
                        >
                          <Icon name="delete" size={16} color={SLATE_400} />
                        </Pressable>
                      </View>
                    </View>
                    <Text className="text-sm font-sans-medium text-[#334155] leading-relaxed">
                      {stripHtml(note.note_text)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
