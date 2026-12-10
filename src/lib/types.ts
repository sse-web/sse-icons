export interface SseUserSummary {
  sub: string;
  name: string;
  username: string | null;
  email: string;
  image: string | null;
  discordId: string | null;
  sseRole: string;
  sseRoles: string[];
  ssePermissions: string[];
  isAdmin: boolean;
}

export interface AuthStateResponse {
  loggedIn: boolean;
  isAdmin: boolean;
  autoSsoEligible: boolean;
  user: SseUserSummary | null;
  sseOAuthConfigured: boolean;
  accountsUrl: string;
  appUrl: string;
}

export type SemverBump = "patch" | "minor" | "major";

export type OptimizationPreset = "safe" | "balanced" | "aggressive";

export interface OptimizationOptions {
  enabled: boolean;
  preset: OptimizationPreset;
  floatPrecision?: number;
  removeDimensions?: boolean;
  removeTitle?: boolean;
  convertToCurrentColor?: boolean;
}

export type ExportFormat =
  | "svg"
  | "webp"
  | "png"
  | "avif"
  | "jpeg"
  | "ico"
  | "all";

export type SizeUnit = "px" | "rem" | "em" | "pt" | "in" | "cm" | "mm";

export interface IconVersionPublic {
  version: string;
  bumpType: "initial" | SemverBump;
  notes: string;
  svg: string;
  originalBytes: number;
  optimizedBytes: number;
  savedPercent: number;
  optimizationPreset: OptimizationPreset | "none";
  viewBox: string;
  deprecated: boolean;
  deprecationReason: string | null;
  createdAt: string;
  createdBy: string;
}

export interface IconVersionAdmin extends IconVersionPublic {
  rawSvg: string;
}

export interface IconListItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  currentVersion: string;
  versionCount: number;
  svg: string;
  viewBox: string;
  originalBytes: number;
  optimizedBytes: number;
  savedPercent: number;
  deprecated: boolean;
  deprecationReason: string | null;
  replacementSlug: string | null;
  downloads: number;
  createdAt: string;
  updatedAt: string;
}

export interface IconDetailPublic extends IconListItem {
  versions: IconVersionPublic[];
}

export interface IconDetailAdmin extends IconListItem {
  versions: IconVersionAdmin[];
}
