# Split Showcase Modal Design

**Date:** 2026-12-11
**Status:** Approved

## Intent & Why

The site now has high-resolution transparent equipment renders (`2048×2048` RGBA PNGs for robots/titans and crisp renders for weapons, drones, motherships, turrets, and active modules). Today, `DetailModal` (Tier Lists, Value Ratings, Specializations, Home → Featured Robots) and `BuildDetailModal` (Mini Build Guides) bury that artwork behind the text at 18% opacity via `.modal-faded-bg`, while `WeaponModal` (Weapon DPS) stacks a small 140px box above the stats.

Replacing the faded background with a split two-column showcase modal lets the renders stand out cleanly on a dedicated darker-blue pane while giving the detail text on the right higher contrast, stronger visual hierarchy, and a consistent experience across every tab that opens an item detail modal.

## Goals, Non-Goals & Anti-Goals

### Goals
- Replace `.modal-faded-bg` in `DetailModal` and `BuildDetailModal`, and unify `WeaponModal`, with one consistent split showcase modal shell (`ShowcaseModal`).
- Present item renders clearly on the left in a darker-blue recessed showcase pane (pure CSS dark-blue surface, no generated hangar/platform background).
- Adopt the mockup's cleaner detail-panel visual hierarchy on the right across all three modals: category tag, prominent title with inline tier badge, section header with accent rule, recessed rationale/info panels, bordered metadata mini-cards, and role/subrole pills.
- Keep tall modals (`BuildDetailModal`, Value Ratings with attribute score meters) ergonomic on desktop by pinning the left artwork pane while the right detail pane scrolls independently.
- Collapse gracefully to a clean single-column modal when an item has no artwork (e.g., Specializations) or when an image fails to load.
- Stack cleanly on mobile viewports (`< 768px`) with the artwork banner above the scrolling details.

### Non-Goals
- Redesigning grid cards on Build Guides, Featured Robots, Weapon DPS, or Tier List rows.
- Adding new detail modals to tabs that do not currently have them (Pilot Skills, Hangar Analyzer, Pilot Tier List).
- Modifying `HangarSelectorModal` (a unit-picker list, not an item detail modal).
- Changing underlying data schemas, DPS calculation logic, or image sync pipelines.

### Anti-Goals
- **No AI/generated background art** (hangar floors, pads, neon grids, or busy textures) inside the artwork pane—keep it a clean darker-blue frame so the render itself is the focus.
- **No overlapping artwork behind text**—text contrast must never depend on dimming the render behind it.
- **No awkward stretched empty space** on tall modals (e.g., Build Guides) or empty broken image boxes when an item lacks artwork.
- **No regressions in modal accessibility** (`ModalOverlay` focus trap, `Escape` close, backdrop click close, focus restoration, `aria-labelledby`).

## Constraints

- **Existing modal foundation:** `ModalOverlay` (`src/components/common/ModalOverlay.jsx`) handles portal rendering, `inert` background isolation, focus trapping, initial focus on `.modal-close-btn`, and `Escape`/backdrop dismissal. All three modals must continue to render inside `ModalOverlay`.
- **Theme palette:** Existing tokens live in `src/index.css` (`--bg-deep: #0d1e2b`, `--bg-surface: #122538`, `--border-light`, `--cyan`, `--purple`, `--tier-*`). The darker-blue artwork surface should sit naturally darker than `--bg-deep` (e.g., `#08131f` → `#0b1929` radial/linear gradient) rather than pure black or off-palette navy.
- **Existing test contracts:**
  - `src/components/common/DetailModal.test.jsx` asserts specific labels and DOM proximity (notably `Main role` and `Value rating` as adjacent sibling cards in the Value Ratings modal, `BURST DPS` value as `nextElementSibling`, and `Meta Tag Notes:` / `Subroles` headings).
  - `tests/browser/tier-details.spec.js` currently asserts `.modal-faded-bg` visibility and scroll coverage; those browser tests must be updated to verify the new split showcase layout, artwork visibility, text contrast, and desktop/scroll behavior.
- **Route/tab isolation:** `DetailModal` (lazy-loaded in `App.jsx`), `BuildDetailModal` (in `BuildGuidesTab`), and `WeaponModal` (in `WeaponsDpsTab`) stay owned by their existing tabs/chunks rather than merging into a single monolithic component.

