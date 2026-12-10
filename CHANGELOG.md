# Changelog

All notable changes to **SSE Icons** (`sse-icons-web`) are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
