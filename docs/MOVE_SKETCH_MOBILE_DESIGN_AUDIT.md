# MoveSketch Mobile Design System — Compliance Audit

**Date:** 2026-05-19  
**App:** `SketchRx/` (Android)  
**Spec:** [`MOVE_SKETCH_MOBILE_DESIGN_SYSTEM.md`](MOVE_SKETCH_MOBILE_DESIGN_SYSTEM.md) v1.0  

**Legend:** ✅ Compliant · ⚠️ Partial · ❌ Gap · 🔧 Fixed in token pass (2026-05-19)

---

## Executive summary

SketchRx already embodies most of the product identity: notebook background, paper content surface, compact exercise cards, bottom navigation with labels, bottom sheets for filters/edits, program builder with sticky search, and swipe actions. The main gaps were **Android lavender palette diverging from web**, **torn-nav strip slightly tall**, and **no explicit tab motion polish**.

**Token alignment (2026-05-19):** `colors.xml` / `values-night/colors.xml` aligned to web `globals.css` (warm paper, blue accent), dimens, typography, torn-nav height 120→96dp.

---

## Non-negotiables (§21)

| # | Rule | Status | Notes |
| --- | --- | --- | --- |
| 1 | Functionality dominates decoration | ✅ | Content surface + list-first layouts; doodles α 0.06–0.08 |
| 2 | Search is primary interaction | ⚠️ | **Exercises:** sticky search in app bar (`noScroll`). **Home:** search scrolls with `enterAlways` — consider pinning |
| 3 | Compact density preferred | ✅ | `exercise_card_min_height` 76dp; builder rows ~56dp min |
| 4 | Bottom sheets over navigation | ⚠️ | Sheets for filter, dosage, add-to-program, detail preview. **Gaps:** `ExerciseDetailFragment`, `ProgramBuilderFragment`, `CreateFragment` are full-screen overlays |
| 5 | Exercise cards compact by default | ✅ | `item_exercise.xml`; detail via `ExerciseDetailBottomSheet` / fragment |
| 6 | Clinical, calm, human — not SaaS | ✅ | **Web parity:** warm paper + blue accent (`#2563EB`), aligned with `globals.css` |
| 7 | Mobile-native, not web port | ✅ | Tab pager, torn nav, FAB, swipe rows, sheets |
| 8 | Decoration subtle | ✅ | Background doodles ≤0.08 α; grain scrim low |

---

## Section audit

### §1–2 Product identity & UX

| Item | Status | Evidence |
| --- | --- | --- |
| Clinical notebook feel | ✅ | `bg_notebook_sketch`, `include_notebook_background`, Newsreader + Nunito |
| Workflow-first | ✅ | Library → add → builder → export paths exist |
| Not fitness/gamified | ✅ | No social/gamification features |
| Bottom sheets / swipe | ✅ | Multiple `*BottomSheet.kt`, `SwipeableRowTouchHelper` |

### §5–6 Background & paper layers

| Item | Status | Evidence |
| --- | --- | --- |
| Notebook background | ✅ | `notebook_bg`, doodles, spiral holes |
| Doodle opacity 0.04–0.10 | ✅ | `include_notebook_background.xml` α 0.06–0.08 |
| Torn paper ≤15% screen | 🔧 | Was 120dp (~18% on 640dp); **now 96dp** (`torn_nav_strip_height`) |
| Paper layer stack | ✅ | Background → `include_mobile_content_surface` → cards → sheets → FAB |

### §7 Colour system

| Token (spec) | Status | Resource |
| --- | --- | --- |
| Paper `#FFFCF7` | 🔧 | `paper_surface` |
| Background lavender `#F6F0FA` | ✅ | `notebook_bg` |
| Accent lavender `#DCCCF2` | 🔧 | `accent_lavender` |
| Strong accent `#B99AE8` | 🔧 | `lavender_strong` / `accent` |
| Ink `#17151F` | 🔧 | `ink` |
| Muted `#6F6878` | ✅ | `ink_muted` |
| Border `#E5DFEB` | 🔧 | `border` |
| No neon / hard black | 🔧 | Removed `#2563EB` primary |

### §8 Typography

| Role (spec) | Status | Implementation |
| --- | --- | --- |
| Screen title 20–24sp | ✅ | `TitleLarge` 22sp |
| Card title 15–17sp | ✅ | `TitleMedium` 16sp; `item_exercise` 15sp |
| Metadata 12–14sp | ✅ | `BodySmall` 13sp |
| Buttons 14–16sp | ✅ | `LabelLarge` 15sp |
| Editorial / calm fonts | ✅ | Newsreader headings, Nunito body |
| Handwritten accent sparing | ⚠️ | Caveat on empty states — acceptable if rare |

