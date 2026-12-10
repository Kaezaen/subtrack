# Subtrack design system

Subtrack uses Soft Native Finance with the Morning Mist palette. The semibold Inter wordmark and green recurring-payment mark appear in the app frame. The local SVG favicon retains the stable brand treatment. The application description uses “Know what you pay. Control what you spend.” The [Phase 11B study](PHASE-11B.md) records the approved visual references.

## Color

CSS variables in [the style sheet](../src/styles/index.css) are the source of truth for both modes.

| Token                  | Light     | Dark      | Usage                        |
| ---------------------- | --------- | --------- | ---------------------------- |
| `--background`         | `#F5F6F9` | `#1C232E` | Canvas and browser chrome    |
| `--card`, `--popover`  | `#FFFFFF` | `#262F3C` | Grouped and elevated content |
| `--sidebar`            | `#F9FAFC` | `#202835` | Navigation surface           |
| `--foreground`         | `#252A34` | `#E9EEF7` | Text and exact amounts       |
| `--muted-foreground`   | `#525E71` | `#BEC8D9` | Supporting text              |
| `--secondary`          | `#E8EDF5` | `#303D50` | Secondary controls           |
| `--primary`            | `#526FAD` | `#A9BCE4` | Primary action               |
| `--primary-foreground` | `#FFFFFF` | `#1D2A45` | Primary action label         |
| `--accent`             | `#E5EDF9` | `#35465F` | Selection                    |
| `--accent-foreground`  | `#38568D` | `#D4E2FC` | Selected controls            |
| `--border`             | `#E1E6EE` | `#3B485A` | Separators                   |
| `--input`              | `#7789A5` | `#7889A3` | Form boundaries              |
| `--ring`               | `#2855A2` | `#B8CEF8` | Visible focus                |
| `--brand`              | `#426C59` | `#A9CDB9` | Subtrack mark                |
| `--success`            | `#30684F` | `#A9DCC2` | Success and active state     |
| `--warning`            | `#745320` | `#F6D49B` | Warnings and paused state    |
| `--destructive`        | `#A03646` | `#FFC0C5` | Errors and destructive text  |
| `--information`        | `#365E91` | `#BBD6FB` | Information emphasis         |

Pair each status foreground with its corresponding semantic surface and a text label. The chart palette runs from mist blue through lavender, peach, sage, and slate. Pair chart colors with names, exact monetary values, or explicit states. Preserve “Unavailable” for values that cannot be calculated.

## Typography and layout

Use the [local Inter Variable Latin subset](../src/assets/fonts/inter-latin-wght.woff2) with system UI fallbacks and `font-display: swap`. The 48,368-byte WOFF2 is the upstream Latin webfont, with weights 100–900. The [SIL Open Font License](../public/licenses/inter-OFL.txt) ships with the static site. The display figure reaches 44 px, page headings 28–32 px, section headings 19 px, and standard body text 14 px. Use tabular numerals for money and dates. Align comparable values and let long names, ISO codes, and exact prices wrap. Keep the full amount available when chart labels use compact notation.

Use 17 px phone gutters, 24 px tablet gutters, and 32–48 px desktop gutters. Main surfaces use 22 px corners, controls use 12 px, and separators are 1 px. Keep elevation on overlays. Put emphasis on one primary action and reserve uninterrupted whitespace for section hierarchy.

The desktop sidebar is 216 px expanded or 68 px collapsed at default text size. Widths of 700–960 px use an icon rail. Below 700 px a fixed, labeled tab bar provides five destinations. Page content reserves space for the tab bar and device safe area. The active route uses a tinted background, a heavier label, and `aria-current`. The shell renders one primary navigation and moves focus to the main landmark on page changes.

## Components and interaction

- Keep Radix focus trapping, Esc dismissal, and focus restoration. Subscription overlays center at 700 px and wider and use a bottom sheet below 700 px. The form keeps a scrollable field area and adjusts to visual viewport changes while typing. The details panel scrolls through long content and enlarged headings. On touch layouts the sheet opens without requesting the keyboard.
- Close attention-sensitive flows with an explicit safe action. Backup replacement, cancellation, deletion, discarding edits, and domain reset use confirmation. Toast and inline feedback distinguish durable saves from session-only changes.
- Use a visible 3 px focus outline and comfortable touch targets. Calendar selection, unavailable conversion, and subscription status include a text label or explicit state. Reduced motion removes overlay entrance and exit animation.
- Use 120 ms for control feedback and 170 ms for shell resizing. Animate changes that help explain an interaction and keep financial figures static.

## Page composition

- **Overview** puts the monthly estimate first, with annual spending and active count subordinate. Upcoming payments precede category spending and the active subscription preview in reading order. The seven- and thirty-day windows use the existing scheduled occurrences.
- **Subscriptions** use one semantic table that reflows into grouped rows on phones. Original prices and billing dates stay close to service names. The search field remains available when advanced filters are closed.
- **Calendar** leads with month controls and the seven-column grid. Dates with payments have visible markers and accessible counts. Selected-date details precede the monthly scheduled total and upcoming agenda. The grid supports arrows, Home, End, Page Up, Page Down, Enter, and Space.
- **Analytics** leads with the scheduled projection and three, six, and twelve-month selectors. The lazy Recharts projection has a zero baseline and a text data alternative. A dashed bar marks the first partial period, a dagger marks a known subtotal with a missing rate, and a cross marks an unavailable month. Category spending, expense ranking, billing frequency, and insights follow.
- **Settings** groups appearance, currency, calendar, backups, privacy, and application information. Fragment links lead to the relevant preference or recovery controls. Storage is a local Guest workspace. Account concepts remain in the Phase 11B study.

## Reference differences

- Settings displays the Guest workspace with local data management. Account connection remains a design concept for the later approved milestone.
- The Overview keeps additional zero and unavailable category rows and preserves the next billing date in the subscription preview. Add and Edit retain validated inputs and exact recurring estimates with the scheduled date.
- Calendar includes the existing 30-day agenda and year jumps. At 320 px the month controls can wrap to retain their touch targets. The chart and backup flows retain accessible detail tables or previews and the complete confirmation copy.
