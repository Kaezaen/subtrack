# Subtrack v1.1.0 · Soft Native Finance

**Status** · Phase 11B exploration for visual approval, 2026-12-10. This proposal builds on the accepted product and architecture planning in [Phase 11](PHASE-11.md). The three previous visual directions were rejected by the owner. Phase 12 begins after the owner approves the visual direction and its key choices.

## Owner preferences and art direction

Use soft neutrals, spacious and clean composition, restrained rounded groups, and a friendly personal-finance tone. Let iOS-inspired grouping and interaction inform the experience. Keep navigation close to the task, distinguish recorded subscription prices from estimates, and show enough information to make a decision without a second tap. Use space, alignment, and the importance of each figure to create hierarchy.

The existing Subtrack name, recurring-arrow symbol, lowercase wordmark, and tagline **Know what you pay. Control what you spend.** are retained. The mark stays green in the compact shell and the stable favicon is reused in the study. Light and dark treatments change the mark's contrast. The active palette governs actions and selection. The main pages carry the brand discreetly. The tagline belongs in About and release materials where it adds context.

[Design gallery](../test-results/phase-11b/index.html) · [Interactive prototype](../test-results/phase-11b/prototype/index.html) · [Design review](../test-results/phase-11b/design-review.md)

## Reference moodboard

The moodboard uses original sample fragments and links to the material studied. Reference product artwork was kept outside the prototype. Apple's Wallet and Health visuals and Things' product collage were accessible. Craft's product page was accessible, while its standalone editor illustration could not be opened by the reference tool. Apple Settings informed the study through its platform guidance. References contribute design principles, with compositions developed for Subtrack's own usage.

