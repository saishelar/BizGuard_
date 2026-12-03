# BizGuard UI/UX Design Guide

Version 3, for the 7 Dec demo. This replaces version 2 (dark dashboard with orange accent).

**Direction:** a dark, calm, premium product in the style of modern research-platform sites such as bipsync.com. It uses near-black surfaces tinted green, one emerald/mint accent, soft radial glows, a honeycomb motif, Inter type and two-tone headlines. We borrow the *visual language* only: no copied logos, copy, images or video. BizGuard keeps its own name, words and content.

**Why it fits BizGuard:** the honeycomb reads as a protective lattice, a "guard". Green reads as "ready" and "verified", which is what the product measures. The calm dark surfaces suit a tool that must feel trustworthy and never alarming.

Every result screen still carries the notice **Readiness assessment, not certification.**

---

## 1. Principles (unchanged from v2)

1. **Show the reason.** Never show a label without its one-line reason beside it.
2. **One main action per screen.** The mint button is the next step. Everything else is quieter.
3. **Plain words.** "Add proof", not "Submit artefact".
4. **Colour is never the only signal.** Every status has a text label and an icon.
5. **Calm, not scary.** Gaps are "to do" items with a next step, not red alarms.
6. **Balanced density.** Cards for summaries, tables for lists.

---

## 2. Colour tokens

Two surface families: **dark** (default; app and most landing sections) and **light mint** (used for every other landing section, for rhythm).

| Token | Hex | Use |
| --- | --- | --- |
| `bg` | `#020403` | Page background (green-black) |
| `bg-2` | `#04120E` | Deep green panels, hero base |
| `surface` | `#0A1411` | Cards, inputs, navbar fallback |
| `surface-2` | `#0F1D18` | Raised, hover, table header |
| `border` | `rgba(166,243,214,.12)` | Card outlines and dividers |
| `border-strong` | `rgba(166,243,214,.22)` | Focused or active outlines |
| `text` | `#F4F8F6` | Main text on dark |
| `text-muted` | `#A9BAB3` | Secondary text on dark |
| `text-faint` | `#6E8079` | Captions, disabled only |
| `mint` | `#3BEBA8` | **Accent:** primary button, active nav, highlighted headline words |
| `mint-strong` | `#22C487` | Accent on light surfaces, links, focus ring |
| `mint-soft` | `#A6F3D6` | Soft highlight text, chips |
| `mint-wash` | `rgba(59,235,168,.12)` | Selected row, badge background |
| `on-mint` | `#04120E` | Text on mint buttons |
| `light` | `#F4FBF8` | Light section background |
| `light-text` | `#121715` | Text on light sections |
| `light-muted` | `#55635D` | Secondary text on light |

**Status colours.** Mint already means "good", so the other statuses use distinct hues:

| Token | Hex | Meaning |
| --- | --- | --- |
| `ok` | `#3BEBA8` | Applicable, verified, done |
| `info` | `#7CB8FF` | Potentially applicable, submitted |
| `review` | `#F2C94C` | Needs review, partial, due soon |
| `risk` | `#FF7A70` | Missing, expired, overdue |
| `neutral` | `#A9BAB3` | Not applicable, to do |

All text tokens pass 4.5:1 on `bg` and `surface`. `on-mint` on `mint` passes. On light sections, use `mint-strong` (not `mint`) for text.

### Glow recipe

Sections never use flat colour alone. Each dark section gets one or two soft radial glows placed off-centre:

```css
background:
  radial-gradient(800px 600px at 78% 40%, rgba(34,196,135,.10), transparent 70%),
  radial-gradient(600px 420px at 0% 30%, rgba(30,160,110,.14), transparent 70%),
  var(--bg);
```

---

## 3. Typography

