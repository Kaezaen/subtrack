# Subtrack design system

## Identity and visual direction

The product name is Subtrack. The wordmark is **subtrack.** in semibold Geist with a primary-colored period. The mark uses two returning strokes to suggest a recurring payment. It appears in the shell and the local SVG favicon. The application description uses the tagline “Know what you pay. Control what you spend.”

The layout follows Modern Swiss and financial editorial conventions. Use flush-left type, repeatable grids, thin dividers, and clear distinctions between the canvas and grouped data. The Overview groups its metrics on one ledger-like surface. Use the word “Unavailable” when a monetary amount cannot be calculated.

## Color and semantic tokens

Choose semantic variables for both modes. The provided palette is the base for the canvas, surfaces, type, border, and primary accent.

| CSS token                  | Light     | Dark      | Usage                                         |
| -------------------------- | --------- | --------- | --------------------------------------------- |
| `--background`             | `#F9F8F6` | `#141715` | App canvas, header, and browser theme color   |
| `--foreground`             | `#18181B` | `#F4F3EF` | Headings and standard text                    |
| `--card`                   | `#FFFFFF` | `#1D211E` | Content panels                                |
| `--primary`                | `#426C59` | `#A3C9B3` | Brand surface, key icons, selected boundaries |
| `--primary-foreground`     | `#FFFFFF` | `#16261D` | Text and marks on primary                     |
| `--secondary`              | `#ECE6DF` | `#2C3530` | Neutral control states                        |
| `--secondary-foreground`   | `#302B26` | `#F4F3EF` | Text on secondary                             |
| `--muted`                  | `#EFE9E3` | `#292F2B` | Hover and subdued surfaces                    |
| `--muted-foreground`       | `#5E5954` | `#B3BAB1` | Secondary text on neutral surfaces            |
| `--accent`                 | `#E3EBE5` | `#2B3B32` | Selected navigation and icon tiles            |
| `--accent-foreground`      | `#284B3C` | `#D1E6D8` | Text and icons on accent                      |
| `--destructive`            | `#9A352E` | `#FF9E93` | Destructive action and error emphasis         |
| `--destructive-foreground` | `#FFFFFF` | `#44130D` | Text on a filled destructive surface          |
| `--border`                 | `#D9CFC7` | `#363E38` | Decorative separation                         |
| `--input`                  | `#827569` | `#718176` | Stronger boundary for interactive controls    |
| `--sidebar`                | `#F3EFEA` | `#191D1A` | Desktop sidebar and mobile drawer             |
| `--success`                | `#37664D` | `#A3C9B3` | Success emphasis                              |
| `--warning`                | `#805313` | `#F0C27B` | Warning emphasis                              |
| `--information`            | `#345B83` | `#A1C8EE` | Information emphasis                          |

`--ring` aliases primary. Card, popover, and sidebar foregrounds alias foreground. Popover aliases card. Sidebar accent, accent foreground, and border alias the corresponding surface tokens.

The reserved chart palette uses `--chart-1` through `--chart-5` in this order: green, blue, ochre, mauve, and slate. Light values are `#426C59`, `#496491`, `#8B5E3C`, `#8B5367`, and `#5E6A6D`. Dark values are `#A3C9B3`, `#9AB8E4`, `#DEB08D`, `#DCA2B3`, and `#A8BDC0`. Provide text or shapes alongside color when charts and statuses are implemented.

## Typography

Use self-hosted Geist Variable with system UI fallbacks and `font-display: swap`. The Phase 03 build emits the Latin subset. The [Geist license](../public/licenses/geist-OFL.txt) ships with the static site.

| Role              | Size     | Line height |
| ----------------- | -------- | ----------- |
| Display           | 36–48 px | 1.1         |
| Page title        | 30–40 px | 1.12        |
| Section heading   | 20 px    | 1.4         |
| Component heading | 16 px    | 1.5         |
| Body              | 15 px    | 1.6         |
| Small text        | 14 px    | 1.5         |
| Caption           | 12 px    | 1.5         |
| Financial values  | 18–30 px | 1.25        |

Use tabular numerals for amounts, dates, and statistics. Align financial columns to the right when rows carry comparable amounts. A value that already displays its ISO currency code needs no second code label. Keep the code beside symbol-only values where the currency may be ambiguous. Let long descriptions, service names, and exact values wrap within their columns. Use the available width of a metric cell to size its financial value and hide decorative icons when space is tight.

## Layout, spacing, and motion

