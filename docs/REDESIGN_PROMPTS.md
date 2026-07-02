# SadhanaGPT — UI Redesign Prompt Pack (Google Stitch)

**Aesthetic:** Devotional Premium — warm saffron / gold / cream, serene and reverent, premium temple-calm feel. A deliberate move away from the current generic Google-blue SaaS look toward something soulful that matches the Krishna-consciousness theme.

**Tool:** Google Stitch (text-to-UI). Workflow below.

---

## How to use this pack

1. **Start a new mobile project in Stitch.** Paste **PROMPT 0 (Design System)** first as the app description / theme. This teaches Stitch the colors, type, and mood.
2. **Generate screens one at a time.** For each screen, paste its prompt. Stitch generates one screen per prompt best.
3. **If Stitch loses the look between generations,** prepend the **STYLE TOKEN** (one-liner below) to any screen prompt to re-anchor it.
4. Iterate with follow-ups like *"make the cards warmer,"* *"add a subtle lotus watermark,"* *"increase corner radius."*

**STYLE TOKEN** (prepend when needed):
> *Style: Devotional Premium — warm cream background (#FBF7EF), saffron primary (#F58220), gold accents (#D4A24E), deep maroon (#6B1E1E), warm ink text (#2A1E16); elegant serif headings (Fraunces/Cormorant), clean sans body (Plus Jakarta Sans/Inter); soft warm shadows, thin gold hairline borders, generous rounded corners, calm and reverent mood, subtle lotus/diya motifs. Mobile-first.*

---

## PROMPT 0 — Design System / Theme (paste first)

```
Design a mobile app called SadhanaGPT — a daily spiritual-practice (sadhana) habit
tracker for a Krishna-consciousness devotional community, with two roles: students
(devotees) and counsellors (mentors).

Establish a "Devotional Premium" design system, mobile-first:

COLORS
- Background: warm cream #FBF7EF with a faint paper texture
- Surface/cards: #FFFDF8 (soft ivory) with thin gold hairline borders #E7D4A8
- Primary: saffron/marigold #F58220 (use a soft saffron→gold gradient for key CTAs)
- Secondary accent: gold #D4A24E
- Deep accent: temple maroon #6B1E1E (headings, emphasis)
- Text: warm near-black #2A1E16 (primary), muted clay #8A7A6A (secondary)
- Success: tulsi sage green #4E7C59
- Alert: terracotta red #B23A2E

TYPOGRAPHY
- Headings: an elegant high-contrast serif (Fraunces / Cormorant / Marcellus feel)
- Body & UI: a clean humanist sans (Plus Jakarta Sans / Inter)
- Generous line-height, calm hierarchy, no shouting

STYLE
- Soft, warm diffused shadows (no harsh black); thin gold dividers
- Rounded corners: cards ~24px, buttons pill-shaped
- Sparse, tasteful devotional motifs: a faint lotus, a diya (oil lamp) flame, a tulsi
  leaf, a conch — used as subtle watermarks/accents, never cluttered
- Mood: serene, premium, reverent — like a beautifully crafted meditation/temple app
- Thin line icons; soft golden-hour radial glows behind hero areas
- A persistent bottom navigation bar with 4 tabs, pill-shaped active state in saffron

Output mobile screens. Keep it elegant and uncluttered.
```

---

# AUTH & ONBOARDING

## 1. Login (`/`)
**Today:** Cream gradient screen, logo, "Hare Krishna" heading, subtitle "Track your habits, stay consistent," a "Continue with Google" pill button, an OR divider, and a "Login with Email" button. Captures `?ref=` referral links. Generic blue/orange.

```
Design the Login screen for SadhanaGPT (Devotional Premium theme). Centered vertical
layout on a warm cream background with a soft golden radial glow and a faint lotus
mandala watermark behind the logo. Top: a refined circular app logo/emblem. Below it a
large serif greeting "Hare Krishna" in deep maroon, and a calm sans subtitle "Track
your sadhana, stay consistent." Primary button: full-width pill "Continue with Google"
with the Google glyph, saffron→gold gradient, soft shadow. An elegant "or" divider with
thin gold hairlines. Secondary button: outlined pill "Login with Email" with a mail icon,
gold border. Footer: small reverent tagline. Serene, spacious, premium.
```

## 2. Email Login — OTP (`/email-login`)
**Today:** Two-step card. Step 1 = email input + "Receive OTP" (rust button). Step 2 = email confirmation + 6-digit OTP input (letter-spaced) + "Verify & Login" + "use different email." Toasts at bottom.

```
Design a two-step Email OTP login screen for SadhanaGPT (Devotional Premium theme).
Warm cream background, centered ivory card with thin gold border and soft shadow, app
emblem and small serif "Hare Krishna" title above. STEP 1: a labeled email input
(rounded, cream fill) and a full-width saffron pill button "Receive OTP". STEP 2: a line
confirming "OTP sent to <email>", a single 6-digit code input with wide letter-spacing
and large centered digits, a "Verify & Login" saffron pill button, and a subtle text
link "Use a different email". A quiet "Back to Google login" link at the bottom. Include
a success toast and an error toast style (sage green / terracotta). Calm and trustworthy.
```

## 3. Auth Loading / Google Callback (`/oauth-success`)
**Today:** Centered spinner + "Finishing login…".

```
Design a minimal full-screen loading state for SadhanaGPT (Devotional Premium theme).
Warm cream background, a softly glowing diya (oil-lamp) flame or a slowly rotating lotus
as the loader instead of a plain spinner, with a serif line "Finishing login…" in deep
maroon and a faint reassuring subtext. Serene, brief, premium.
```

## 4. Role Selection (`/onboarding`)
**Today:** "Tell us your role" heading, two large tap cards — "I am a Student" and "I am a Counselor" — each with an icon.

```
Design a role-selection screen for SadhanaGPT (Devotional Premium theme). Warm cream
background with a faint lotus watermark. A large serif heading "Tell us your path" in
deep maroon and a calm subtitle. Two large, tappable choice cards stacked vertically:
(1) "I am a Student" with a devotee/seedling line icon and a short helper line "Track my
daily sadhana"; (2) "I am a Counsellor" with a guiding-hands/lamp line icon and helper
"Mentor and guide devotees". Cards are ivory with gold hairline borders, soft shadow,
rounded 24px, with a saffron glow + gold ring on press. Spacious and reverent.
```

## 5. Student Onboarding — Step 2 (`/student/onboarding-step-2`)
**Today:** Sticky header "Step 2 of 3" with progress bars, form (Name, Email, Mobile, DOB), a security note, a counsellor search field with live dropdown (checkmark when selected), sticky "Continue" button.

```
Design an onboarding details form (Step 2 of 3) for a Student in SadhanaGPT (Devotional
Premium theme). Sticky top: a back chevron, "Step 2 of 3" label, and a slim 3-segment
progress bar (2 filled in saffron→gold). Heading: serif "Tell us a bit more" with calm
subtitle "This personalises your spiritual journey." Form fields (rounded cream inputs
with gold focus ring): Full Name, Email, Mobile, Date of Birth. A small lock-icon privacy
note. A gold divider, then a "Find your counsellor" search input with a live results
dropdown; show a selected state with a sage-green check badge and an error state in
terracotta. Sticky bottom: full-width saffron pill "Continue". Elegant, uncluttered.
```

## 6. Counsellor Onboarding — Step 2 (`/counsellor/onboarding-step-2`)
**Today:** "Almost there," progress dots (step 2 of 2), form (Name, Email, Mobile, Birthday, Temple/Center dropdown), sticky "Continue to Dashboard."

```
Design an onboarding form (final step) for a Counsellor in SadhanaGPT (Devotional Premium
theme). Sticky top with back chevron and a 2-dot progress indicator (2nd active, saffron).
Heading: serif "Almost there" with subtitle "Complete your counsellor profile." Rounded
cream inputs with gold focus ring: Full Name, Email, Mobile Number, Birthday, and a
"Temple / Centre" dropdown (with a temple/spire line icon). Sticky bottom: full-width
saffron pill "Continue to Dashboard" with a disabled gray state. Warm, calm, premium.
```

---

# STUDENT APP

## 7. Student Dashboard (`/student/dashboard`)
**Today:** "Activities" header + notification bell; a horizontal 30-day date strip (today highlighted); optional "Enable Reminders" banner; a vertical list of activity cards (chanting, reading, hearing, sleep, wake) each with icon, progress, and Pending/Completed status; floating "+" button; bottom nav.

```
Design the main Student Dashboard for SadhanaGPT (Devotional Premium theme) — a daily
sadhana tracker. Warm cream background with a faint golden-hour glow at the top. Header:
serif greeting line and a notification bell with a gold dot badge. Below: a horizontal
scrollable 30-day date strip of rounded date pills; today is highlighted with a saffron→
gold gradient pill. Optional slim banner "Enable daily reminders" with a diya icon. Main:
a vertical list of sadhana activity cards (Chanting/japa, Scripture Reading, Hearing
Lectures, Wake-up, Rest) — each ivory card has a tinted round icon, the activity name in
serif, a progress bar or count, a target, and a Pending/Completed pill (sage green when
done). A floating circular "+" button in saffron at bottom-right. Persistent bottom nav
(Home, Analytics, Inspiration, Profile) with saffron active tab. Serene, motivating,
uncluttered.
```

## 8. Student Analytics (`/student/analytics`)
**Today:** Header with back + "Analytics" + an "AI ANALYSIS" gradient pill; segmented tabs Weekly / 30 Days / Custom; custom date pickers; per-activity cards each with a big value, label, and an animated line chart with tooltip and trend badge.

```
Design a Student Analytics screen for SadhanaGPT (Devotional Premium theme). Header: back
chevron, serif "Analytics" title, and a small "Ask AI" pill (saffron→gold) with a spark
icon. A segmented control "Weekly | 30 Days | Custom" (active segment saffron). When
Custom: two date inputs (From / To) with an arrow between. Below: a vertical stack of
analytics cards, each ivory with gold hairline border — uppercase muted activity label,
a large serif metric value with unit (rounds, mins, pages), a soft trend badge (sage
"Improving" / muted "Stable"), and an elegant smooth line chart with a gentle gold→
transparent area fill, dashed gridlines, and a dark warm tooltip on touch. Calm, data-
focused, premium.
```

## 9. Inspiration (`/student/inspiration`)
**Today:** "Daily Wisdom" header + date + settings gear; horizontal filter pills (All/Quote/Video/Link/Image); infinite-scroll feed of cards — quote cards (left accent border, big italic quote, share), image cards (4:5, gradient overlay, share), YouTube cards (embed + red label), URL cards.

```
Design an Inspiration feed for SadhanaGPT (Devotional Premium theme) — daily devotional
wisdom. Header: serif "Daily Wisdom" with today's date beneath and a settings gear.
Horizontal filter pills "All / Quote / Video / Link / Image" (active pill saffron). An
infinite-scroll feed of varied content cards on warm cream:
- QUOTE card: ivory, a faint large quotation glyph in gold, the verse/quote in elegant
  serif italic, a small "Daily Wisdom" gold label, and a share icon.
- IMAGE card: tall 4:5 rounded image with a warm bottom gradient and a glassy share button.
- VIDEO card: a YouTube embed inside an ivory card with a small maroon "Lecture" label
  and a soft live dot.
- LINK card: ivory row with a gold link-icon chip, title, url preview, and a chevron.
Generous spacing, reverent, beautiful. Bottom nav with saffron active tab.
```

## 10. Student AI Chat (`/student/ai-chat`)
**Today:** Header with back, user name + "Cognitive Analysis" pulsing-dot status, settings; chat with AI bubbles (white, left) and user bubbles (blue, right); gradient AI avatar with lightning; markdown rendering (headers with colored bar, numbered cards, strength/improvement badges); suggestion chips; rounded input + send.

```
Design an AI chat screen for SadhanaGPT (Devotional Premium theme) — a spiritual coach
that analyses the devotee's sadhana. Header: back chevron, the user's name with a small
"Reflecting…" status and a soft pulsing gold dot, and a settings icon. Chat thread on
warm cream: AI messages as ivory bubbles (left) with a small saffron→gold circular avatar
showing a diya/lamp glyph; user messages as saffron bubbles (right) with cream text.
Render rich AI replies elegantly: serif section headings with a small gold bar, bullet
lists with gold dots, numbered insight cards, and soft badges for "Strength" (sage) and
"To improve" (gold). Below, a few suggestion chips ("Weekly reflection", "Improve my
japa", "Best daily routine"). Bottom: a pill input with a saffron circular send button,
plus a 3-dot typing indicator. Calm, encouraging, premium.
```

## 11. Student Profile (`/student/profile`)
**Today:** "My Profile" header; large circular avatar; name; Personal Info card (email + phone); My Mentors list with add button; Activity Reminders toggle + day stepper; App Feedback textarea + submit; red Logout button.

```
Design a Student Profile / settings screen for SadhanaGPT (Devotional Premium theme).
Warm cream background. Top: a large circular avatar with a soft gold ring and shadow, the
name in serif beneath, centered. Sections as ivory cards with gold hairline borders and
small uppercase muted labels:
- "Personal Info": rows for email and phone, each with a tinted round icon.
- "My Mentors": a list of mentor rows (avatar, name, temple/centre, chevron) with a
  saffron "+" add button.
- "Daily Reminders": a saffron toggle switch and, when on, a small stepper to choose the
  number of reminder days.
- "Share Feedback": a rounded textarea and a saffron submit pill.
A full-width "Log out" button in soft terracotta at the bottom. Bottom nav with saffron
active tab. Warm, orderly, premium.
```

## 12. Bottom Navigation (Student)
**Today:** Fixed white bar, rounded top corners, 4 tabs (Home, Analytics, Inspiration, Profile), active = blue.

```
Design a mobile bottom navigation bar for SadhanaGPT (Devotional Premium theme). A floating
ivory bar with large rounded top corners, thin gold top hairline, and a soft upward shadow.
Four tabs with thin line icons + tiny labels: Home, Analytics, Inspiration, Profile. The
active tab uses a saffron pill/glow behind its icon with maroon label; inactive tabs are
muted clay. Elegant and minimal.
```

---

# COUNSELLOR APP

## 13. Counsellor Dashboard — My Sadhana (`/counsellor/dashboard`)
**Today:** Same activity-tracker as the student dashboard but for the counsellor's own practice — "Activities" header + Personal Analytics chart button + bell; 30-day date strip; activity cards; FAB; bottom nav.

```
Design the Counsellor's personal "My Sadhana" dashboard for SadhanaGPT (Devotional Premium
theme) — the counsellor tracks their own daily practice here. Identical structure to the
devotee tracker: header with a serif title "My Sadhana", a chart icon button (personal
analytics) and a notification bell; a horizontal 30-day date strip with today highlighted
in saffron→gold; a vertical list of sadhana activity cards (icon, name, progress/count,
target, Pending/Completed pill); a floating saffron "+" button. Bottom nav with saffron
active tab. Warm, calm, premium.
```

## 14. Counsellor Analytics — Mentee Hub (`/counsellor/analytics`)
**Today:** "Hare Krsna, [Name]" greeting + gear + bell; large blue gradient "View Mentees" CTA; two mini cards (Rewards, Manage Labels); conditional red "Mentee Alerts" card; "Sub Counsellors" card; teal "Invite Students" referral card (copy/share); "My Groups" list with add button.

```
Design the Counsellor home/hub screen for SadhanaGPT (Devotional Premium theme) — the
command centre for managing devotees. Header: serif greeting "Hare Krishna, <Name>" with a
settings gear and bell. Below, a hero CTA card in a rich saffron→maroon gradient: "View
Mentees" with a group icon and chevron, soft glow. A 2-column row of smaller ivory cards:
"Rewards" and "Manage Labels", each with a tinted round icon. A conditional alert card in
warm terracotta: "Mentee Alerts — N need attention" with a gentle pulsing dot. A "Sub-
Counsellors" card for the team. A distinct gold/sage "Invite Devotees" referral card with
Copy Link and Share buttons. Then a "My Groups" section header with a saffron "+" and a
list of group cards (group image, name, member count, status). Bottom nav with saffron
active tab. Organised, warm, premium.
```

## 15. Personal Sadhana Analytics (`/counsellor/personal-analytics`)
**Today:** Back + "My Sadhana" title + bell; Weekly/30 Days/Custom tabs; date pickers; per-activity cards with big metric, trend badge, and animated line chart with tooltip.

```
Design a personal analytics screen titled "My Sadhana" for a Counsellor in SadhanaGPT
(Devotional Premium theme). Header: back chevron, centered serif title, bell. A segmented
control "Weekly | 30 Days | Custom" (active saffron); Custom reveals From/To date inputs.
A vertical stack of ivory analytics cards with gold hairline borders: uppercase muted
activity label, large serif metric value + unit, a soft trend badge (sage / muted), and an
elegant smooth line chart with gold→transparent area fill, dashed gridlines, and a warm
dark touch tooltip. Calm, premium, data-focused.
```

## 16. Add Content — Content Hub (`/counsellor/add-content`)
**Today:** Two tabs (Create / Library). CREATE: "Content Hub" title; "Publishing Mode" status; 4 round content-type buttons (Quote / Image / YouTube / URL); dynamic input per type (quote textarea w/ B-I-U toolbar + counter, image dropzone, YouTube field, URL field); "Manage Audience" with group toggles + label checkboxes; Publish + Cancel. LIBRARY: filter card (group / label / type dropdowns) + published feed (quote/image/youtube/url cards) + Load More.

```
Design a "Content Hub" screen for Counsellors in SadhanaGPT (Devotional Premium theme) to
publish daily inspiration to devotee groups. Top: serif "Content Hub" title and a two-tab
toggle "Create | Library", plus a small "Publishing" status with a soft pulsing gold dot.

CREATE tab: a row of four large round content-type selectors — Quote, Image, YouTube,
URL — the active one filled saffron with a small underline dot. A dynamic input area below:
for Quote, a rounded cream textarea with a simple B / I / U formatting toolbar and a
"0/500" counter; for Image, a dashed-border upload dropzone with preview; for YouTube and
URL, a single field with a leading icon. Then a "Choose Audience" section: wrap of
toggleable group pills, and for each selected group an expandable card with label
checkboxes (with a "Broadcast to all" hint). Bottom: full-width saffron "Publish" pill and
a quiet "Cancel".

LIBRARY tab: a soft gold filter card with dropdowns (Group, Label, Content Type), then a
feed of published items styled as elegant quote / image / video / link cards, and a
centered outlined "Load more" button. Warm, organised, premium.
```

## 17. Counsellor AI Chat — Mentee Analysis (`/counsellor/ai-chat`)
**Today:** Header back + "Mentee Analysis" / "AI Assistant"; chat with AI bubbles; rich markdown including **data tables** (student × chanting/reading/hearing/wake/sleep + weak/strong point + suggestion) with a CSV export button; numbered cards; pill input + send; loading dots.

```
Design an AI analysis chat for Counsellors in SadhanaGPT (Devotional Premium theme) — it
reviews many mentees' sadhana data and returns structured insights. Header: back chevron,
serif "Mentee Analysis" with "AI Assistant" subtitle. Chat thread on warm cream: AI replies
as ivory cards with a saffron→gold avatar (lamp glyph). Emphasise rich formatted output:
serif section headings with a gold bar; well-styled DATA TABLES (columns like Devotee,
Centre, Chanting, Reading, Hearing, Wake, Sleep, Weak point, Strong point, Suggestion) with
a soft cream header row, hairline gold dividers, horizontal scroll, and a small "Export CSV"
button top-right; numbered insight cards; bullet lists with gold dots. Bottom: a pill input
with saffron send button and a 3-dot typing indicator. Professional, warm, premium.
```

## 18. Counsellor Profile (`/counsellor/profile`)
**Today:** Same as student profile (avatar, name, Personal Info, My Mentors, Reminders toggle + day stepper, Feedback, Logout) but counsellor-flavoured, orange accents.

```
Design a Counsellor Profile / settings screen for SadhanaGPT (Devotional Premium theme).
Warm cream background. Large circular avatar with a soft gold ring, name in serif beneath,
centered. Ivory section cards with gold hairline borders and uppercase muted labels:
"Personal Info" (email, phone with tinted icons), "My Mentors" (mentor rows with avatar,
name, temple, chevron, and a saffron "+"), "Daily Reminders" (saffron toggle + day stepper),
and "Share Feedback" (textarea + saffron submit pill). A soft terracotta "Log out" button at
the bottom. Bottom nav with saffron active tab. Warm, orderly, premium.
```

## 19. Mentees List — All Mentees (`/counsellor/mentees`)
**Today:** Sticky header (back / "All Mentees" / Select-Clear); rounded search; horizontal filter pills (group, All Labels, dynamic labels); infinite list of student rows (avatar, name, group • label, view/edit icons, checkbox); a draggable blue floating action bar when rows are selected with AI Analysis / Assign / Export; modals for edit, bulk assign, AI date-range, download.

```
Design an "All Mentees" management list for Counsellors in SadhanaGPT (Devotional Premium
theme). Sticky header: back chevron, serif "All Mentees", and a "Select" / "Clear" text
action. A rounded cream search field. A horizontal row of filter pills: a Group selector,
"All Labels", and dynamic label pills (active pill saffron). A scrollable list of devotee
rows — circular avatar, name in serif, "group • label" in muted clay, a view (eye) icon,
an edit (pencil) icon, and a selection checkbox. When rows are selected, show a floating
rounded action bar in a saffron→maroon gradient with a small drag handle and buttons:
"AI Analysis", "Assign", "Export", plus a "Selected: N" counter. Include a bottom-sheet
modal style for Edit (group → label dropdowns) and a date-range AI Analysis sheet showing
selected avatars. Bottom nav. Warm, capable, premium.
```

## 20. Student Report (`/counsellor/mentee/:id`)
**Today:** Back + "Mentee Report"; student profile block (large avatar, name, group • label, 3-stat grid — birthday/join/email); tabs 7 Days / Month / Custom; per-activity animated charts; fixed bottom bar with "Counselling Notes" (indigo) + "Notify" (blue) buttons; notification modal.

```
Design a single-mentee Report screen for Counsellors in SadhanaGPT (Devotional Premium
theme). Header: back chevron, serif "Mentee Report". A profile block: large circular avatar
with gold ring, name in serif, "group • label" in saffron, and a 3-cell stat grid (Birthday,
Joined, Email) as small cream tiles. A segmented control "7 Days | Month | Custom" (active
saffron) with date inputs when Custom. Then per-activity analytics cards each with an
elegant smooth line chart (gold area fill, warm tooltip on touch). Fixed bottom action bar
with two pill buttons: "Counselling Notes" (maroon) and "Notify" (saffron). Include a
bottom-sheet "Send notification" modal with a textarea. Warm, focused, premium.
```

## 21. Mentee Conversation — Notes (`/counsellor/mentee/:id/conversation`)
**Today:** Sticky header "Conversation Logs"; small student info card; a meeting-date input + a rich-text notes editor (B/I/U + bullets toolbar, contenteditable area) + Save/Update button; a chronological list of past note cards (date badge, HTML note, edit/delete); empty state.

```
Design a "Conversation Logs" / counselling-notes screen for Counsellors in SadhanaGPT
(Devotional Premium theme). Sticky header with back chevron and serif title. A compact
mentee info card (small avatar circle, name, "Log a new discussion" subtitle). An editor
block: a meeting-date input, then a rich-text notes editor with a small formatting toolbar
(Bold, Italic, Underline, bullet list) above a roomy writing area, and a full-width maroon
"Save Log" pill. Below, a timeline of past note cards — each ivory with a gold date badge,
the formatted note text, and subtle edit/delete icons. Include a friendly empty state
("No logs yet") with a soft icon. Warm, calm, journal-like, premium.
```

## 22. Irregular Mentees (`/counsellor/irregular-mentees`)
**Today:** Sticky header "Irregular Mentees" + "Attention Required (count)"; loading state ("Analyzing sadhana patterns…"); list of mentee cards with avatar + pulsing red dot + reason badge + chevron; happy empty state ("Everything's Perfect!").

```
Design an "Irregular Mentees" attention list for Counsellors in SadhanaGPT (Devotional
Premium theme) — devotees falling behind on their sadhana. Sticky header: back chevron,
serif "Needs Attention" with a subtitle count. A list of tappable mentee cards on warm
cream: rounded-square avatar with a small soft pulsing terracotta dot, name in serif, a
terracotta reason pill ("missed japa", "low reading"), and a chevron. Include a calm
loading state ("Reflecting on sadhana patterns…") with a diya/lotus loader, and a warm,
reassuring empty state ("Everything's in harmony") with a sage-green check and lotus icon.
Compassionate, gentle, premium.
```

## 23. Group Mentees List (`/counsellor/group-mentees`)
**Today:** Header (back / "<Group> Mentees" / Clear); blue info banner; search; label filter pills (All Labels / Uncategorized=orange / labels); student rows (avatar, name, notification-bell indicator, view/edit, checkbox); draggable floating bar (AI Analysis / Alerts toggle / Change Label / Export); notification + assign modals.

```
Design a "Group Mentees" list for Counsellors in SadhanaGPT (Devotional Premium theme) —
devotees within one centre/group. Header: back chevron, serif "<Group> Mentees", and a
"Clear" action. A soft info banner (gold tint) explaining how to add members. A rounded
search field. Label filter pills: "All Labels" (saffron active), "Uncategorised" (distinct
gold), and dynamic label pills. A scrollable list of devotee rows (avatar, name in serif, a
small bell indicator when reminders are on, view/edit icons, checkbox). When selected, a
floating saffron→maroon gradient action bar with a drag handle and buttons: "AI Analysis",
"Alerts", "Change Label", "Export". Include bottom-sheet modals for notification settings
(big icon, description, toggle) and label reassignment. Warm, capable, premium.
```

## 24. Sub-Counsellors (`/counsellor/sub-counsellors`)
**Today:** Header "Sub Counsellors"; search by group; a sub-counsellor dropdown selector; info banner when one selected; infinite list of group cards (avatar, name, student-count + city stat chips, chevron); empty/loading/select-prompt states.

```
Design a "Sub-Counsellors" screen for Counsellors in SadhanaGPT (Devotional Premium theme)
— view the groups assigned to each sub-counsellor. Header: back chevron, serif title. A
rounded search field, and a prominent dropdown to pick a sub-counsellor (selected state in
saffron). When selected, a gold info banner shows their name + "Viewing assigned groups".
Below, a list of group cards: circular avatar, group name in serif, and gold stat chips
(student count with a people icon, city with a pin icon), plus a chevron. Include three
calm states: a "Select a sub-counsellor" prompt, a loading state, and a "No groups found"
empty state — each with a soft thin-line icon. Warm, organised, premium.
```

## 25. Under Construction (`/counsellor/rewards`, etc.)
**Today:** Animated pastel blobs; centered white circle with a construction icon + spinning gear; "Coming Soon" heading; description; Go Back / Go Home buttons.

```
Design a "Coming Soon" placeholder screen for SadhanaGPT (Devotional Premium theme). Warm
cream background with soft, slow-drifting gold/saffron glow orbs. Center: an ivory circular
medallion with a gentle gold ring holding a thin-line icon (a lotus bud or a small under-
construction/diya motif) with a slowly rotating gold accent. A serif "Coming Soon" heading
in deep maroon, a calm one-line description, and two pill buttons: outlined "Go Back" and
saffron "Go Home". Serene, charming, premium.
```

## 26. Bottom Navigation (Counsellor)
**Today:** Fixed white rounded-top bar; 4 tabs — My Sadhana, Analytics, Inspiration, Profile; active = blue.

```
Design the Counsellor bottom navigation bar for SadhanaGPT (Devotional Premium theme). A
floating ivory bar with large rounded top corners, thin gold top hairline, and a soft
upward shadow. Four tabs with thin line icons + tiny labels: My Sadhana, Analytics,
Inspiration, Profile. Active tab uses a saffron pill/glow with a maroon label; inactive
tabs muted clay. Elegant and minimal.
```

---

## Cross-cutting prompts (optional, reusable)

**Empty state (any list):**
```
Using the Devotional Premium theme, design a warm empty-state block: a soft ivory medallion
with a thin-line lotus/diya icon, a serif headline, a one-line muted message, and an optional
saffron pill action. Calm and reassuring.
```

**Toast / notification:**
```
Using the Devotional Premium theme, design success and error toasts: rounded pill, soft
shadow, leading icon — success in tulsi sage green, error in terracotta — warm and quiet.
```

**Modal / bottom sheet:**
```
Using the Devotional Premium theme, design a bottom-sheet modal: ivory sheet with a top
drag handle, large rounded top corners, gold hairline, a serif title, content area, and a
full-width saffron pill confirm button with a quiet cancel. Warm dim backdrop behind.
```
