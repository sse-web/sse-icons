# Changelog

All notable changes to **SSE Icons** (`sse-icons-web`) are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0] - 2026-12-10

### Added
- **SSE Accounts OAuth 2.1 & Admin Panel Gate:**
  - Added PKCE OAuth login (`/sign-in`, `/api/auth/sse/login`, `/api/auth/callback/sse`, `/api/auth/me`, `/api/auth/logout`) with silent auto-SSO (`prompt=none`) and AES-256-GCM encrypted `HttpOnly` cookies.
  - Restricted `/admin` and all `/api/admin/**` routes strictly to SSE Admins verified via `sse:roles` claims (`admin`, `owner`, `head`) or optional `SSE_ADMIN_EMAILS` / `SSE_ADMIN_SUBS` fallback.
- **Admin SVG Upload, Paste, Categorization & Tagging (`/admin`):**
  - Upload `.svg` files or paste raw SVG code directly with live dark/light/checkerboard preview and automatic URL-safe slug generation.
  - Categorize icons (`Developer`, `AI & ML`, `Cloud & DevOps`, `Brands & Logos`, `UI & Navigation`, `Security`, `Gaming`, `Database & Data`, `Social & Community`, `Media & Audio`, `Finance`, `System & Tools`, or custom categories) and attach searchable tags.
- **Server-Side SVGO v4 Optimization (`src/lib/svg-optimizer.ts`):**
  - Added XML entity-bomb protection, SVG XSS sanitization, and multipass **SVGO v4.1** optimization with `Safe`, `Balanced`, and `Aggressive` presets, configurable float precision, optional `currentColor` conversion, and live before/after byte-savings preview (`POST /api/admin/icons/optimize`).
- **SemVer Versioning (`patch` / `minor` / `major`) & Deprecation Lock:**
  - Every SVG update publishes a new semantic version while preserving full history (`rawSvg` + `optimizedSvg`, release notes, optimization stats) in MongoDB (`icons` collection).
  - Supports marking an entire icon or any specific previous version as **Deprecated** (with optional reason and replacement icon slug), completely disabling downloads in the UI and returning `410 Gone` from the download API.
  - Added 1-click **Re-Optimize** and **Restore Version** actions in the Admin Version Manager.
- **Public `/icons` & `/icons/[slug]` Multi-Format Exporter (`src/lib/image-converter.ts`):**
  - Server-side conversion using `sharp` + `jszip` to **SVG, WebP, PNG, AVIF, JPEG, multi-size ICO**, and **All Formats (.ZIP bundle with manifest)**.
  - Supports custom sizes in `px`, `rem`, `em`, `pt`, `in`, `cm`, `mm` (with root font size, DPI, aspect ratio lock, and `1x`/`2x`/`3x` DPR), plus quality, padding, rounded corners, background fill, color tint, version switching, and 1-click Copy SVG / Copy JSX.
- **SSE Ecosystem Tooling:**
  - Added Auto Route Finder (`scripts/scan-api-routes.mjs`, `GET /api/endpoints`), MongoDB health check (`GET /api/health`), `.github/workflows/vercel-deploy.yml`, and dispatch-only `.github/workflows/release.yml`.
