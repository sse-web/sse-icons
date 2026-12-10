# SSE Icons (`sse-icons-web`)

Server-backed SVG Icon & Logo Registry for the **SSE Ecosystem**:

- **SSE Accounts Login & Admin Gate:** Uses SSE Accounts OAuth 2.1 PKCE (`sse:roles` scope) with silent auto-SSO. Only SSE Admins (`admin`, `owner`, `head`, or `SSE_ADMIN_EMAILS`) can access `/admin` and `/api/admin/*`.
- **Admin SVG Studio (`/admin`):** Upload `.svg` files or paste raw SVG directly, auto-generate URL-safe slugs, organize by categories (`Developer`, `AI & ML`, `Cloud & DevOps`, `Brands & Logos`, etc.) and tags.
- **Best-in-Class Server-Side SVGO v4 Optimization:** Built-in sanitizer + multipass **SVGO v4.1** optimizer (`Safe`, `Balanced`, `Aggressive`, plus precision & `currentColor` controls) with live byte-savings preview before saving, storing both raw and optimized SVGs on the server in MongoDB.
- **Full SemVer Version History (`major` / `minor` / `patch`) & Deprecation Lock:** Every SVG update bumps `patch`, `minor`, or `major` while keeping every previous version browsable and restorable. Mark an entire icon or any specific version as **Deprecated** to block all public downloads (enforced both in UI and with HTTP `410 Gone` on the server).
- **Public `/icons` Explorer & Multi-Format Converter:** Download any non-deprecated icon or previous version in **SVG, WebP, PNG, AVIF, JPG, ICO**, or **All Formats (.ZIP)** at custom sizes in **`px`, `rem`, `em`, `pt`, `in`, `cm`, `mm`** with scale (`1x`/`2x`/`3x`), padding, background fill, corner radius, quality, and color tint controls.
