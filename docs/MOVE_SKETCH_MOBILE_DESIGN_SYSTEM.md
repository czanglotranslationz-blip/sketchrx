# MoveSketch Mobile Design System

**Version 1.0**

This document defines the permanent design language, interaction philosophy, and product identity for the MoveSketch mobile application.

All future mobile UI decisions must follow this document.

This is **not** a collection of screen instructions. This is the core product identity.

Every screen, card, interaction, animation, layout, navigation pattern, spacing decision, and visual effect must align with this system.

**Implementation:** Android app lives in [`SketchRx/`](../SketchRx/). Theme tokens: [`SketchRx/app/src/main/res/values/colors.xml`](../SketchRx/app/src/main/res/values/colors.xml). Compliance audit: [`MOVE_SKETCH_MOBILE_DESIGN_AUDIT.md`](MOVE_SKETCH_MOBILE_DESIGN_AUDIT.md).

---

## 1. Product identity

### What MoveSketch is

MoveSketch is:

- a clinical rehab notebook
- a therapist workflow tool
- a modern exercise prescription workspace
- a tactile exercise sketch system

The app should feel: calm, tactile, hand-crafted, clinical, lightweight, focused, fast, personal.

It should feel like a therapist’s exercise notebook brought to life digitally.

### What MoveSketch is not

MoveSketch is **not**:

- a fitness influencer app
- a flashy AI startup
- a hospital EMR
- a generic SaaS dashboard
- a bodybuilding app
- a social media platform
- a gamified workout tracker

**Avoid:** neon colours, glassmorphism, excessive gradients, aggressive animations, glossy UI, over-technical enterprise styling.

---

## 2. Core UX philosophy

### Workflow first

MoveSketch is workflow-driven.

Primary user flow:

**Search → Add Exercise → Build Program → Adjust Dosage → Export/Send**

Everything should support this flow. Minimise unnecessary taps, navigation, reading, and complexity.

### Speed over decoration

Functionality is always visually dominant.

Decorative elements frame the experience, reinforce identity, and create warmth. They must **never** reduce usable screen space, compete with content, create clutter, or slow workflows.

### Mobile native first

The mobile app should **not** feel like a shrunk web app.

The app should feel: touch-first, swipe-friendly, compact, immediate, one-handed usable.

**Use:** bottom sheets, inline editing, sticky search, swipe actions, compact cards.

**Avoid:** excessive full-page navigation, desktop-style dashboards, large static panels, oversized cards.

---

## 3. Visual identity

### Core visual theme

The visual direction is **“Clinical rehab notebook.”**

Inspired by: exercise worksheets, therapist clipboards, paper handouts, pencil sketches, rehab notes.

The UI should feel: soft, paper-like, layered, minimal, human.

---

## 4. Visual hierarchy

### Priority order

The visual hierarchy must **always** be:

1. Search
2. Program building workflow
3. Exercise selection
4. Exercise cards
5. Navigation
6. Decorative background

Decorative elements should **never** dominate the interface.

### Functional dominance rule

Functional UI must occupy most of the screen.

**Target:** 80–90% functional content, 10–20% decorative framing.

The app should never feel poster-like, scrapbook-heavy, or art-project-like.

---

## 5. Background system

### Notebook background

The app uses a subtle notebook-paper background behind screens.

**Allowed:** faint paper texture, warm paper tint (same family as web `--paper`), extremely light anatomy doodles, faint notebook lines, tiny sketch marks.

**Opacity:** remain low. Recommended **0.04–0.10** maximum.

### Decorative rule

Background elements must feel almost subconscious. If the user consciously notices the background constantly, it is too strong.

### Torn paper usage

Torn paper is used **only** as framing, section separation, or navigation base.

It must **never** consume large vertical space, reduce functionality area, or dominate the layout.

**Maximum visual height:** 12–15% of screen.

---

## 6. Paper layer system

The app uses layered paper surfaces.

```
Background texture
    ↓
Main paper surface
    ↓
Cards
    ↓
Bottom sheets
    ↓
FAB
```

Every element should not sit on the same visual plane.

### Main surface

Main content sits on a soft paper sheet: off-white, subtle shadow, rounded corners, lightweight elevation. The main content area should visually float above the notebook background.

---

## 7. Colour system

Mobile colours **match the web app** (`src/app/globals.css`). Android resources live in `SketchRx/app/src/main/res/values/colors.xml`.

### Primary palette

| Token | Hex | Web CSS |
| --- | --- | --- |
| Paper | `#FAF8F3` | `--paper` |
| Paper elevated | `#FFFDF8` | `--paper-elevated` |
| Paper sheet | `#FFFDF7` | `.paper-sheet` |
| Ink | `#1A1814` | `--ink` |
| Ink muted | `#6B6660` | `--ink-muted` |
| Accent | `#2563EB` | `--accent` |
| Accent hover | `#1D4ED8` | `--accent-hover` |
| Accent container | `#DBEAFE` | tonal chips / highlights |
| Border | `rgba(26,24,20,0.13)` | `--border` |
| Rule lines | `#DBEAFE` @ ~55% | `--rule` |
| Margin line | `#FCA5A5` @ ~38% | `--margin-line` |

### Colour rules

**Avoid:** neon colours, hard black UI, off-brand purple/lavender chrome (legacy).

**Use:** warm paper backgrounds, **blue** primary actions (solid accent + white label, same as web CTAs), soft borders, readable ink tones.

---

## 8. Typography

### Typography personality

Typography should feel: editorial, clinical, refined, calm.