## Approaches Considered

1. **Approach 1 — Shared `ShowcaseModal` shell with pinned artwork pane + scrolling details (Selected):**
   - Reusable `ShowcaseModal` wrapping `ModalOverlay` plus shared CSS primitives in `src/shared.css` / `src/App.css`.
   - Desktop: left darker-blue artwork pane stays fixed and vertically centered while the right detail pane scrolls independently.
   - Automatic collapse to single-column when `image` is absent or triggers `onError`.
   - *Tradeoff:* Adds one small shared component, but guarantees identical layout, error handling, focus behavior, and responsive stacking across all tabs.
2. **Approach 2 — Shared `ShowcaseModal` shell with whole-modal scrolling:**
   - Entire split modal scrolls as a single container.
   - *Tradeoff:* Slightly simpler CSS, but on tall modals (`BuildDetailModal`, Value Ratings), the artwork either stretches awkwardly with dead space or scrolls out of view.
3. **Approach 3 — CSS classes only, duplicated markup per modal:**
   - No shared React wrapper; each of the three modals duplicates split JSX and image fallback state.
   - *Tradeoff:* One fewer file, but duplicates image error state, header/close button layout, and responsive DOM structure in three places, inviting drift.

**Decision:** Approach 1 was selected by the user because Mini Build Guides and Value Ratings are tall enough that pinning the artwork pane on desktop significantly improves usability, and a shared shell keeps all tabs visually cohesive.

## Decided Design

### 1. Shared `ShowcaseModal` Component (`src/components/common/ShowcaseModal.jsx`)

Props / slots:
- `titleId` (string, required): passed to `ModalOverlay` and matched by the modal's title heading.
- `onClose` (function, required): passed to `ModalOverlay` and wired to the `.modal-close-btn`.
- `image` (string | null): artwork URL for the left showcase pane.
- `imageAlt` (string): accessible alt text (defaults to `''` if decorative; item name for showcase renders).
- `imageFallback` (string | null, optional): optional fallback icon URL if the caller explicitly wants a fallback icon (e.g., `WeaponModal` when a weapon lacks a render, or omit so missing images collapse cleanly to single-column—see Designer Calls below).
- `size` (`'default' | 'wide'`, default `'default'`):
  - `'default'`: `max-width: 860px` (Tier Lists, Value Ratings, Weapon DPS).
  - `'wide'`: `max-width: 980px` (Mini Build Guides, which has denser 2-column gear panels).
  - When no image is shown (single-column collapse): `max-width: 600px` for `'default'`, `720px` for `'wide'`.
- `header` (ReactNode): category tag(s), title heading (`id={titleId}`), inline tier/ultimate/build badges rendered at the top of the right column beside `.modal-close-btn`.
- `children` (ReactNode): scrollable detail body on the right column.

Behavior:
- **Image error state:** Tracks failed `image` URL in state (matching the `failedImage === image` pattern already used in `PilotTierList.jsx` so switching items automatically resets). If `image` is null or failed (and no `imageFallback` is provided), `hasArtwork` is `false` and the modal renders in single-column mode without an empty left box.
- **Desktop layout (`>= 768px`, when `hasArtwork` is true):**
  - CSS Grid: `grid-template-columns: minmax(260px, 42%) minmax(0, 1fr)` (for `'wide'`, `minmax(270px, 36%) minmax(0, 1fr)` so the dense build panels retain generous width).
  - Container has `max-height: 85vh; overflow: hidden;` so the outer card frames both panes cleanly.
  - **Left pane (`.showcase-media`):** Pinned/non-scrolling full height of the modal, padded (`14px`) outer margin or clean border separator, containing a darker-blue inner showcase frame (`.showcase-media-frame`) with subtle border (`rgba(96, 165, 250, 0.16)`), soft dark-blue radial vignette (`radial-gradient(circle at 50% 45%, #112438 0%, #091522 72%, #07101a 100%)`), and centered `object-fit: contain` artwork with a subtle `drop-shadow(0 12px 24px rgba(0, 0, 0, 0.55))`.
  - **Right pane (`.showcase-details`):** Flex column with `min-height: 0; overflow: hidden;`—header pinned at the top of the right pane (with close `X` button always visible in top-right) and `.showcase-body` scrolling independently (`overflow-y: auto; min-height: 0;`).
