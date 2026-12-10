# Changelog

All notable changes to **SSE Icons** (`sse-icons-web`) are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [2.1.0] - 2026-12-10

### Added
- **Exact SSE Accounts Navigation & Full Theme Customizer (`AppShell.tsx`, `ThemeCustomizer.tsx`, `src/lib/theme-config.ts`):**
  - Ported the complete SSE Accounts Nuxt-UI Theme Palette into SSE Icons: **12 Theme Presets** (`Default`, `Mono`, `Cobalt`, `Sky`, `Mint`, `Iris`, `Crimson`, `Coral`, `Sunset`, `Carbon`, `Bubblegum`, `Parchment`), **18 Primary Accent Colors**, **9 Neutral Surface Palettes**, **10 Google Fonts**, **7 Border Radius scales**, and **Light / Dark / System** modes persisted in `localStorage`.
  - Matched SSE Accounts' desktop left sidebar, mobile top header (with active primary dot, Theme Customizer, and Light/Dark button), and mobile floating bottom dock + spring slide-up sheet.
- **Dedicated Categories & Tags Management Pages (`/categories`, `/tags`):**
  - Added MongoDB-backed taxonomy store (`src/lib/taxonomy-store.ts`, `icon_categories` & `icon_tags` collections) and APIs (`/api/categories`, `/api/tags`, `/api/admin/categories/**`, `/api/admin/tags/**`).
  - Public visitors can browse categories and tags with live sample SVG previews and icon counts; SSE Admins can create, edit/rename (automatically updating all linked icons), merge tags, customize accent colors, and delete categories with safe fallback reassignment.

### Changed
- **Cleaned Up Bulk Importer UI (`/import`):** Flattened nested card borders into clean sectioned dividers, made the Field Mapping rows compact with a collapsible Optional Fields toggle, fixed mobile button wrapping, and wired managed server categories and tags into comboboxes across `/import` and `/new`.
- Updated `package.json`, `/api/endpoints`, and `/api/health` version to `2.1.0`.

### Fixed
- **Mobile Nav Keyboard Auto-Focus Bug:** Removed `autoFocus` from the mobile floating dock search input and searchable combobox inputs so tapping the navigation menu or opening a dropdown no longer auto-selects the text field or forces the mobile keyboard open until the user explicitly taps the search box.

---

## [2.0.0] - 2026-12-10

### Added
- **SSE Accounts-Style Navigation Shell (`AppShell.tsx`):**
  - Replaced the cramped top navbar with a fixed desktop sidebar (quick search filter, Explore & Admin Studio groups, theme toggle, account footer) and a mobile floating bottom dock (`Find | Menu`) with slide-up navigation sheet.
- **Namespaced Icon Collections / Prefixes (`vscode:*`, `material-ui:*`, `developer-icons:*`):**
  - Added first-class `collection` (prefix), `shortId`, `qualifiedId` (`prefix:id`), multi-category `categories[]`, and source `url` fields on every icon.
  - Added `/collections` page with mosaic icon-pack cards and prefix search (`vscode:`) directly in `/icons`.
- **Dedicated Step-by-Step `/new` Creation Route (`src/app/new/page.tsx`):**
  - Replaced the single long admin form with a clean 4-step wizard: `1. SVG Source & Preview` → `2. SVGO v4 Optimization` → `3. Collection, Categories & Tags Comboboxes` → `4. Review & Publish`.
- **Universal GitHub / Multi-Library Bulk Importer & Field Mapper (`/import`):**
  - Added `src/lib/metadata-parser.ts`, `POST /api/admin/import/inspect`, and `POST /api/admin/import/batch`.
  - Supports importing from GitHub TypeScript/JSON metadata files (such as `xandemon/developer-icons/blob/main/lib/iconsData.ts` + `icons/` directory), GitHub SVG-only directories (such as VS Code or Material UI icon folders), or pasted JSON/TS arrays.
  - Visual Field Mapper lets admins map any source key (`id`, `name`, `path`, `categories`, `keywords`, `url`, `svg`, `description`) to SSE Icons fields with live SVG URL verification, collection prefixing, filename prefix stripping, SVGO v4 batch optimization, and conflict handling.
- **Dedicated `/admin/[slug]` Route & Custom Searchable Comboboxes (`SearchableCombobox.tsx`):**
  - Replaced native `<select>` controls and plain tag inputs with searchable single-select and multi-select outside-click-closing comboboxes with inline custom-value creation.

### Changed
- **Disabled Automatic Redirect by Default:** Updated `isAutoSsoEnabled()` so `NEXT_PUBLIC_AUTO_SSO` defaults to `false`, preventing unexpected redirects to SSE Accounts on initial page load.
- Updated `package.json`, `/api/endpoints`, and `/api/health` version to `2.0.0`.

---

## [1.0.0] - 2026-12-10

### Added
- SSE Accounts OAuth 2.1 PKCE login & SSE Admin gate, SVGO v4 server-side optimization, SemVer versioning (`patch`/`minor`/`major`), deprecation download lock (`410 Gone`), and Sharp/JSZip multi-format converter (`SVG`, `WebP`, `PNG`, `AVIF`, `JPG`, `ICO`, `All .ZIP`).