- **One family: Inter** (self-hosted variable font). Weights 400 (text), 500 (labels, buttons), 600 (headings and numbers).
- Headings use negative tracking: `-0.025em` for h1 and h2.
- Scale: 13 caption · 15 table/body-small · 17 body · 20 card title · 32 section title · `clamp(40px, 6vw, 72px)` hero.
- Line height: 1.5 for text, 1.08 for the hero, 1.15 for other headings.
- Numbers use `font-variant-numeric: tabular-nums`.

### Two-tone headlines (signature)

Section titles are two short sentences. The **last sentence or word is mint**. It works because the second phrase carries the payoff:

> Know what applies. **Prove you're ready.**
> Profile. Prove. **Fix.**
> Your evidence is sensitive. **We keep it apart.**

Use it on landing sections and the sign-in panel only, not on every app screen.

---

## 4. Shape, spacing, depth

- Base unit 4px. Steps: 8, 12, 16, 24, 32, 48, 64, 96 (landing sections use 96px vertical padding).
- Radius: **16px** cards and buttons, 10px inputs, 999px chips and badges.
- Cards: `surface` at about 70% opacity, 1px `border`, no drop shadow. Depth comes from the glow behind, not from shadows.
- Icon tile: a 40px rounded square with `mint-wash` fill and a 1px `border`, holding one 20px line icon (1.5px stroke) in `mint`.
- Container: max 1200px, 24px side padding (16px mobile).
- Focus: 2px `mint-strong` outline, 2px offset, on everything interactive.

---

## 5. Signature elements

| Element | What it is | Where |
| --- | --- | --- |
| **Honeycomb field** | A hexagon lattice in perspective (tilted plane), lit by a mint radial glow that drifts slowly | Landing hero, sign-in panel |
| **Hex pattern (flat)** | A faint flat hex outline pattern, 6–8% opacity, faded with a radial mask | Light sections, empty states |
| **Glow** | Off-centre radial mint gradients (section 2) | Every dark section |
| **Chip** | A small pill with a dot, e.g. `● Profile`, floating near visuals | Hero, product previews |
| **Announcement pill** | Above the hero headline: "Semester 1 build · Readiness, not certification" | Landing hero |
| **Mint CTA** | A bright mint button with dark text and an arrow icon | One per screen |

Avoid: purple/blue gradients, glass on everything, emoji, fake logos, fake testimonials, invented statistics (label any sample number "sample").

---

## 6. Components

| Component | Rules |
| --- | --- |
| Primary button | `mint` fill, `on-mint` text, 44px high, 16px radius, weight 500, trailing arrow icon. Hover: brighten plus a soft mint glow. |
| Secondary button | Transparent, 1px `border-strong`, `text` colour. Hover: `surface-2`. |
| Ghost button | Bordered in `mint-strong` at 40%, mint text (e.g. "See how it works"). |
| Input | `surface` fill, 1px `border`, 10px radius, 44px high, label above, help text below. Focus: `mint-strong` ring. |
| Card | 16px radius, 1px `border`, translucent `surface`, 24px padding. |
| Badge | Pill, 13px, a 12% tint of its status colour as background, full-colour text, icon plus words. |
| Table | `surface-2` header, 52px rows, hairline dividers, hover `mint-wash`. |
| Navbar | 64px, sticky, frosted (`rgba(2,4,3,.72)` + `blur(14px)`), 1px bottom border. Condenses to 56px after 24px of scroll. |
| Toast | Bottom right, 4s, icon plus one sentence. |
| Empty state | Faint hex pattern, one sentence, one mint button. |

---

## 7. Status mapping (unchanged meaning, new colours)

| Meaning | Label | Colour | Icon |
| --- | --- | --- | --- |
| Applicability | Applicable | ok | check |
| Applicability | Potentially applicable | info | info circle |
| Applicability | Needs review | review | eye |
| Applicability | Not applicable | neutral | dash |
| Evidence | Verified | ok | shield check |
| Evidence | Submitted | info | upload |
| Evidence | Partial | review | half circle |
| Evidence | Missing | risk | empty circle |
| Evidence | Expired | risk | clock |
| Task | To do / In progress / Done | neutral / info / ok | circle / spinner / check |