- **Mobile layout (`< 768px`):**
  - Single scrolling vertical column (`max-height: 88vh; overflow-y: auto; display: flex; flex-direction: column;`).
  - Header (title + close button) sits at the top, followed by the darker-blue artwork banner (`height: 200px`–`220px`, `object-fit: contain`), followed by the detail sections.
  - Because header and body are separate areas on desktop vs. interleaved around the image on mobile, CSS `display: contents` / grid-area placement makes this layout shift pure CSS without duplicating the header DOM or breaking `.modal-close-btn` focus order.

### 2. Shared Detail-Panel Visual Primitives

Shared CSS classes in `src/shared.css` / `src/App.css` matching the reference mockup:
- **Category pill (`.modal-category-pill`):** Uppercase compact pill above the title (`ROBOTS`, `TITANS`, `DRONES`, `HEAVY CLASS`, `ROBOT SPECIALIZATION`, etc.), tinted cyan for robots/general and blue (`var(--purple)`) for titans.
- **Title + inline badge row (`.modal-title-row`):** Large bold title (`24px`–`26px`, `font-family: var(--heading)`) with the Tier badge (`X TIER`, `S TIER`, `A TIER`, etc., styled with existing `--tier-*` tokens) and optional `Ultimate` badge aligned inline beside it.
- **Section label with accent underline (`.modal-section-heading`):** Small uppercase muted/light label (e.g., `RATIONALE`, `DPS STATS`, `SUBROLES`) with a short cyan/blue bottom accent bar (inspired by the mockup's `RATIONALE` underline) separating sections cleanly.
- **Recessed content card (`.modal-surface-card`):** Darker subtle container (`rgba(8, 17, 29, 0.55)`, `1px solid rgba(255, 255, 255, 0.08)`, `border-radius: 10px`, `padding: 14px 16px`) for Rationale prose, DPS notes, and structured metadata blocks.
- **Metadata mini-card grid (`.modal-meta-grid` & `.modal-meta-card`):** 2-column (or auto-fit) row of subtle bordered cards for `Main role` (with role icon if available), `Value rating`, `Class`, etc., matching the mockup's side-by-side `Main role` | `Class` cards.
- **Remove legacy faded-art CSS:** Delete `.modal-faded-bg`, `.modal-faded-img`, `.modal-faded-gradient` from `src/App.css`.

### 3. Per-Modal Mapping Across All Tabs

1. **`DetailModal` (`src/components/common/DetailModal.jsx`):**
   - Serves **Tier Lists** (`tiers`), **Value Ratings** (`robots`), **Specializations** (`specializations`), and **Home → Featured Robots** (navigates to `tiers`).
   - **Image:** `getItemImage(selectedItem.name, selectedItem.type)`. Returns `null` for `Specialization`, which triggers single-column collapse automatically.
   - **Header:** Category pill (`selectedItem.type`, or `Robot/Titan Specialization`) + Title (`selectedItem.name`) + inline Tier badge whenever `getTierForName(selectedItem.name, selectedItem.type)` resolves on Tier Lists (expanded from Robots/Titans only to also show the inline tier badge for Drones, Motherships, Turrets, Robot/Titan Weapons, and Active Modules on Tier Lists!).
   - **Body:**
     - **Rationale:** Recessed `.modal-surface-card` under a `Rationale` heading (plus `Meta Tag Notes:` list below if present).
     - **Weapon DPS block** (when `dpsInfo` matches): `Stats shown for` + bordered stat mini-cards for `BURST DPS`, `CYCLE DPS`, `RANGE`, plus `DPS CALC NOTES` if present. Preserves `BURST DPS` label + adjacent value element for test compatibility.
     - **Robots / Titans section:** Side-by-side `.modal-meta-card` grid (`Main role` with main-role icon, `Value rating` when `!isTierList`, `Class: Robot/Titan`). Tier badge now lives inline next to the title on Tier Lists (removing the redundant tier cell from the summary row). Below that: `Subroles` pill list (+ footnote notes) and `Attribute ratings` `ScoreMeter` grid (when `!isTierList`).
     - **Specializations section:** Single-column layout with refreshed recessed slot cards (`Recommended Slots:`).

2. **`BuildDetailModal` (`src/components/builds/BuildDetailModal.jsx`):**
   - Serves **Mini Build Guides** (`builds`).
   - Uses `ShowcaseModal` with `size="wide"` and `image={getRobotImage(build.robot)}`.
   - **Header:** Category pill (`Titan Build` / `Robot Build`) + Title (`build.robot`) + inline Tier badge + optional `Ultimate` badge, with the build archetype tag (`build.parsed_build_name`) cleanly below.
   - **Body:** Existing structured panels (`Pilot Option`, `Drone Options`, `Passive Specialization`, `Active Module`, `F2P Setups`, `Meta Setups`, `Build Strategy & Notes`) styled with the same unified `.modal-surface-card` aesthetic so they match `DetailModal` seamlessly, scrolling smoothly beside the pinned robot render.

3. **`WeaponModal` in `WeaponsDpsTab.jsx` (`src/components/weapons/WeaponsDpsTab.jsx`):**
   - Serves **Weapon DPS** (`weapons`).
   - Uses `ShowcaseModal` with `size="default"` and `image={getWeaponImage(weapon.name, weaponClass)}`.
   - **Header:** Category pill (`{weaponClass.replace(' Weapons', '')} Class`) + Title (`weapon.name`). No tier badge is added here so Weapon DPS stays decoupled from `tiers.json` and avoids assigning a single tier to conditional DPS test variants (e.g., `Cryo (No Freeze)`, `Tonans (vs Bot)`).
   - **Body:** Removes the old stacked 140px image box; displays the Range/Unload/Reload 3-column mini-card bar, Burst/Cycle DPS comparison bars, and `Notes & Special Features` card using the unified `.modal-surface-card` styling.

## Designer Calls (Made for You — Easy to Override)

- **Clean image pane without corner nameplate:** The mockup showed a small chamfered `BAGLIORE` corner label inside the image box. I chose to keep the darker-blue image pane completely clean (render only, no duplicate name badge) because the full title is already prominent immediately to the right and long weapon/mothership/module names would truncate awkwardly in a small corner tab.
- **No placeholder icon column when an image is missing:** If an item genuinely has no artwork (such as Specializations, or an item missing from the image manifest), the modal collapses to a clean single column instead of showing a large empty dark-blue pane with a tiny fallback icon.
- **Inline Tier badge expanded to all Tier List categories (not Weapon DPS):** In `DetailModal`, previously only Robots and Titans displayed a Tier badge; since `getTierForName` already indexes all 8 tier categories (515/515 items), showing the inline Tier badge beside the title for Drones, Weapons, Motherships, Turrets, and Active Modules keeps Tier Lists headers consistent. `WeaponModal` keeps its existing class badge + name header without pulling `tiers.json` into Weapon DPS.
- **Role icon on Main role pill:** Include the existing `getRoleIcon(mainRole)` icon inside the `Main role` pill in `DetailModal` (matching both `RobotCard` and the mockup).

## What's Left to the Builder

- Exact CSS spacing, border-radius, breakpoint tuning (`768px` vs. `720px`), and fine-tuning the darker-blue gradient stops against live renders in the browser.
- Choosing CSS Grid areas vs. flexbox ordering for the mobile stacked header → artwork → body sequence.
- Checking `BuildDetailModal`'s inner `.build-equipment-grid` `minmax` threshold inside the wider split right pane so 2-column sub-grids don't awkwardly wrap at typical desktop widths (e.g., `1280px`).
- Updating [DetailModal.test.jsx](file:///Users/lihaowang/Documents/warrobotsguide/website/src/components/common/DetailModal.test.jsx), [BuildDetailModal.test.jsx](file:///Users/lihaowang/Documents/warrobotsguide/website/src/components/builds/BuildDetailModal.test.jsx), [WeaponsDpsTab.test.jsx](file:///Users/lihaowang/Documents/warrobotsguide/website/src/components/weapons/WeaponsDpsTab.test.jsx), adding `ShowcaseModal.test.jsx`, and updating [tier-details.spec.js](file:///Users/lihaowang/Documents/warrobotsguide/website/tests/browser/tier-details.spec.js) to assert the new split layout, readability, and scroll pinning.
