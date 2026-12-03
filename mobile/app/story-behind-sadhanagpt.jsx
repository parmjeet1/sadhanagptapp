import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  Modal,
  ActivityIndicator,
  Linking,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { WebView } from "react-native-webview";
import ContributeButton from "../src/components/ContributeButton";
import Icon from "../src/components/Icon";
import { getRequest, postRequest } from "../src/services/api";
import { useUser } from "../src/hooks/useUser";

// Harshit's portfolio page. His name chip in "Hearts Behind SadhanaGPT" opens it.
const PORTFOLIO_URL = "https://harshitagrawal.vercel.app/sadhanagpt/developer";

// Other projects by Harshit and Amogh, shown in "Know about our other projects".
// Each entry is { name, description, url }. Leave empty until the real projects are
// confirmed: while empty, the section invites people to see their Instagram profiles instead.
const OTHER_PROJECTS = [
  {
    name: "More from the developers",
    description: "Websites and apps Harshit has built for communities, and how to reach him.",
    url: PORTFOLIO_URL,
  },
];

// The people behind the idea and the thinking (same people as on the SadhanaGPT web page).
const TEAM_THINKING = [
  { name: "Paramjeet Singh" },
  { name: "Vivek Prajapati" },
  { name: "Pradumn Kapil" },
];

// Highlighted at the top of the page (display only).
const HIGHLIGHT_NAME = "HG Manavatara Prabhuji";
// The person the contact window belongs to. Tapping his name in the team list opens it.
const CONTACT_NAME = "Paramjeet Singh";

// Copied from the web page's own text.
const STATS = [
  { value: "2+", label: "Live seva projects" },
  { value: "24/7", label: "Reminders running" },
  { value: "100%", label: "Built with love" },
];

const DEFAULT_TECH_SEVA = [
  {
    project_name: "Book Distribution Warehouse Management",
    description: "Inventory and stock control for temple book distribution warehouses.",
    url: "#",
  },
  {
    project_name: "Tech Seva Project",
    description: "Automated Ekadashi and festival reminders for sadhakas worldwide.",
    url: "#",
  },
];

const WHY_US = [
  { icon: "verified_user", t: "Honest & transparent", d: "Clear scope, fair pricing, regular updates." },
  { icon: "workspace_premium", t: "Proven in the field", d: "Used daily by temples and devotees." },
];

const TESTIMONIALS = [
  {
    quote: "Stock counting that used to take days now takes minutes. Our warehouse team finally has clarity.",
    by: "Warehouse Incharge, Temple Book Distribution",
  },
  {
    quote: "The Ekadashi reminders reach me on time every month. A beautiful and sincere service.",
    by: "Sadhaka, SadhanaGPT user",
  },
];

/**
 * Mobile port of web pages/StoryBehindSadhanaGpt.jsx. Same endpoints and data mapping:
 * dependency comes from the `dependency` route param (JSON, passed by the Profile screens) or is fetched from
 * /user-profile (/counslor-user-profile for counsellors); inquiries go to /submit-project-inquiry;
 * contributions are handled by the shared ContributeButton (Razorpay in a WebView).
 */

const formatDependency = (rawObj) => {
  if (!rawObj || typeof rawObj !== "object") return null;
  return {
    ...rawObj,
    story_title: rawObj.story_title || "",
    story_desc: rawObj.story_desc || rawObj.story_description || "",
    story_content: rawObj.story_content || "",
    story_url: rawObj.story_url || "",
    story_url_text: rawObj.story_url_text || "",
    video_link: rawObj.video_link || rawObj.video_url || rawObj.video || "",
    dev_mobile: rawObj.dev_mobile || rawObj.mobile || "",
    dev_email: rawObj.dev_email || rawObj.email || "",
    fellow_developers: rawObj.fellow_developers || rawObj.team_members || rawObj.developers || "",
    tech_seva: rawObj.tech_seva || rawObj.tech_seva_projects || "",
    what_we_build: rawObj.what_we_build || rawObj.services_offered || rawObj.services || "",
    book_price: rawObj.book_price ? Number(rawObj.book_price) : 100,
    razorpay_key_id: rawObj.razorpay_key_id || rawObj.key_id || rawObj.razorpay_key || rawObj.rzp_key_id || "",
  };
};

const EMPTY_DEP = formatDependency({});

const parseList = (value, fallback = []) => {
  if (!value) return fallback;
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch (e) {
      /* fall through */
    }
  }
  return null;
};