### §9–10 Density & exercise cards

| Item | Status | Evidence |
| --- | --- | --- |
| Screen padding 16dp | ✅ | `screen_padding_horizontal` |
| Card gap 8–10dp | ✅ | `list_card_margin_bottom` 8dp |
| Section gap 18–24dp | ✅ | `section_gap` 20dp |
| Card height 72–96dp | ✅ | min 76dp, thumb 56dp + padding |
| Progressive disclosure | ✅ | Compact card → bottom sheets → detail fragment |
| 6–8 items per screen | ⚠️ | Device-dependent; carousels on home add horizontal density |

### §11 Search

| Screen | Status | Notes |
| --- | --- | --- |
| Exercises (`LibraryFragment`) | ✅ | Search + filter in app bar, pinned section |
| Home (`DashboardFragment`) | ⚠️ | Search in collapsing app bar — not always visible |
| Program builder | ✅ | `include_builder_search` in app bar |

### §12 Navigation

| Item | Status | Evidence |
| --- | --- | --- |
| Home, Exercises, Programs, Settings | ✅ | `menu_bottom_nav.xml` (4 tabs) |
| Icons + labels | ✅ | `labelVisibilityMode="labeled"` |
| Fixed bottom nav | ✅ | `include_torn_paper_bottom_nav` |
| Paper slide transitions | 🔧 | `PaperSlidePageTransformer` on tab pager |

### §13–14 Motion & bottom sheets

| Item | Status | Notes |
| --- | --- | --- |
| Subtle slides | 🔧 | Tab pager + sheet defaults; transformer adds depth |
| No bounce/zoom | ✅ | No exaggerated animators found |
| Sheets for preview/edit/filter | ✅ | 10+ bottom sheet classes |
| Avoid flashy onboarding | ✅ | No heavy onboarding motion |

### §15 Program builder

| Item | Status | Evidence |
| --- | --- | --- |
| Sticky search | ✅ | Search in `AppBarLayout` |
| Drag reorder | ✅ | `ItemTouchHelper` in `ProgramBuilderFragment` |
| Inline dosage edit | ✅ | `EditDosageBottomSheet`, text button on row |
| Compact rows | ✅ | `item_program_builder_exercise.xml` |
| PDF preview | ✅ | `ProgramPdfPreviewBottomSheet` |
| Full-screen overlay | ⚠️ | Builder is overlay nav — acceptable for focused mode |

### §16 Interactions

| Item | Status | Evidence |
| --- | --- | --- |
| Touch targets ≥44dp | ✅ | `min_touch_target` 48dp; quick-add 44dp |
| Swipe favourite/duplicate/remove | ✅ | Library + programs + builder |
| Haptics on key actions | ⚠️ | FAB, add, dashboard taps; **export/save/reorder** — extend `Haptics.kt` usage |
| Destructive confirm | ⚠️ | Verify delete flows in program swipe |

### §17–19 Decoration & empty states

| Item | Status | Notes |
| --- | --- | --- |
| Doodles don’t compete | ✅ | Low α, corners only |
| Empty states calm | ✅ | `no_exercises` + hint; no giant art |
| Handwritten empty title | ⚠️ | Minor — still lightweight |

### §20 Performance

| Item | Status | Notes |
| --- | --- | --- |
| RecyclerView lists | ✅ | Library, builder, programs |
| Image loading | ⚠️ | Audit Coil/Glide caching in adapters (not blocking) |
| Memoized rows | ⚠️ | `ListAdapter` + DiffUtil in places — spot-check hot paths |

### §22–23 Out of scope (correctly absent)

No social feeds, gamification, AI assistant chrome, or loud dashboards — **compliant**.

---

## Recommended follow-ups (priority)

1. **Home sticky search** — Pin dashboard search like library (`layout_scrollFlags` on greeting only, `noScroll` on search).
2. **Haptics coverage** — Call `Haptics` on builder reorder end, PDF export, program save.
3. **Exercise detail** — Prefer sheet for preview; reserve full fragment for edit-only if needed.
4. **Tablet density** — Review carousel + `content_max_width` on large screens for 6–8 vertical items.
5. **Night mode QA** — Visual pass after lavender token change.

---

## Files changed (token alignment)

- `SketchRx/app/src/main/res/values/colors.xml`
- `SketchRx/app/src/main/res/values-night/colors.xml`
- `SketchRx/app/src/main/res/values/dimens.xml`
- `SketchRx/app/src/main/res/values/styles_typography.xml`
- `SketchRx/app/src/main/java/com/rehabsketch/app/MainNavActivity.kt`
- `SketchRx/app/src/main/java/com/rehabsketch/app/ui/shell/PaperSlidePageTransformer.kt`
