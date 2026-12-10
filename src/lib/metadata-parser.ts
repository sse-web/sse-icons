import type { ImportFieldMapping } from "./types";

export interface ParsedGitHubLocation {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  kind: "blob" | "tree" | "raw" | "repo";
  rawRepoRoot: string;
  rawFileUrl: string;
}

export function parseGitHubLocation(rawUrl: string): ParsedGitHubLocation | null {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return null;

  try {
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const host = u.hostname.toLowerCase();

    if (host === "raw.githubusercontent.com") {
      const segs = u.pathname.split("/").filter(Boolean);
      if (segs.length < 3) return null;
      const [owner, repo, branch, ...rest] = segs;
      const path = rest.map(decodeURIComponent).join("/");
      return {
        owner,
        repo,
        branch,
        path,
        kind: "raw",
        rawRepoRoot: `https://raw.githubusercontent.com/${owner}/${repo}/${branch}`,
        rawFileUrl: u.toString(),
      };
    }

    if (host === "github.com" || host === "www.github.com") {
      const segs = u.pathname.split("/").filter(Boolean);
      if (segs.length < 2) return null;
      const owner = segs[0];
      const repo = segs[1].replace(/\.git$/i, "");
      if (segs.length >= 4 && (segs[2] === "blob" || segs[2] === "tree")) {
        const kind = segs[2];
        const branch = decodeURIComponent(segs[3]);
        const path = segs.slice(4).map(decodeURIComponent).join("/");
        const rawRepoRoot = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}`;
        return {
          owner,
          repo,
          branch,
          path,
          kind,
          rawRepoRoot,
          rawFileUrl: path ? `${rawRepoRoot}/${path}` : rawRepoRoot,
        };
      }
      const rawRepoRoot = `https://raw.githubusercontent.com/${owner}/${repo}/main`;
      return {
        owner,
        repo,
        branch: "main",
        path: "",
        kind: "repo",
        rawRepoRoot,
        rawFileUrl: rawRepoRoot,
      };
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Strips single-line (`// ...`) and block (`/* ... *\/`) comments while
 * preserving comment-like substrings inside quotes (e.g. "https://...").
 */
function stripCommentsPreservingStrings(src: string): string {
  let out = "";
  let i = 0;
  let quote: string | null = null;

  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];

    if (quote) {
      out += ch;
      if (ch === "\\" && i + 1 < src.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }

    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      out += ch;
      i += 1;
      continue;
    }

    if (ch === "/" && next === "/") {
      i += 2;
      while (i < src.length && src[i] !== "\n") i += 1;
      continue;
    }

    if (ch === "/" && next === "*") {
      i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }

    out += ch;
    i += 1;
  }
  return out;
}

/**
 * Extracts balanced `[...]` blocks that look like arrays of objects (`[{ ... }]`),
 * skipping type annotations like `IconDataType[]`.
 */
function extractCandidateObjectArrays(cleaned: string): string[] {
  const candidates: string[] = [];
  let i = 0;
  let quote: string | null = null;

  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (quote) {
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      i += 1;
      continue;
    }

    if (ch === "[") {
      // Find matching closing bracket
      let depth = 0;
      let q2: string | null = null;
      let j = i;
      let hasObject = false;
      while (j < cleaned.length) {
        const c2 = cleaned[j];
        if (q2) {
          if (c2 === "\\") {
            j += 2;
            continue;
          }
          if (c2 === q2) q2 = null;
          j += 1;
          continue;
        }
        if (c2 === '"' || c2 === "'" || c2 === "`") {
          q2 = c2;
          j += 1;
          continue;
        }
        if (c2 === "[") depth += 1;
        else if (c2 === "]") {
          depth -= 1;
          if (depth === 0) {
            const slice = cleaned.slice(i, j + 1);
            if (hasObject) candidates.push(slice);
            i = j;
            break;
          }
        } else if (c2 === "{" && depth === 1) {
          hasObject = true;
        }
        j += 1;
      }
    }
    i += 1;
  }

  // Prefer the largest array of objects (usually `iconsData` over small helper lists)
  return candidates.sort((a, b) => b.length - a.length);
}

/**
 * Converts a JS/TS literal array (`[{ id: 'xd', name: "Adobe XD", ... }]`)
 * safely into strict JSON without using `eval()` or `new Function()`.
 */
function jsLiteralToJson(jsLiteral: string): string {
  let out = "";
  let i = 0;

  while (i < jsLiteral.length) {
    const ch = jsLiteral[i];

    // Double-quoted string: copy verbatim
    if (ch === '"') {
      out += ch;
      i += 1;
      while (i < jsLiteral.length) {
        const c = jsLiteral[i];
        out += c;
        if (c === "\\" && i + 1 < jsLiteral.length) {
          out += jsLiteral[i + 1];
          i += 2;
          continue;
        }
        i += 1;
        if (c === '"') break;
      }
      continue;
    }

    // Single-quoted or backtick string: convert to valid JSON double-quoted string
    if (ch === "'" || ch === "`") {
      const delim = ch;
      out += '"';
      i += 1;
      while (i < jsLiteral.length) {
        const c = jsLiteral[i];
        if (c === "\\" && i + 1 < jsLiteral.length) {
          const next = jsLiteral[i + 1];
          if (next === "'" || next === "`") {
            out += next;
          } else if (next === '"') {
            out += '\\"';
          } else {
            out += `\\${next}`;
          }
          i += 2;
          continue;
        }
        if (c === delim) {
          i += 1;
          break;
        }
        if (c === '"') out += '\\"';
        else if (c === "\n") out += "\\n";
        else if (c === "\r") out += "\\r";
        else if (c === "\t") out += "\\t";
        else out += c;
        i += 1;
      }
      out += '"';
      continue;
    }

    out += ch;
    i += 1;
  }

  // Strip TypeScript `as const` or `as SomeType` assertions outside strings
  out = out.replace(/\s+as\s+[A-Za-z0-9_<>\[\]|&\s]+(?=[,}\]])/g, "");

  // Quote unquoted object keys: `{ id: ...` or `, categories: ...`
  out = out.replace(
    /([{,]\s*)([A-Za-z_$][A-Za-z0-9_$-]*)(\s*:)/g,
    '$1"$2"$3'
  );

  // Remove trailing commas before `}` or `]`
  out = out.replace(/,(\s*[}\]])/g, "$1");

  return out;
}