| Reference                                                                                | Visual lesson used here                                                                                                                                 |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Apple Wallet](https://www.apple.com/wallet/)                                            | The balance surface gives its main amount a single location and clear purpose. Group one estimate with subordinate annual and active-count information. |
| [Apple Health](https://www.apple.com/health/)                                            | A chart is easier to use with a named measure, timeframe, and related details. Attach the projection range and data alternative to the chart surface.   |
| [Apple Settings](https://developer.apple.com/design/human-interface-guidelines/settings) | Group short rows by user task and keep a predictable destination cue. Separate reset from ordinary device and appearance settings.                      |
| [Copilot Money](https://www.copilot.money/)                                              | Keep exact totals near chart context and use category hues as cues. Put explicit names and amounts immediately beside the category color.               |
| [Things 3](https://culturedcode.com/things/features/)                                    | Use date headings and understated row grouping in the upcoming list. Let optional fields and filters open on demand.                                    |
| [Craft](https://www.craft.do/)                                                           | Keep one editing task organized around a title and legible inputs. Let the add sheet preserve the workspace behind it and offer obvious dismissal.      |

[Open the moodboard](../test-results/phase-11b/moodboard/index.html) · [Moodboard capture](../test-results/phase-11b/moodboard/reference-moodboard.png) · [Apple tab bar guidance](https://developer.apple.com/design/human-interface-guidelines/tab-bars)

## Color and typography

The three palette candidates use the same content, order, typeface and viewport in each controlled comparison. **Morning Mist** is the recommendation. Its blue-grey summary is clear against the canvas and the existing green mark stays recognizable. Soft Linen is warmer and has the strongest measured light action contrast. It is closer to the stable app's warm green identity. Cloud Lavender is more expressive, with stronger violet emphasis across selection and surfaces. The final choice belongs to the owner.

| Palette        | Mode  | Canvas / surface / secondary      | Primary / supporting / text       |
| -------------- | ----- | --------------------------------- | --------------------------------- |
| Morning Mist   | Light | `#F5F6F9` / `#FFFFFF` / `#E8EDF5` | `#526FAD` / `#B8D1C0` / `#252A34` |
| Morning Mist   | Dark  | `#1C232E` / `#262F3C` / `#303D50` | `#A9BCE4` / `#759A88` / `#E9EEF7` |
| Soft Linen     | Light | `#F6F4F0` / `#FFFEFC` / `#EBE7DF` | `#486C58` / `#D3C5AD` / `#2D312E` |
| Soft Linen     | Dark  | `#232824` / `#2C332E` / `#37443C` | `#AECAB3` / `#A4977C` / `#EDF0EB` |
| Cloud Lavender | Light | `#F6F5FA` / `#FFFFFF` / `#EAE7F3` | `#7565AA` / `#C5D7D2` / `#302D3B` |
| Cloud Lavender | Dark  | `#252333` / `#2F2B40` / `#3B3450` | `#C7B7EB` / `#83A39B` / `#F0ECF8` |

The Soft Linen action shifted from `#587B68` to `#486C58` to give the filled white label more margin. Neutral dark surfaces retain layered value and softer accents. The Morning Mist light action label contrast is 4.96:1 and the dark action label contrast is 7.49:1. All sampled palette pairs met the 4.5:1 normal text or 3:1 focus/control targets used in the script. [Palette matrix](../test-results/phase-11b/index.html#palettes) · [Recorded ratios](../test-results/phase-11b/verification.json)

| Semantic role          | Morning Mist light                 | Morning Mist dark                             | Use                                                                         |
| ---------------------- | ---------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------- |
| Primary action         | `#526FAD` with white               | `#A9BCE4` with `#1D2A45`                      | Add, confirm, continue                                                      |
| Selection              | `#E5EDF9` with `#38568D`           | `#35465F` with `#D4E2FC`                      | Navigation, date, period                                                    |
| Success                | `#E5F0E9` with `#30684F`           | `#314B46` with `#A9DCC2`                      | Active and confirmed states                                                 |
| Warning                | `#F7EFDA` with `#745320`           | `#504231` with `#F6D49B`                      | Partial totals, paused records, retry                                       |
| Destructive            | `#FAE9EC` with `#A03646`           | `#542F3B` with `#FFC0C5`                      | Reset, delete, account removal                                              |
| Information            | `#E8EFF8` with `#365E91`           | `#354760` with `#BBD6FB`                      | Context and account guidance                                                |
| Category visualization | Blue, lilac, sand, sage, and slate | Same hue families with dark surface treatment | Category segments and service avatars, paired with visible names and values |

### Browser-rendered type study

| Option        | Observation and recommendation                                                                                                                                                                                                                                                                              |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Inter**     | Recommended. In the rendered specimen the supporting labels remain legible at 13 px and the tabular IDR numbers stay aligned across amounts. The long service name wraps without crowding the value. Preserve one family and use an approved self-hosted subset if it meets coverage and size requirements. |
| **Geist**     | Current release font and a strong alternative. It produces similarly aligned figures and slightly different spacing in labels. Retaining it avoids a font asset change and is the simplest plan if Inter's visual gain is marginal.                                                                         |
| **System UI** | Rendered with the Windows system stack. The long name wraps later in this sample, which demonstrates a platform-dependent layout tradeoff. Use the stack as fallback. Browser, OS, and localization checks are needed before relying on its exact proportions.                                              |

The full Inter variable artifact is 352,240 bytes and the existing Geist Latin file is 29,400 bytes. These are artifact sizes, separate from the proposed production font budget. Avoid adding a display family. Use tabular numerals, 29–32 px page titles, 36–44 px for the primary figure, 18–19 px section headings, and 14–16 px body and inputs. Prefer 12–14 px supporting text and test denser dates, charts, and mobile tab labels at their actual sizes. The system specimen resolves local platform fonts and ships no proprietary Apple font. [Inter](https://rsms.me/inter/) · [Desktop type specimen](../test-results/phase-11b/typography/desktop.png) · [Mobile type specimen](../test-results/phase-11b/typography/mobile.png)

## Component and layout decisions

| Token            | Proposed use                                                                                                                                                                                                               |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Grouped surfaces | Around 22 px radius for a bounded summary, chart or dialog. Use simple separators and transparent lists for continuous readings. Settings groups use 17 px.                                                                |
| Controls         | 13 px inputs, 12 px buttons, restrained hover/selected fills, and a visible 3 px focus ring. Touch actions target 44 px or more where practical. Calendar cells and small chart labels need separate narrow-screen review. |
| Spacing          | 17 px mobile page inset, 46 px desktop page inset, and 20–32 px between major sections. Keep row spacing comfortable for touch without repeating metadata labels.                                                          |
| Material         | Opaque surfaces and a quiet canvas. Elevation is confined to dialogs and feedback banners. Status text accompanies hue, with a separate destructive treatment.                                                             |

Specimens cover primary, secondary, icon, hover, focused, disabled and destructive controls, inputs and invalid feedback, selects, segments, subscription rows, avatars, statuses, metrics, empty states, dialogs, mobile sheets, selected navigation, and account entry. [Component specimens](../test-results/phase-11b/prototype/index.html?page=components)

**Desktop.** Use a 216 px rail with a 68 px collapsed or tablet variant. Put the five destinations in one group. Use one active highlight. Place the account mode at the bottom of the rail, with Settings as the destination for account management. The future Connected treatment uses the same slot for account identity and save status. Mobile account controls open from Settings. A top-nav alternative saves rail width but would compete with period, add, and account actions across the five tools. The rail keeps the workspace orientation clear.

**Mobile.** Use one fixed, edge-aligned tab bar with all five labeled destinations, an active state, and safe-area padding. The current drawer works and can offer taller labels during expansion. The tab bar removes its extra open action and keeps daily destinations visible. Reserve scroll space under the tab bar, hide it when a modal sheet takes the top layer, and use a visible close action and keyboard alternative. Real keyboard and safe-area tests remain a Phase 12 gate.

| Page          | Proposed reading order and interactions                                                                                                                                                                                                                                                                         |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overview      | One monthly estimate with subordinate annual and active count. Date-grouped upcoming rows and 7/30-day control come next on mobile. The category distribution uses a compact segmented strip with adjacent exact values. Desktop adds the compact category and subscription column without framing every block. |
| Subscriptions | A searchable desktop table and a grouped mobile list. Show original price and next billing date first, with explicit inactive states and accessible overflow actions. Open combined filters and sort when needed. Detail, edit, pause, cancel, reactivate and delete are represented without writing data.      |
| Calendar      | Month controls and grid precede details and the scheduled monthly total. Dots indicate occupied dates. The grid exposes event counts and supports arrow movement in the prototype. The selected day's payment rows preserve original amounts and missing conversions.                                           |
| Analytics     | Projection and period controls open the page. Draw a zero-based grouped-month series with labeled known values, a partial-start cue, explicit missing-rate context, and a data table. Category, ranking, frequency and insight follow.                                                                          |
| Settings      | Account, Preferences, Data & privacy, About, and Reset each use short grouped rows. Existing light/dark/system, currency, rates, week start, backup, restore, recovery and reset roles remain represented. Reset is visually separate.                                                                          |
| Add/Edit      | A centered desktop dialog and bottom sheet on mobile. Start with essential fields, preview the billing anchor and frequency, and disclose optional fields. Keep dismissal and actions reachable when the body scrolls.                                                                                          |

## Account concepts and motion

Account entry is optional. Settings shows the current Guest workspace and a separate future connection entry. Welcome gives Guest and Google clear choices and explains storage. Connected shows an example account, with export and deletion entries. Import review identifies the destination, current cloud matches, and a possible duplicate. The chosen duplicate outcome changes the confirmation count. A separate consent checkbox enables sample confirmation. Loading, failure, and sign-out have their own states. All identity and storage actions are simulations with synthetic data. Phase 12 implements the Guest experience first. Production sign-in and persistence remain governed by the approved planning foundation. [Account concepts](../test-results/phase-11b/index.html#account)

Use immediate pressed feedback and direct segmented selection, without delayed navigation. The native dialog uses a short opening transition and Escape closes it. Reduce motion to a static transition. Start the mobile form with the heading focused, preserve an explicit close action, and restore focus to the trigger. Keep errors adjacent to fields and announce saving/loading clearly. During application implementation, verify focus across browser navigation, native on-screen keyboards, safe-area devices, nested cancellation, and user-controlled theme changes. [Interaction review](../test-results/phase-11b/design-review.md)

## Financial integrity and verification

The three palettes and all core concepts use the same 10 synthetic records. The verified v1.0.0 domain modules supplied recurring, projection, calendar, currency, and display values. The monthly normalized known subtotal is **IDR 325,000.00 plus €4.00 awaiting conversion**. The annual projection is **IDR 3,900,000.00 plus €48.00 awaiting conversion**. The next seven days show **IDR 259,000.00 plus €4.00**, while December's scheduled amount is **IDR 286,000.00 plus €4.00**. Local Clock shows a true zero. A date with only unresolved EUR has an unavailable converted total. Inactive records appear in the list and stay out of forecasts. [Synthetic totals](../test-results/phase-11b/fixture-receipt.json)

Headless Edge Chromium rendered individual 1440 × 1000 and 390 × 844 images for the five core routes in both themes. The additional studies include 768 × 1024 tablet views, palette variants, account states, sheets, empty states, and type and component specimens. The same browser exercised navigation, the filters, calendar arrow and month controls, chart periods and data table, modal focus and error state, and simulated consent. It verified layout width at 320, 390, 768 and 1440 px and recorded no off-origin requests. The first mobile payment and the Analytics period controls and chart appear above the tab bar. This is an emulated browser study. Physical iOS, native keyboards, actual safe-area insets, zoom, assistive technology, and production accessibility certification are outside the verified results. [Screen matrix](../test-results/phase-11b/index.html#screens) · [Browser evidence](../test-results/phase-11b/verification.json)

## Phase 12 recommendations and approval

- Approve the Soft Native Finance composition, then select the palette. Morning Mist is the proposed working default. Confirm Inter with a local font budget, or keep Geist if preserving its footprint matters more.
- Confirm the 216 px desktop rail and five labeled mobile tabs. Validate real iOS and Android keyboard and safe-area behavior and long labels before settling final component dimensions.
- Reuse the verified shell contracts, financial functions, table alternatives, form validation, and Guest data recovery. Carry over reduced motion, return-focus and error handling. Apply the route-specific reading order before adjusting decorative details.
- Prototype-test the first due row, the Analytics period and chart, and the Calendar grid at 390 × 844. Verify extreme IDR, JPY and decimal values, long names, empty/loading/error states, keyboard and screen-reader behavior before claiming production readiness.
- Keep account screens as a future concept. Define Google button branding, session wording, import choices and deletion with their later implementation phases. Preserve the accepted [Phase 11 architecture](PHASE-11.md).

The development workspace contains this proposal and Git-ignored design artifacts. Phase 12 is ready for a visual approval decision.