- Use a 4 px spacing grid. Page gutters are 16 px on phones, 24 px on tablets, and 32–48 px at desktop widths. Panels use 16, 20, or 24 px padding. Component corners use 6, 8, 10, or 12 px radii. Standard dividers are 1 px.
- The content column is capped at 1280 px and the header uses the same gutters. At 1024 px and wider, use the 240 px desktop sidebar or its 72 px icon rail. Below 1024 px, open the mobile drawer from the header. Its full labels preserve readability at 320 px. It honors safe areas and supports a scrollable navigation region.
- Use borders on static surfaces and reserve soft elevation for overlays. State changes and the confirmation dialog entrance use the 120 ms token. The sidebar and drawer use the 200 ms shell token and an ease-out curve. Reduced motion disables those movements and fades. The selected state of a period control uses the accent surface and a visible primary boundary.
- Use a 2 px focus outline, separated by 3 px from the control, and visible selection cues beyond color. Keep primary phone controls at least 44 px high. A skip link targets the main landmark. Drawer dismissal restores focus to its trigger, and drawer navigation moves focus to the new main content.

## Shared components

| Component                                              | Role                                                                     |
| ------------------------------------------------------ | ------------------------------------------------------------------------ |
| `AppShell`, `AppHeader`                                | Responsive frame, page context, theme control, and route outlet          |
| `AppSidebar`, `MobileNavigation`, `NavigationLink`     | One navigation definition, with a desktop rail and a modal mobile drawer |
| `PageHeader`                                           | Page title, optional description, actions, and supporting information    |
| `BrandMark`                                            | Theme-aware recurring-payment mark                                       |
| `ThemeSelector`, `ThemeRadioGroup`                     | Header menu and appearance form bound to the same preference             |
| `EmptyState`, `MetricCard`                             | Status and unavailable-metric layouts for this phase                     |
| Button, Card, Separator, Sheet, Dropdown Menu, Tooltip | shadcn/ui primitives for surfaces, controls, and overlays                |

The not-found page uses the shared page header and empty state with a link to Overview.

## Subscription management

- Use one semantic table for the subscription list. At content widths below 44 rem, each row stacks into a two-column layout with its service identity and visible field labels. Size the filter grid against the available content width so enlarged text keeps the controls usable. Keep prices and dates legible and wrap long service names. The keyboard-accessible row menu is always visible.
- Pair each status with text and an icon. Use local category icons for service identity and show the optional record accent as a decorative dot. Use an explicit no-date label for inactive records and a missing-rate label where conversion affects ordering.
- Reuse the right Sheet for create, edit, and details. Keep the form body scrollable with actions in the footer, and use the full safe-area width on narrow screens. Initial focus lands on Close for a coarse pointer and on the first field for a fine pointer. Use a stable feedback area for the price example and its validation message. Associate inline errors with their fields and move focus to the first invalid field after submission. Pair the monthly and annual billing previews on phones with the next date below.
- Use an alert dialog for cancelling a subscription, deleting a local record, or discarding form edits. Focus the safe action first and restore focus to the initiating control or another visible action. Announce mutation feedback and keep storage issues visible at the top of the page.

## Financial reports

- Use a shared metric ledger for the monthly estimate, annual projection, active count, and scheduled total. Put upcoming payments before category spending in the Overview reading order and show the panels side by side on wide screens.
- Use a zero-baseline bar chart for the scheduled projection. Use a dashed outline and a labeled key for partial bars. Provide a keyboard target for chart exploration, explicit partial and unavailable states, and an expandable text data table. Reserve space for the projection and donut before their code loads. Both use Recharts with animation disabled.
- Keep category colors consistent across the donut, legend, and comparison bars. Pair each color with a category name and printed amounts. Use numbers and labels for all comparisons, including billing frequency counts and normalized costs.
- Use labeled single-selection controls for periods. Analytics tables retain column headers for assistive technology and stack each row with visible field labels on phones.

## Calendar and Settings

- Keep all seven weekday columns visible at phone widths. Use labeled payment counts on small screens, compact service names with an overflow count on larger screens, and a separate agenda for the selected day. Give the current day, selected day, adjacent month, and keyboard focus distinct cues.
- Keep date navigation inside the calendar. The grid supports arrows, Home, End, Page Up, Page Down, Enter, and Space, with a concise keyboard description. Its month heading updates as the grid moves to a new month.
- Keep Settings content in a single column with section links that wrap on phones and sit beside the content on wide screens. Focus the destination heading when following a section link. Link the page-level missing-rate summary to exchange rates and storage notices to backup tools without reloading the tab. Show rate validation beside the relevant field and distinguish saved operations from session-only changes.
- Use an alert dialog for backup replacement and reset. The restore summary shows counts and the base currency, and both dialogs offer a local export before a destructive operation. Keep the reset action disabled until the confirmation phrase matches.
