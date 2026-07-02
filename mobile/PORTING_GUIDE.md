# Web → React Native (Expo) Porting Guide — SadhanaGPT

Goal: port each web screen from `../src/pages/**` into this Expo app under `app/**`,
keeping ALL logic/behavior identical, matching the Devotional Premium design, using the
shared mobile primitives below. Expo SDK 57, expo-router, NativeWind v4, Reanimated 4.

## Shared building blocks (import these)
- `Screen` — `../../src/components/Screen` — SafeArea + cream bg wrapper.
- `BottomNav` — `../../src/components/BottomNav` — `<BottomNav role="student" | "counsellor" />` (absolute, fixed at bottom). Add `pb-28` on the scroll content so it isn't covered.
- `Icon` — `../../src/components/Icon` — `<Icon name="home" size={24} color={COLORS.primary} />`. `name` is the SAME Material Symbol name the web used (snake_case); the adapter maps it.
- `COLORS`, `SAFFRON_GRADIENT`, `activityVisual` — `../../src/theme`.
- Services: `getRequest, postRequest, postRequestWithFile` — `../../src/services/api` (async; same signatures as web).
- `processResponse` — `../../src/utils/apiUtils`.
- `useUser` — `../../src/hooks/useUser` — replaces web `useOutletContext()`. Usage: `const { userDetails, update, logout } = useUser();`
- storage — `../../src/lib/storage` (`getUserDetails/setUserDetails/clearUserDetails`) replaces `localStorage`.

(Adjust the relative depth of imports to the file's folder, e.g. from `app/counsellor/mentee/[id].jsx` use `../../../src/...`.)

## Element mapping
| Web | React Native |
|---|---|
| `<div>` | `<View>` |
| `<p> <span> <h1..h3> <label>` | `<Text>` (ALL visible text MUST be inside `<Text>`) |
| `<button onClick>` | `<Pressable onPress>` (or `TouchableOpacity`) |
| `<img src>` | `<Image source={{uri}}>` from `react-native` |
| `<input>` | `<TextInput>` |
| `<textarea>` | `<TextInput multiline>` |
| `<select>` | a `Pressable` that opens a `Modal` list (no native select) |
| CSS `linear-gradient` / `.saffron-gradient` | `<LinearGradient colors={SAFFRON_GRADIENT} .../>` from `expo-linear-gradient` |
| `backdrop-blur` | `<BlurView intensity={20}/>` from `expo-blur`, or a semi-opaque overlay |
| Material Symbols `<span className="material-symbols-outlined">x</span>` | `<Icon name="x" />` |
| framer-motion `motion.div` / `AnimatePresence` | `moti` `MotiView` (or plain View if simple) |
| SVG charts (MiniChart) | `react-native-svg` (`Svg, Path, Line, Defs, LinearGradient, Stop`) |
| `<iframe>` YouTube | `react-native-webview` `WebView` OR a thumbnail `Pressable` opening `Linking.openURL` |
| scrolling page | wrap content in `<ScrollView className="flex-1">` |

## Navigation
- `useNavigate()` → `useRouter()` from `expo-router`; `navigate('/x')` → `router.push('/x')`, `navigate(-1)` → `router.back()`.
- `useParams()` → `useLocalSearchParams()`.
- Route paths are identical to the web routes (e.g. `/student/dashboard`, `/counsellor/mentee/123`).

## Styling with NativeWind
- `className="..."` works on RN core components (View/Text/Pressable/Image/ScrollView/TextInput). Use the SAME Devotional Premium tokens as web: `bg-background`, `bg-surface-container-lowest`, `border border-hairline`, `text-tertiary`, `text-on-surface`, `text-outline`, `text-primary`, `font-serif-header`/`font-display`/`font-headline-md`, `font-body-md`, `text-label-sm`, `rounded-2xl`, `rounded-full`, etc.
- Fonts: serif headings use `font-display` / `font-serif-header` / `font-headline-md`; body uses default (Plus Jakarta Sans). RN has no `font-weight`→family link, so pick the family class that encodes the weight (`font-sans-bold`, `font-label-md`, etc.).
- Card shadow: use `style={{ shadowColor:'#2a1e16', shadowOpacity:0.05, shadowRadius:30, shadowOffset:{width:0,height:10}, elevation:4 }}`.
- No `active:scale-[0.98]` support reliably → use Pressable's `className` with `active:opacity-90` (opacity works).
- No `fixed`; use `absolute` + parent `flex-1`.

## Logic — DO NOT CHANGE
Keep every state var, effect, handler, API endpoint/params/field name (respect misspellings
like `acitivity`, `lable`, `counsller`), validation, and data mapping. Lists stay data-driven.
Only the presentation layer and the web-only APIs above get translated. `fetch()` (Gemini) works as-is in RN.

## File conventions
- Default-export a component. Route files live under `app/` mirroring the web route.
- Toasts: there is no web toast; use a simple state-driven banner or `Alert.alert` for errors — keep the same success/error messages.