---

## 8. Layout and navigation

**Public pages** (landing, sign-in, register): navbar with logo, then *How it works · Frameworks · Security* anchors on the right, plus **Sign in** (secondary) and **Get started** (mint).

**App** (signed in): the same frosted top bar:

```
[◆ BizGuard]  Overview  Profile  Frameworks  Evidence  Tasks  Schemes(Soon)       [Org name]  [Avatar ▾]
```

- Active link: `text` colour with a 2px mint underline. Inactive: `text-muted`.
- Screens not built yet show greyed out with a "Soon" chip.
- Admin users also see **Rules library**.
- Under 768px the links collapse into a menu button.
- The footer line on every app screen reads: "Readiness assessment, not certification. Not legal advice."

---

## 9. Screens

### 9.1 Landing page (public)

1. **Hero (dark).** Announcement pill; two-tone headline "Know what applies. **Prove you're ready.**"; one-paragraph explanation; **Get started** (mint) and **See how it works** (ghost). Behind it, the honeycomb field with a drifting mint glow and three or four floating chips (`● Profile`, `● Rules`, `● Evidence`, `● Score`).
2. **Problem (light).** "You have GST and Udyam. **What else applies?**" with a short paragraph.
3. **How it works (dark).** "Profile. Prove. **Fix.**": three cards, each with an icon tile, title, mint subtitle and two lines of text. Beside them, a preview card of the results screen (sample data, labelled "Sample").
4. **Frameworks (light).** DPDP, CERT-In directions, ISO/IEC 27001, MSME checklist, with type badges.
5. **Security (dark).** "Your evidence is sensitive. **We keep it apart.**" Points: row-level security per business, private file storage, hashed passwords, audit log.
6. **CTA band (deep green).** "See where your business stands. **In ten minutes.**" plus the mint button.
7. **Footer.** The readiness-not-certification notice.

### 9.2 Sign in and register

A split screen. Left: the honeycomb panel with a two-tone headline and the four-step flow. Right: the form on `bg`, at most 400px wide. Errors appear under each field with an icon.

### 9.3 to 9.7 App screens

Content and order are unchanged from v2 sections 7.2 to 7.7 (profile, results, framework detail, evidence panel, dashboard, tasks). Apply the new tokens:

- Results cards: 2-column grid of cards, status badge plus the reason in `text-muted`.
- Readiness number: 600 weight, 64–96px, `text` colour, with the % sign in `mint`.
- Bars: 8px, `surface-2` track, mint fill. The percentage text takes its status colour (below 40% `risk`, 40–69% `review`, 70% and up `ok`).

---

## 10. Motion

- **Hero:** the glow drifts slowly across the honeycomb (20s loop). Chips float 6px. This is the only ambient motion.
- **Scroll reveal** on landing sections: fade plus 16px rise, staggered by 60ms, once.
- **App:** motion only explains change, using 150–200ms fades and slides; the readiness bar animates from its old value to the new one.
- `prefers-reduced-motion`: turn all of it off.

---

## 11. Error screens (kept from v2, restyled)

The v2 table of error screens (400 to 504, offline, session ended, fallback) still applies. New look: a large outlined code in `text-faint`, the title, the message and a mint primary button, on `bg` with a faint flat hex pattern and one glow. Tone colours: 401, 403 and 429 use `review`; 400, 404 and 409 use `info`; 5xx use `risk`. The rules stay the same: no stack traces; another organisation's record shows as 404; focus moves to the title.

---

## 12. Copy and tone (unchanged)