**Avoid:** overly futuristic fonts, gaming typography, overly rounded childish fonts.

### Size rules

| Role | Size |
| --- | --- |
| Screen title | 20–24px |
| Card title | 15–17px |
| Metadata | 12–14px |
| Buttons | 14–16px |
| Tiny labels | 11–12px |

### Typography rules

**Avoid:** giant headings, excessive bold text, too many font weights, all-caps sections.

**Use:** whitespace, hierarchy, muted metadata.

---

## 9. Mobile density rules

### Core principle

Mobile screens prioritise scan efficiency. The app should feel compact, fast, efficient.

### Target density

**Target:** 6–8 visible items per screen.

**Avoid:** giant cards, excessive padding, oversized empty space.

### Spacing rules

Reduce desktop spacing patterns by **20–30%**.

| Token | Value |
| --- | --- |
| Screen padding | 16px |
| Card gap | 8–10px |
| Section gap | 18–24px |

---

## 10. Exercise card system

### Compact first

Default exercise cards must remain compact.

**Default visible:** image, exercise name, short tags, quick add button.

**Hidden behind disclosure:** instructions, dosage, notes, contraindications, alternatives.

### Card height

**Target:** 72–96px. Avoid tall cards.

### Progressive disclosure

| Level | Surface |
| --- | --- |
| 1 | Compact card |
| 2 | Preview bottom sheet |
| 3 | Full detail/edit view |

Do **not** show everything immediately.

---

## 11. Search philosophy

Search is the **primary** interaction.

Search should remain accessible, visible, and lightweight.

**Use:** sticky search bars, compact filters, instant feedback.

**Avoid:** hidden search, deep filter menus, multiple search pages.

---

## 12. Navigation system

### Bottom navigation

Tabs: **Home**, **Exercises**, **Programs**, **Settings** (maximum 5 tabs).

### Navigation rules

Bottom navigation must: always show icons + labels, remain fixed, feel native, not consume excessive height.

### Tab switching

Tab transitions should feel like paper pages sliding sideways.

**Use:** direction-aware left/right slide, fast, subtle.

**Avoid:** bounce, zoom, flashy transitions.

---

## 13. Motion system

### Animation philosophy

Animations should feel: subtle, immediate, tactile, native.

Motion should support orientation, continuity, and clarity.

### Allowed animations

- horizontal page slides
- bottom sheet slides
- subtle card press scaling
- tiny opacity transitions

### Avoid

- large bounce effects
- dramatic fades
- long transitions
- over-animated UI
- flashy onboarding motion

---

## 14. Bottom sheets

Bottom sheets are the **primary** mobile interaction pattern.

**Use for:** exercise preview, dosage editing, notes, filters, quick actions.

Avoid unnecessary full-page navigation.

---

## 15. Program builder mode

Program Builder is the app’s core workflow — the “power feature.”

The experience should feel: focused, fast, fluid.

### Builder rules

Inside Program Builder:

- sticky search
- rapid adding
- drag reorder
- inline dosage editing
- compact rows
- live PDF preview access

**Avoid:** long forms, large cards, excessive scrolling.

---

## 16. Interaction rules

### Touch targets

| | Size |
| --- | --- |
| Minimum | 44px |
| Preferred | 48px |

### Swipe actions

**Allowed:** favourite, duplicate, remove from program.

Avoid dangerous destructive actions without confirmation.

### Haptics

Use subtle haptics for: add exercise, reorder, export, save.

Haptics should feel quiet, premium, supportive — never excessive.

---

## 17. Decoration rules

Decorative elements must **never** reduce readability, crowd screens, distract from actions, or compete with cards.

Background doodles should feel like subtle notebook marks — not illustrations.

---

## 18. Screen priority rules

Every screen should answer: **“What is the main action here?”**

That action should dominate visually.

| Screen | Main action |
| --- | --- |
| Exercises | Search |
| Program Builder | Add + reorder exercises |
| Programs | Continue/edit program |
| Settings | Configuration |

Avoid screens with multiple equal-priority sections.

---

## 19. Empty state philosophy

Empty states should feel: calm, lightweight, encouraging.

**Avoid:** giant illustrations, excessive explanation text.

**Use:** simple messaging.

Examples:

- “No exercises found.”
- “Try another search or filter.”

---

## 20. Performance philosophy

The app must feel lightweight and immediate.

**Prioritise:** smooth scrolling, fast search, compact rendering, minimal layout shifts.

**Use:** FlashList/FlatList (or RecyclerView on Android), image caching, lazy rendering, memoized rows.

---

## 21. Design non-negotiables

Permanent rules:

1. **Functionality always dominates decoration.**
2. **Search is the primary interaction.**
3. **Compact density is preferred over oversized layouts.**
4. **Bottom sheets are preferred over unnecessary navigation.**
5. **Exercise cards remain compact by default.**
6. **The app must feel clinical, calm, human, tactile** — never corporate SaaS.
7. **The app must feel intentionally mobile-native** — never like a desktop web app port.
8. **All decoration must remain subtle.** If decorative elements compete with functionality, reduce them.

---

## 22. What should never be added

Do **not** add:

- social feeds
- gamification
- achievement systems
- flashy AI assistants
- loud notifications
- busy dashboards
- aggressive gradients
- neon colours
- complicated onboarding flows

MoveSketch is focused clinical workflow software.

---

## 23. Final product goal

MoveSketch should feel like **a therapist’s exercise notebook, digitised carefully for modern mobile workflows.**

The experience should feel: **fast, calm, tactile, efficient, human, and clinically focused.**
