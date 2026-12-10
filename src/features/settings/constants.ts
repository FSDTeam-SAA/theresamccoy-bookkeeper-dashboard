import type { SettingsTab } from "./types";

/**
 * Copy transcribed from Figma (file YcS6lbNoziPOaqZ1QPNCSk):
 * profile tab = node 11380:12092, password tab = node 11380:12024.
 */

export const SETTINGS_HREF = "/dashboard/settings";
export const SETTINGS_PASSWORD_HREF = `${SETTINGS_HREF}/password`;
export const EDIT_PROFILE_HREF = "/dashboard/profile/edit";

export const SETTINGS_TITLE = "Settings";
// Verbatim from Figma (the frame reuses the Engagement subtitle).
export const SETTINGS_SUBTITLE =
  "Your active marketplace engagements and project workspaces.";

export const SETTINGS_TABS: { id: SettingsTab; label: string; href: string }[] =
  [
    { id: "profile", label: "Profile", href: SETTINGS_HREF },
    { id: "password", label: "Password", href: SETTINGS_PASSWORD_HREF },
  ];

export const ICONS = {
  verified: "/images/settings/check-verified.svg",
  eye: "/images/settings/eye.svg",
  avatar: "/images/settings/profile-avatar.jpg",
} as const;

export const PASSWORD_MIN_LENGTH = 8;