Short sentences, active voice, no legal claims. Buttons are verbs ("Save and check", "Add proof", "Create task"). Say "may apply" or "potentially applicable", never "you must". Demo business: "Sharma Traders", retail, Maharashtra, 12 employees; DPDP readiness 56% (the documentation's worked example).

---

## 13. Accessibility checklist

- 4.5:1 contrast for text (3:1 at 24px and up). Mint text on light backgrounds uses `mint-strong`.
- Visible labels on every input. Status is never colour alone.
- Keyboard works everywhere, with a visible focus ring.
- Tap targets are at least 44px.
- Reduced motion is respected.
- Each screen has its own page title.

---

## 14. Build order

1. Tokens, Inter font, frosted navbar, buttons, inputs, cards, badges.
2. Landing page hero with the honeycomb field, then the remaining landing sections.
3. Sign-in and register split screens.
4. App shell plus existing screens (overview, library, admin rules).
5. Profile, then results, evidence, dashboard and tasks as they are built.
6. Error screens; then test at 375, 768 and 1280px.

---

## 15. Landing page v5 (matches the reference video)

The public landing page (`web/src/landing/`) follows a playful, scroll-driven reference site: its colours, section order and scroll behaviour, with BizGuard's own words, logo and content (no copied text, logos or photos). The app screens keep the dark theme above. Everything is scoped under `.lp` in `landing.css`.

- **Logo A:** lowercase "bizguard" in DM Sans Bold inside a rounded outline, in mint.
- **Palette (sampled from the video):** page `#D8FFE5`, bright mint shapes `#65FBA8`, purple text, buttons and footer `#481264`, dark green card `#2A996F`, pill track `#ADF7D1`, marquee `#4DE192`, coins `#93FFCD` with `#219262` labels. Feature card states: `#D6F3FB`, `#D7FFE9`, `#DEFFD4`, `#E4ECFB`, `#FBF9D6`.
- **Type:** Fraunces (sharp display serif, SOFT 0) for headings; DM Sans for body text.
- **Sections and effects, in order:**
  1. Hero (pinned): Three.js orthographic scene; 15 registration coins (GST, PAN, Udyam, DPDP...) drop with a bounce into a flat mint shield and pile up as you scroll. A rotating "Readiness, not certification" badge.
  2. Stacked card carousel: a dark green card with coloured cards peeking behind it, driven by the pill slider (`TrackSlider.tsx`): only the selected slot is filled, and the block slides to the next slot and takes that card's colour; the selected label sits in a hand-drawn double oval; hovering another slot reveals its label and draws the oval, which erases on leave; round arrow buttons overlap the bar ends.
  3. Disc marquee: marbled 3D discs slide one way, the giant "Prove your readiness with bizguard" line the other.
  4. Pinned feature card: scroll swaps its colour and content through five features, each with its own illustration.
  5. Stories carousel (illustrative examples, labelled as such): wider, centred layout with large quote and card stack.
  6. "Start Today" mint band that sticks to the top while the white panel (comparison table and 15-day plan) slides up over it.
  7. 15-day readiness plan: a purple-headed calendar you step through with arrows.
  8. Purple footer tucked under the page's rounded bottom; the giant logo (`FooterLogo.tsx`) appears as an empty thin outline and fills with mint from top to bottom while it scrolls up the screen (no pinning; starts as it enters, done as it nears the top, with scrub smoothing), then lifts up-left over a dark copy for a 3D shadow; tied to scroll and reversible; hover cards that reveal a button; link columns.
- **Sizing:** base sizes match the reference at a 1280px-wide window (80px hero headline, 1117px cards, 120px marquee). On desktop every size is multiplied by `--k` = 0.76 × window width / 1280 (0.66 to 1.3), set from JS, so the page keeps the same proportions on any screen. Phones (< 900px) use their own fixed sizes.
- **Hero coins:** the shield starts empty and the coins drop automatically about half a second after the 3D scene appears (timed by the real clock, not scroll).
- **Performance:** WebGL canvases pause off screen; reduced motion shows the final state; the 3D code loads only on `/`.