const getEmbedVideoUrl = (url) => {
  if (!url) return null;
  try {
    let videoId = "";
    if (url.includes("youtube.com/watch")) {
      const m = url.match(/[?&]v=([^&#]+)/);
      videoId = m ? m[1] : "";
    } else if (url.includes("youtu.be/")) {
      videoId = url.split("youtu.be/")[1]?.split("?")[0];
    } else if (url.includes("youtube.com/shorts/")) {
      videoId = url.split("youtube.com/shorts/")[1]?.split("?")[0];
    } else if (url.includes("youtube.com/embed/")) {
      return url;
    }
    if (videoId) return `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`;
    return url;
  } catch (e) {
    return url;
  }
};

const BLUE = "#1a73e8";
const BLUE_DARK = "#0b57d0";
const BLUE_SOFT = "#e8f0fe";
const BORDER = "#d2e3fc";
const HARSHIT_INSTAGRAM_URL = "https://www.instagram.com/harshit_._agrawal_.__/?hl=en";
const AMOGH_INSTAGRAM_URL = "https://www.instagram.com/amoghshastry/?hl=en";
// Contact details shown on the builder cards. A row is only shown when its value is filled in.
// Format: display text and the number to dial.
const HARSHIT_PHONE = { display: "+91 82997 21019", dial: "+918299721019" };
const HARSHIT_EMAIL = "harshitagra8092@gmail.com";
const AMOGH_PHONE = { display: "+91 81970 59617", dial: "+918197059617" };
const AMOGH_EMAIL = "amoghshas3@gmail.com";
const HARSHIT_HANDLE = "@harshit_._agrawal_.__";
const AMOGH_HANDLE = "@amoghshastry";
const IG_GRADIENT = ["#feda75", "#fa7e1e", "#d62976", "#962fbf", "#4f5bd5"];

const BUILT_ITEMS = [
  { icon: "swap_horiz", t: "Web to iOS and Android", d: "Built and ported the whole Expo mobile app from the SadhanaGPT web app." },
  { icon: "phone_android", t: "Whole app interface", by: "Amogh Shastry", d: "Amogh built the whole app interface, from the first screen to the last." },
  { icon: "dashboard", t: "Dashboard", d: "Smooth activity slider and a 2-month date strip." },
  { icon: "auto_awesome", t: "Sadhna AI assistant", d: "Log by voice or text, with an editable confirm card before anything is saved." },
  { icon: "grading", t: "Marks and My Marking Scheme", d: "Marks window plus your own marking scheme." },
  { icon: "visibility", t: "Bird's Eye view and ranks", d: "See the whole picture of your sadhana, and where you stand." },
  { icon: "tune", t: "Custom activities", d: "Add and manage activities that fit your own sadhana." },
  { icon: "insights", t: "AI analysis", d: "AI-assisted analysis of your sadhana progress." },
  { icon: "file_download", t: "PDF / Excel / CSV export", d: "Take your reports out in the format you need." },
  { icon: "notifications", t: "Push-ready notifications", d: "Notification support built into the app." },
  { icon: "account_circle", t: "Profile photo", d: "Personalise your profile with your own photo." },
  { icon: "palette", t: "App icon and branding", d: "The app icon and overall look and feel." },
];
const BUILT_PREVIEW_COUNT = 6;

const namePrefix = (n) => String(n || "").trim().toLowerCase().slice(0, 4);

function Section({ children, style }) {
  return (
    <View style={[{ backgroundColor: "#fff", borderWidth: 1, borderColor: BORDER, borderRadius: 24, padding: 20, gap: 14 }, style]}>
      {children}
    </View>
  );
}

function SectionTitle({ title, subtitle }) {
  return (
    <View>
      <Text style={{ fontSize: 20, fontWeight: "700", color: "#1f2937" }}>{title}</Text>
      {subtitle ? <Text style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>{subtitle}</Text> : null}
    </View>
  );
}

// Instagram-coloured call to action. Used for the "Follow" buttons so they are easy to spot.
function InstagramCTA({ label, onPress }) {
  return (
    <Pressable onPress={onPress} className="active:opacity-90" accessibilityRole="button" accessibilityLabel={label}>
      <LinearGradient
        colors={IG_GRADIENT}
        start={{ x: 0, y: 1 }}
        end={{ x: 1, y: 0 }}
        style={{
          borderRadius: 16,
          paddingVertical: 15,
          paddingHorizontal: 16,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          shadowColor: "#d62976",
          shadowOpacity: 0.35,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
          elevation: 4,
        }}
      >
        <Icon name="camera_alt" size={20} color="#fff" />
        <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

function InfoRow({ icon, text, onDark }) {
  return (
    <View className="flex-row items-center" style={{ gap: 10 }}>
      <View className="items-center justify-center rounded-full" style={{ width: 28, height: 28, backgroundColor: onDark ? "rgba(255,255,255,0.18)" : BLUE_SOFT }}>
        <Icon name={icon} size={16} color={onDark ? "#fff" : BLUE} />
      </View>
      <Text style={{ flex: 1, fontSize: 14, fontWeight: "600", lineHeight: 20, color: onDark ? "#fff" : "#1f2937" }}>{text}</Text>
    </View>
  );
}

// tone "dark" is for blue cards (translucent white), tone "light" is for white cards.
function ContactRow({ icon, label, value, onPress, tone = "dark" }) {
  const light = tone === "light";
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center rounded-2xl active:opacity-80"
      style={{ gap: 12, padding: 14, backgroundColor: light ? BLUE_SOFT : "rgba(255,255,255,0.12)", borderWidth: 1, borderColor: light ? BORDER : "rgba(255,255,255,0.22)" }}
      accessibilityRole="link"
      accessibilityLabel={`${label}: ${value}`}
    >
      <Icon name={icon} size={20} color={light ? BLUE : "#fff"} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: light ? "#6b7280" : "#bfdbfe", fontSize: 10, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" }}>{label}</Text>
        <Text style={{ color: light ? "#1f2937" : "#fff", fontSize: 14, fontWeight: "700" }} numberOfLines={1}>{value}</Text>
      </View>
      <Icon name="open_in_new" size={16} color={light ? BLUE : "rgba(255,255,255,0.7)"} />
    </Pressable>
  );
}

export default function StoryBehindSadhanaGpt() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { userDetails } = useUser();

  const passedDep = useMemo(() => {
    try {
      return params?.dependency ? formatDependency(JSON.parse(String(params.dependency))) : null;
    } catch (e) {
      return null;
    }
  }, [params?.dependency]);

  const [loading, setLoading] = useState(!passedDep);
  const [dependency, setDependency] = useState(passedDep || EMPTY_DEP);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isStoryExpanded, setIsStoryExpanded] = useState(false);
  const [isBuiltExpanded, setIsBuiltExpanded] = useState(false);

  const [inquiryName, setInquiryName] = useState("");
  const [inquiryPhone, setInquiryPhone] = useState("");
  const [inquiryMessage, setInquiryMessage] = useState("");
  const [isSubmittingInquiry, setIsSubmittingInquiry] = useState(false);

  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Prefill the inquiry form from the logged-in user.
  useEffect(() => {
    if (userDetails?.name && !inquiryName) setInquiryName(userDetails.name);
    const ph = userDetails?.mobile || userDetails?.phone;
    if (ph && !inquiryPhone) setInquiryPhone(String(ph));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDetails?.user_id]);

  // Nobody is logged in: there is no profile to fetch, so stop waiting for it.
  useEffect(() => {
    if (userDetails && !userDetails.user_id) setLoading(false);
  }, [userDetails]);

  // Always refresh from the backend (same as web), keeping whatever was passed in until it answers.
  useEffect(() => {
    if (!userDetails?.user_id) return;
    const userType = userDetails.user_type || userDetails.role || userDetails.type;
    const endpoint = userType === "counsellor" || userType === "counselor" ? "/counslor-user-profile" : "/user-profile";

    getRequest(endpoint, { user_id: userDetails.user_id }, (response) => {
      const res = response?.data;
      const dataObj = res?.data || res || {};
      const depObj =
        dataObj.dependency ||
        dataObj.db_dependency ||
        dataObj.user?.dependency ||
        dataObj.user?.db_dependency ||
        res?.dependency ||
        res?.db_dependency ||
        {};
      if (depObj && typeof depObj === "object" && Object.keys(depObj).length > 0) {
        const formatted = formatDependency(depObj);
        if (formatted) {
          setDependency(formatted);
        }
      }
      setLoading(false);
    });
  }, [userDetails?.user_id]);

  // ---- Project inquiry ---- //
  const handleSendProjectInquiry = () => {
    const name = inquiryName.trim();
    const phone = inquiryPhone.trim();
    const msg = inquiryMessage.trim();
    if (!msg) {
      showToast("Please enter your project details before submitting.", "error");
      return;
    }
    setIsSubmittingInquiry(true);
    postRequest(
      "/submit-project-inquiry",
      {
        name: name || "Devotee / Supporter",
        message: msg,
        user_id: userDetails?.user_id || null,
        email: userDetails?.email || "",
        phone: phone || userDetails?.mobile || userDetails?.phone || "",
      },
      (res) => {
        setIsSubmittingInquiry(false);
        const rData = res?.data || res;
        if (rData?.status === 1) {
          showToast("Thank you! Your project inquiry has been submitted.", "success");
          setIsProjectModalOpen(false);
          setInquiryMessage("");
        } else {
          showToast(rData?.message?.[0] || "Failed to send inquiry.", "error");
        }
      }
    );
  };

  // ---- Derived data ---- //
  // The idea-and-thinking team is fixed. Anyone extra the backend lists is added after them.
  const thinkingTeam = (() => {
    let backendList = [];
    if (dependency.fellow_developers) {
      const parsed = parseList(dependency.fellow_developers);
      if (parsed) backendList = parsed;
      else if (typeof dependency.fellow_developers === "string")
        backendList = dependency.fellow_developers.split(",").map((i) => i.trim()).filter(Boolean);
    }
    const have = new Set(TEAM_THINKING.map((d) => namePrefix(d.name)));
    const nameOf = (d) => (typeof d === "string" ? d : d?.name || d?.title || "");
    const extras = backendList.filter((d) => !have.has(namePrefix(nameOf(d))) && !/manv|manav/i.test(nameOf(d)));
    return [...TEAM_THINKING, ...extras];
  })();

  const backendSeva = dependency.tech_seva ? parseList(dependency.tech_seva) || [] : [];
  const techSevaList = backendSeva.length > 0 ? backendSeva : DEFAULT_TECH_SEVA;
  const whatWeBuildList = dependency.what_we_build ? parseList(dependency.what_we_build) || [] : [];

  const hasVideoUrl = Boolean(
    dependency.video_link &&
      typeof dependency.video_link === "string" &&
      !["", "null", "undefined"].includes(dependency.video_link.trim())
  );
  const embedVideoUrl = hasVideoUrl ? getEmbedVideoUrl(dependency.video_link) : null;

  const fullStory = (dependency.story_content || "").trim();
  const isLongStory = fullStory.length > 220;
  const displayStory = isLongStory && !isStoryExpanded ? `${fullStory.slice(0, 220).trim()}...` : fullStory;

  // Only offer WhatsApp when the backend gave a real number (no placeholder numbers).
  const devDigits = String(dependency.dev_mobile || "").replace(/[^0-9]/g, "");
  const whatsappUrl =
    devDigits.length >= 8
      ? `https://wa.me/${devDigits}?text=${encodeURIComponent("Hello Paramjeet, I found you through SadhanaGPT and want to discuss a project.")}`
      : null;

  const openLink = (url) => Linking.openURL(url).catch(() => showToast("Could not open the link.", "error"));
  const openHarshitInstagram = () => openLink(HARSHIT_INSTAGRAM_URL);
  const openAmoghInstagram = () => openLink(AMOGH_INSTAGRAM_URL);

  const builtShown = isBuiltExpanded ? BUILT_ITEMS : BUILT_ITEMS.slice(0, BUILT_PREVIEW_COUNT);

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: "#f5f9ff" }}>
      {/* Top bar */}
      <View className="flex-row items-center justify-between px-4 py-3" style={{ backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: BORDER }}>
        <Pressable onPress={() => router.back()} className="flex-row items-center rounded-full px-3 py-1 active:opacity-70" style={{ gap: 6 }}>
          <Icon name="arrow_back" size={18} color="#6b7280" />
          <Text style={{ fontSize: 14, fontWeight: "600", color: "#6b7280" }}>Back</Text>
        </Pressable>
        <ContributeButton variant="small" initialAmount={dependency.book_price} razorpayKeyId={dependency.razorpay_key_id} />
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 18 }} showsVerticalScrollIndicator={false}>
        {/* Hearts Behind SadhanaGPT */}
        <Section>
          <SectionTitle title="Hearts Behind SadhanaGPT" subtitle="The idea and the thinking came first. Then it was built." />
          <View>
            <LinearGradient
              colors={[BLUE_DARK, BLUE, "#4285f4"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ borderRadius: 20, padding: 16, flexDirection: "row", alignItems: "center", gap: 14, shadowColor: BLUE, shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 }}
            >
              <View className="items-center justify-center rounded-full" style={{ width: 56, height: 56, backgroundColor: "#fff" }}>
                <Text style={{ color: BLUE, fontSize: 24, fontWeight: "900" }}>M</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: "#fff", fontSize: 20, fontWeight: "800", lineHeight: 26 }}>{HIGHLIGHT_NAME}</Text>
              </View>
            </LinearGradient>
          </View>
          <Text style={{ fontSize: 11, fontWeight: "700", color: BLUE, letterSpacing: 1, textTransform: "uppercase" }}>The idea and the thinking</Text>
          <View className="flex-row flex-wrap" style={{ gap: 8 }}>
            {thinkingTeam.map((dev, idx) => {
              const devName = typeof dev === "string" ? dev : dev.name || dev.title || "Contributor";
              const devRole = typeof dev === "object" && dev.role ? dev.role : null;
              const isContact = /paramjeet/i.test(devName);
              return (
                <Pressable
                  key={`${devName}-${idx}`}
                  disabled={!isContact}
                  onPress={() => setIsContactOpen(true)}
                  className="flex-row items-center rounded-full active:opacity-80"
                  style={{ gap: 8, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: BLUE_SOFT, borderWidth: 1, borderColor: isContact ? BLUE : BORDER }}
                  accessibilityRole={isContact ? "button" : undefined}
                  accessibilityLabel={isContact ? `${devName}, tap to connect about a project` : undefined}
                >
                  <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: BLUE }}>
                    <Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>{devName.charAt(0).toUpperCase()}</Text>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: "600", color: "#1f2937" }}>
                    {devName}
                    {devRole ? <Text style={{ color: "#6b7280", fontWeight: "400" }}> {"·"} {devRole}</Text> : null}
                  </Text>
                  {isContact ? <Icon name="chat_bubble" size={14} color={BLUE} /> : null}
                </Pressable>
              );
            })}
          </View>
          <Text style={{ fontSize: 12, color: "#6b7280", lineHeight: 18 }}>Tap Paramjeet to connect about a project.</Text>
          <Text style={{ fontSize: 11, fontWeight: "700", color: BLUE, letterSpacing: 1, textTransform: "uppercase", paddingTop: 4 }}>Execution and building</Text>
          <View className="flex-row flex-wrap" style={{ gap: 8 }}>
            {[
              { name: "Harshit Agrawal", url: PORTFOLIO_URL },
              { name: "Amogh Shastry", url: AMOGH_INSTAGRAM_URL },
            ].map((dev) => (
              <Pressable
                key={dev.name}
                onPress={() => openLink(dev.url)}
                className="flex-row items-center rounded-full active:opacity-80"
                style={{ gap: 8, paddingLeft: 12, paddingRight: 14, paddingVertical: 7, backgroundColor: BLUE_SOFT, borderWidth: 1, borderColor: BLUE }}
                accessibilityRole="link"
                accessibilityLabel={`${dev.name}, opens in your browser`}
              >
                <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: BLUE }}>
                  <Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>{dev.name.charAt(0)}</Text>
                </View>
                <Text style={{ fontSize: 13, fontWeight: "700", color: BLUE_DARK }}>{dev.name}</Text>
                <Icon name="open_in_new" size={14} color={BLUE} />
              </Pressable>
            ))}
          </View>
          <Text style={{ fontSize: 12, color: "#6b7280", lineHeight: 18 }}>
            Tap Harshit to see his portfolio, or Amogh to see his Instagram.
          </Text>
        </Section>

        {/* Stats */}
        <View className="flex-row" style={{ gap: 10 }}>
          {STATS.map((s) => (
            <View key={s.label} style={{ flex: 1, backgroundColor: "#fff", borderWidth: 1, borderColor: BORDER, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 8, alignItems: "center", gap: 2 }}>
              <Text style={{ fontSize: 22, fontWeight: "900", color: BLUE }}>{s.value}</Text>
              <Text style={{ fontSize: 11, fontWeight: "500", color: "#6b7280", textAlign: "center" }}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Meet the builders */}
        <View style={{ gap: 4, paddingHorizontal: 4, paddingTop: 6 }}>
          <Text style={{ fontSize: 22, fontWeight: "800", color: "#1f2937" }}>Meet the builders</Text>
          <Text style={{ fontSize: 13, color: "#6b7280", lineHeight: 19 }}>
            The idea and the thinking came first. Harshit and Amogh turned it into an app. Follow along as they build.
          </Text>
        </View>

        {/* Harshit: builder of the app */}
        <LinearGradient colors={[BLUE_DARK, BLUE, "#4285f4"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 22, gap: 14 }}>
          <View className="self-start rounded-full px-3 py-1" style={{ backgroundColor: "rgba(255,255,255,0.2)" }}>
            <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700", letterSpacing: 1 }}>EXECUTION AND BUILDING</Text>
          </View>
          <View className="flex-row items-center" style={{ gap: 14 }}>
            <View className="items-center justify-center rounded-full" style={{ width: 64, height: 64, backgroundColor: "#fff" }}>
              <Text style={{ color: BLUE, fontSize: 28, fontWeight: "900" }}>H</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#fff", fontSize: 24, fontWeight: "800", lineHeight: 30 }}>Harshit Agrawal</Text>
              <Text style={{ color: "rgba(255,255,255,0.85)", fontSize: 13, fontWeight: "600" }}>Executor and builder of this app</Text>
              <Text style={{ color: "#bfdbfe", fontSize: 12, fontWeight: "700", marginTop: 2 }} numberOfLines={1}>{HARSHIT_HANDLE}</Text>
            </View>
          </View>
          <Text style={{ color: "rgba(255,255,255,0.92)", fontSize: 14, lineHeight: 22 }}>
            Spiritual at heart. He builds technology as seva, to bring values, devotion and discipline into everyday life.
          </Text>
          <InstagramCTA label="Follow Harshit on Instagram" onPress={openHarshitInstagram} />
          {HARSHIT_PHONE.dial ? <ContactRow icon="call" label="Call" value={HARSHIT_PHONE.display} onPress={() => openLink(`tel:${HARSHIT_PHONE.dial}`)} /> : null}
          {HARSHIT_EMAIL ? <ContactRow icon="mail" label="Email" value={HARSHIT_EMAIL} onPress={() => openLink(`mailto:${HARSHIT_EMAIL}`)} /> : null}
        </LinearGradient>

        {/* Amogh: co-worker */}
        <View style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: BORDER, borderRadius: 28, padding: 22, gap: 14 }}>
          <View className="self-start rounded-full px-3 py-1" style={{ backgroundColor: BLUE_SOFT }}>
            <Text style={{ color: BLUE, fontSize: 11, fontWeight: "700", letterSpacing: 1 }}>EXECUTION AND BUILDING</Text>
          </View>
          <View className="flex-row items-center" style={{ gap: 14 }}>
            <View className="items-center justify-center rounded-full" style={{ width: 64, height: 64, backgroundColor: BLUE }}>
              <Text style={{ color: "#fff", fontSize: 28, fontWeight: "900" }}>A</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#1f2937", fontSize: 24, fontWeight: "800", lineHeight: 30 }}>Amogh Shastry</Text>
              <Text style={{ color: "#6b7280", fontSize: 13, fontWeight: "600", lineHeight: 19 }}>Executor and builder of the whole app interface</Text>
              <Text style={{ color: BLUE, fontSize: 12, fontWeight: "700", marginTop: 2 }} numberOfLines={1}>{AMOGH_HANDLE}</Text>
            </View>
          </View>
          <Text style={{ color: "#374151", fontSize: 14, lineHeight: 22 }}>
            He built the whole app interface, from the first screen to the last.
          </Text>
          <InstagramCTA label="Follow Amogh on Instagram" onPress={openAmoghInstagram} />
          {AMOGH_PHONE.dial ? <ContactRow tone="light" icon="call" label="Call" value={AMOGH_PHONE.display} onPress={() => openLink(`tel:${AMOGH_PHONE.dial}`)} /> : null}
          {AMOGH_EMAIL ? <ContactRow tone="light" icon="mail" label="Email" value={AMOGH_EMAIL} onPress={() => openLink(`mailto:${AMOGH_EMAIL}`)} /> : null}
        </View>

        {/* Technology in the service of devotion */}
        <LinearGradient colors={[BLUE_DARK, BLUE, "#4285f4"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 22, gap: 10 }}>
          <Icon name="self_improvement" size={30} color="#fff" />
          <Text style={{ color: "#fff", fontSize: 26, fontWeight: "800", lineHeight: 32 }}>Technology in the service of devotion</Text>
          {dependency.story_desc ? (
            <Text style={{ color: "rgba(255,255,255,0.92)", fontSize: 14, lineHeight: 22 }}>{dependency.story_desc}</Text>
          ) : null}
        </LinearGradient>

        {/* What we built */}
        <Section>
          <SectionTitle title="What we built" subtitle="Harshit's work on the SadhanaGPT mobile app, and Amogh's interface." />
          {builtShown.map((b) => (
            <View key={b.t} className="flex-row" style={{ gap: 12, backgroundColor: BLUE_SOFT, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: BORDER }}>
              <View className="items-center justify-center rounded-full" style={{ width: 36, height: 36, backgroundColor: "#fff" }}>
                <Icon name={b.icon} size={20} color={BLUE} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontWeight: "700", fontSize: 14, color: "#1f2937" }}>{b.by ? `${b.t} — ${b.by}` : b.t}</Text>
                <Text style={{ fontSize: 12, color: "#4b5563", lineHeight: 18 }}>{b.d}</Text>
              </View>
            </View>
          ))}
          <Pressable onPress={() => setIsBuiltExpanded((p) => !p)} className="flex-row items-center justify-center rounded-xl py-2 active:opacity-80" style={{ gap: 6, backgroundColor: BLUE_SOFT, borderWidth: 1, borderColor: BORDER }}>
            <Text style={{ color: BLUE, fontWeight: "700", fontSize: 13 }}>{isBuiltExpanded ? "Show less" : `Show all ${BUILT_ITEMS.length}`}</Text>
            <Icon name={isBuiltExpanded ? "expand_less" : "expand_more"} size={16} color={BLUE} />
          </Pressable>
        </Section>

        {/* Details that come from the backend (story, video, seva projects, services) */}
        {loading ? (
          <Section style={{ alignItems: "center", padding: 28 }}>
            <ActivityIndicator size="large" color={BLUE} />
            <Text style={{ color: "#6b7280", fontSize: 14, fontWeight: "500" }}>Loading details...</Text>
          </Section>
        ) : (
          <>
            {fullStory ? (
              <Section>
                <View className="flex-row items-center" style={{ gap: 8 }}>
                  <Icon name="menu_book" size={20} color={BLUE} />
                  <Text style={{ fontSize: 18, fontWeight: "700", color: "#1f2937" }}>{dependency.story_title || "The Story"}</Text>
                </View>
                <Text style={{ fontSize: 14, color: "#374151", lineHeight: 22 }}>{displayStory}</Text>
                {isLongStory && (
                  <Pressable onPress={() => setIsStoryExpanded((p) => !p)} className="flex-row items-center self-start rounded-xl px-4 py-2 active:opacity-80" style={{ gap: 6, backgroundColor: BLUE_SOFT, borderWidth: 1, borderColor: BORDER }}>
                    <Text style={{ color: BLUE, fontWeight: "700", fontSize: 13 }}>{isStoryExpanded ? "Show Less" : "Read Full Story"}</Text>
                    <Icon name={isStoryExpanded ? "expand_less" : "expand_more"} size={16} color={BLUE} />
                  </Pressable>
                )}
              </Section>
            ) : null}

            {hasVideoUrl && embedVideoUrl ? (
              <Section style={{ alignItems: "center" }}>
                <View className="flex-row items-center" style={{ gap: 8 }}>
                  <Icon name="videocam" size={20} color={BLUE} />
                  <Text style={{ fontSize: 16, fontWeight: "700", color: "#1f2937" }}>Watch the Story</Text>
                </View>
                <View style={{ width: 240, aspectRatio: 9 / 16, borderRadius: 32, overflow: "hidden", backgroundColor: "#000", borderWidth: 4, borderColor: "#1e293b" }}>
                  <WebView source={{ uri: embedVideoUrl }} allowsFullscreenVideo javaScriptEnabled style={{ flex: 1, backgroundColor: "#000" }} />
                </View>
              </Section>
            ) : null}

            <Section>
              <SectionTitle title="Our Work in Action" subtitle="Real software, serving real communities today." />
              {techSevaList.map((seva, idx) => {
                const title = seva.project_name || seva.name || seva.title || "Tech Seva Project";
                const desc = seva.description || seva.desc || "";
                const url = seva.url || seva.link || "";
                return (
                  <View key={idx} style={{ backgroundColor: BLUE_SOFT, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: BORDER, gap: 6 }}>
                    <Text style={{ fontWeight: "700", fontSize: 14, color: "#1f2937" }}>{title}</Text>
                    {desc ? <Text style={{ fontSize: 12, color: "#6b7280", lineHeight: 18 }}>{desc}</Text> : null}
                    {url && url !== "#" ? (
                      <Pressable onPress={() => openLink(url)} className="flex-row items-center self-start active:opacity-70" style={{ gap: 4 }}>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: BLUE }}>View Project</Text>
                        <Icon name="open_in_new" size={14} color={BLUE} />
                      </Pressable>
                    ) : null}
                  </View>
                );
              })}
            </Section>

            {whatWeBuildList.length > 0 && (
              <Section>
                <SectionTitle title="What We Can Build for You" subtitle="From idea to launch, with one dedicated team." />
                {whatWeBuildList.map((item, idx) => {
                  const emoji = item.icon || item.emoji || "";
                  const itemTitle = item.title || item.name || "Service";
                  const itemDesc = item.description || item.desc || "";
                  return (
                    <View key={idx} style={{ backgroundColor: BLUE_SOFT, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: BORDER, gap: 4 }}>
                      <View className="flex-row items-center" style={{ gap: 8 }}>
                        {emoji ? <Text style={{ fontSize: 16 }}>{emoji}</Text> : <Icon name="auto_awesome" size={16} color={BLUE} />}
                        <Text style={{ fontWeight: "700", fontSize: 14, color: "#1f2937", flex: 1 }}>{itemTitle}</Text>
                      </View>
                      {itemDesc ? <Text style={{ fontSize: 12, color: "#6b7280", lineHeight: 18 }}>{itemDesc}</Text> : null}
                    </View>
                  );
                })}
              </Section>
            )}
          </>
        )}

        {/* Why Work With Us */}
        <Section>
          <SectionTitle title="Why Work With Us" subtitle="Skilled developers who treat your project like a seva." />
          {WHY_US.map((w) => (
            <View key={w.t} className="flex-row" style={{ gap: 12, backgroundColor: BLUE_SOFT, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: BORDER }}>
              <View className="items-center justify-center rounded-full" style={{ width: 36, height: 36, backgroundColor: "#fff" }}>
                <Icon name={w.icon} size={20} color={BLUE} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontWeight: "700", fontSize: 14, color: "#1f2937" }}>{w.t}</Text>
                <Text style={{ fontSize: 12, color: "#4b5563", lineHeight: 18 }}>{w.d}</Text>
              </View>
            </View>
          ))}
        </Section>

        {/* Words from Those We Serve */}
        <Section>
          <SectionTitle title="Words from Those We Serve" subtitle="What our users say." />
          {TESTIMONIALS.map((t) => (
            <View key={t.by} style={{ backgroundColor: BLUE_SOFT, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: BORDER, gap: 8 }}>
              <Icon name="format_quote" size={22} color={BLUE} />
              <Text style={{ fontSize: 14, fontStyle: "italic", color: "#1f2937", lineHeight: 22 }}>{t.quote}</Text>
              <Text style={{ fontSize: 12, fontWeight: "600", color: "#6b7280" }}>{"— "}{t.by}</Text>
            </View>
          ))}
        </Section>

        {/* Open to chat: Harshit and Amogh */}
        <LinearGradient colors={["#1e1b4b", "#4c1d95", "#9d174d"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, padding: 22, gap: 14 }}>
          <View>
            <Text style={{ fontSize: 22, fontWeight: "800", color: "#fff" }}>Open to chat</Text>
            <Text style={{ fontSize: 14, color: "rgba(255,255,255,0.92)", marginTop: 6, lineHeight: 22 }}>
              Harshit and Amogh are open to chat and open to projects. DM your ideas to build and reach us via Instagram. Hare Krishna :)
            </Text>
          </View>
          <View style={{ gap: 10 }}>
            <InfoRow onDark icon="lightbulb" text="See what we are building next" />
            <InfoRow onDark icon="forum" text="DM your ideas. We are open to chat" />
            <InfoRow onDark icon="handshake" text="Open to projects. Let's build yours" />
          </View>
          <InstagramCTA label={`Follow ${HARSHIT_HANDLE}`} onPress={openHarshitInstagram} />
          <InstagramCTA label={`Follow ${AMOGH_HANDLE}`} onPress={openAmoghInstagram} />
        </LinearGradient>

        {/* Know about our other projects */}
        <Section>
          <SectionTitle title="Know about our other projects" subtitle="More of what Harshit and Amogh have built." />
          {OTHER_PROJECTS.map((p, idx) => (
            <View key={p.name || idx} style={{ backgroundColor: BLUE_SOFT, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: BORDER, gap: 6 }}>
              <Text style={{ fontWeight: "700", fontSize: 14, color: "#1f2937" }}>{p.name}</Text>
              {p.description ? <Text style={{ fontSize: 12, color: "#4b5563", lineHeight: 18 }}>{p.description}</Text> : null}
              {p.url ? (
                <Pressable onPress={() => openLink(p.url)} className="flex-row items-center self-start active:opacity-70" style={{ gap: 4 }} accessibilityRole="link">
                  <Text style={{ fontSize: 12, fontWeight: "700", color: BLUE }}>View project</Text>
                  <Icon name="open_in_new" size={14} color={BLUE} />
                </Pressable>
              ) : null}
            </View>
          ))}
          <Text style={{ fontSize: 14, color: "#374151", lineHeight: 22 }}>
            More projects and updates are on our Instagram profiles.
          </Text>
          <InstagramCTA label={`Follow ${HARSHIT_HANDLE}`} onPress={openHarshitInstagram} />
        </Section>

        {/* Your Contributions Matter */}
        <View style={{ backgroundColor: BLUE_SOFT, borderWidth: 2, borderStyle: "dashed", borderColor: BLUE, borderRadius: 24, padding: 24, alignItems: "center", gap: 10 }}>
          <Icon name="favorite" size={32} color={BLUE} />
          <Text style={{ fontSize: 20, fontWeight: "700", color: "#1f2937" }}>Your Contributions Matter</Text>
          <Text style={{ fontSize: 12, color: "#6b7280", textAlign: "center", lineHeight: 18 }}>
            To help us serve others. Every offering keeps SadhanaGPT free for devotees and funds new seva projects.
          </Text>
          <ContributeButton variant="full" buttonText="Offer Your Contribution" initialAmount={dependency.book_price} razorpayKeyId={dependency.razorpay_key_id} />
        </View>
      </ScrollView>

      {/* Contact window: opens when Paramjeet's name is tapped */}
      <Modal visible={isContactOpen} transparent animationType="fade" onRequestClose={() => setIsContactOpen(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 16 }}>
          <LinearGradient colors={["#0b3d91", BLUE]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, padding: 22, gap: 12 }}>
            <Pressable onPress={() => setIsContactOpen(false)} className="absolute rounded-full p-2" style={{ top: 12, right: 12, backgroundColor: "rgba(255,255,255,0.12)", zIndex: 5 }} accessibilityLabel="Close">
              <Icon name="close" size={18} color="#fff" />
            </Pressable>
            <View className="flex-row items-center" style={{ gap: 12, paddingRight: 30 }}>
              <View className="items-center justify-center rounded-full" style={{ width: 48, height: 48, backgroundColor: "#fff" }}>
                <Text style={{ color: BLUE, fontSize: 20, fontWeight: "900" }}>P</Text>
              </View>
              <Text style={{ flex: 1, color: "#fff", fontSize: 18, fontWeight: "800", lineHeight: 24 }}>{CONTACT_NAME}</Text>
            </View>
            <View>
              <Text style={{ fontSize: 22, fontWeight: "800", color: "#fff" }}>Have a project in mind?</Text>
              <Text style={{ fontSize: 14, color: "rgba(255,255,255,0.9)", marginTop: 4, lineHeight: 21 }}>Tell us what you need. We reply within 24 hours.</Text>
            </View>
            {whatsappUrl ? <ContactRow icon="chat" label="WhatsApp" value="Chat on WhatsApp" onPress={() => openLink(whatsappUrl)} /> : null}
            {dependency.dev_mobile ? <ContactRow icon="call" label="Call" value={String(dependency.dev_mobile)} onPress={() => openLink(`tel:${dependency.dev_mobile}`)} /> : null}
            {dependency.dev_email ? <ContactRow icon="mail" label="Email" value={String(dependency.dev_email)} onPress={() => openLink(`mailto:${dependency.dev_email}`)} /> : null}
            <Pressable
              onPress={() => {
                setIsContactOpen(false);
                setIsProjectModalOpen(true);
              }}
              className="flex-row items-center justify-center rounded-2xl active:opacity-90"
              style={{ gap: 8, paddingVertical: 14, backgroundColor: "#fff" }}
            >
              <Icon name="chat" size={16} color={BLUE} />
              <Text style={{ color: BLUE_DARK, fontWeight: "800", fontSize: 14 }}>Tell Us About Your Project</Text>
            </Pressable>
          </LinearGradient>
        </View>
      </Modal>

      {/* Project inquiry modal (goes to the SadhanaGPT team through /submit-project-inquiry) */}
      <Modal visible={isProjectModalOpen} transparent animationType="fade" onRequestClose={() => setIsProjectModalOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 16 }}>
          <View style={{ backgroundColor: "#0b3d91", borderRadius: 24, padding: 24, gap: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" }}>
            <Pressable onPress={() => setIsProjectModalOpen(false)} className="absolute rounded-full p-2" style={{ top: 12, right: 12, backgroundColor: "rgba(255,255,255,0.1)", zIndex: 5 }}>
              <Icon name="close" size={18} color="#fff" />
            </Pressable>
            <View style={{ paddingRight: 28 }}>
              <Text style={{ fontSize: 20, fontWeight: "800", color: "#fff" }}>Tell Us About Your Project</Text>
              <Text style={{ fontSize: 12, color: "#bfdbfe", marginTop: 2 }}>Share a few details. We reply within 24 hours.</Text>
            </View>
            {[
              { label: "Your Name", value: inquiryName, set: setInquiryName, ph: "Enter your name", kb: "default" },
              { label: "Contact Number", value: inquiryPhone, set: setInquiryPhone, ph: "Enter your contact number", kb: "phone-pad" },
            ].map((f) => (
              <View key={f.label} style={{ gap: 4 }}>
                <Text style={{ fontSize: 11, fontWeight: "700", color: "#bfdbfe", textTransform: "uppercase", letterSpacing: 1 }}>{f.label}</Text>
                <TextInput value={f.value} onChangeText={f.set} placeholder={f.ph} placeholderTextColor="#9ca3af" keyboardType={f.kb} style={{ backgroundColor: "#fff", borderRadius: 12, padding: 12, fontSize: 14, color: "#1f2937", fontWeight: "500" }} />
              </View>
            ))}
            <View style={{ gap: 4 }}>
              <Text style={{ fontSize: 11, fontWeight: "700", color: "#bfdbfe", textTransform: "uppercase", letterSpacing: 1 }}>Project Details</Text>
              <TextInput value={inquiryMessage} onChangeText={setInquiryMessage} placeholder="Tell us about your project requirements..." placeholderTextColor="#9ca3af" multiline textAlignVertical="top" style={{ backgroundColor: "#fff", borderRadius: 12, padding: 12, fontSize: 14, color: "#1f2937", fontWeight: "500", height: 100 }} />
            </View>
            <Pressable onPress={handleSendProjectInquiry} disabled={isSubmittingInquiry} className="active:opacity-90" style={{ marginTop: 6, opacity: isSubmittingInquiry ? 0.75 : 1 }}>
              <LinearGradient colors={[BLUE, "#4285f4"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 16, paddingVertical: 14, paddingHorizontal: 20, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 }}>
                {isSubmittingInquiry ? <ActivityIndicator size="small" color="#fff" /> : <Icon name="send" size={16} color="#fff" />}
                <Text style={{ color: "#fff", fontWeight: "800", fontSize: 14 }}>{isSubmittingInquiry ? "Submitting Inquiry..." : "Submit Project Inquiry"}</Text>
              </LinearGradient>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {toast && (
        <View pointerEvents="none" style={{ position: "absolute", bottom: 30, left: 16, right: 16, alignItems: "center" }}>
          <View style={{ paddingHorizontal: 20, paddingVertical: 12, borderRadius: 16, borderWidth: 1, backgroundColor: toast.type === "error" ? "#fef2f2" : "#ecfdf5", borderColor: toast.type === "error" ? "#fecaca" : "#a7f3d0" }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: toast.type === "error" ? "#b91c1c" : "#065f46" }}>{toast.message}</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}