/**
 * Parses either pure JSON (array, or object containing an array of icons) OR
 * TypeScript/JavaScript source code exporting an icon array (e.g. `iconsData.ts`).
 */
export function parseIconMetadataSource(
  rawText: string
): Array<Record<string, unknown>> {
  const trimmed = (rawText || "").trim();
  if (!trimmed) {
    throw new Error("Metadata source is empty.");
  }

  // 1. Direct JSON fast path
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (x): x is Record<string, unknown> =>
          Boolean(x) && typeof x === "object" && !Array.isArray(x)
      );
    }
    if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      // Check common wrapper properties (`icons`, `data`, `items`)
      for (const k of ["icons", "iconsData", "data", "items", "entries"]) {
        if (Array.isArray(obj[k])) {
          return (obj[k] as unknown[]).filter(
            (x): x is Record<string, unknown> =>
              Boolean(x) && typeof x === "object" && !Array.isArray(x)
          );
        }
      }
      // Iconify-style map `{ "home": { body: "<path .../>", ... } }`
      const entries = Object.entries(obj).filter(
        ([, v]) => Boolean(v) && typeof v === "object" && !Array.isArray(v)
      );
      if (entries.length > 0) {
        return entries.map(([key, val]) => ({
          id: key,
          ...(val as Record<string, unknown>),
        }));
      }
    }
  } catch {
    // Fall through to TypeScript / JS parser
  }

  // 2. TypeScript / JavaScript object array extractor (zero-eval)
  const noComments = stripCommentsPreservingStrings(trimmed);
  const candidates = extractCandidateObjectArrays(noComments);

  for (const cand of candidates) {
    try {
      const jsonText = jsLiteralToJson(cand);
      const parsed = JSON.parse(jsonText) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const objs = parsed.filter(
          (x): x is Record<string, unknown> =>
            Boolean(x) && typeof x === "object" && !Array.isArray(x)
        );
        if (objs.length > 0) return objs;
      }
    } catch {
      /* try next candidate array */
    }
  }

  throw new Error(
    "Could not parse an icon array from the source. Provide a JSON array or a TypeScript/JS file exporting an array of icon objects."
  );
}

/**
 * Inspects parsed icon records and suggests automatic field mappings.
 */
export function detectFieldsAndSuggestMapping(
  records: Array<Record<string, unknown>>
): { fields: string[]; suggested: ImportFieldMapping } {
  const keySet = new Set<string>();
  for (const rec of records.slice(0, 50)) {
    for (const k of Object.keys(rec)) keySet.add(k);
  }
  const fields = Array.from(keySet);

  const pick = (candidates: string[]): string => {
    for (const c of candidates) {
      const hit = fields.find((f) => f.toLowerCase() === c.toLowerCase());
      if (hit) return hit;
    }
    return "";
  };

  return {
    fields,
    suggested: {
      idField: pick(["id", "slug", "key", "code", "name"]),
      nameField: pick(["name", "title", "label", "id"]),
      pathField: pick([
        "path",
        "file",
        "filename",
        "src",
        "svgPath",
        "iconPath",
        "route",
      ]),
      svgField: pick(["svg", "content", "markup", "body", "rawSvg"]),
      categoriesField: pick(["categories", "category", "group", "type"]),
      tagsField: pick(["keywords", "tags", "aliases", "searchTerms"]),
      urlField: pick(["url", "website", "homepage", "link", "href"]),
      descriptionField: pick(["description", "desc", "summary", "notes"]),
    },
  };
}

export function resolveSvgUrl(baseUrl: string, rawPath: string): string {
  const p = (rawPath || "").trim();
  if (!p) return "";
  if (/^https?:\/\//i.test(p)) return p;
  const cleanBase = (baseUrl || "").trim().replace(/\/+$/, "");
  const cleanPath = p.replace(/^\/+/, "");
  if (!cleanBase) return cleanPath;

  // Avoid duplicating trailing folder segment (e.g. base ends in `/icons` and path starts with `icons/`)
  const lastBaseSeg = cleanBase.split("/").pop()?.toLowerCase() || "";
  const firstPathSeg = cleanPath.split("/")[0]?.toLowerCase() || "";
  if (lastBaseSeg && lastBaseSeg === firstPathSeg) {
    const rest = cleanPath.slice(firstPathSeg.length + 1);
    return `${cleanBase}/${rest}`;
  }
  return `${cleanBase}/${cleanPath}`;
}
