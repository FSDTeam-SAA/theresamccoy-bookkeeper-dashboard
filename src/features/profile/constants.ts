export const PROFILE_ROUTES = {
  view: "/dashboard/profile",
  edit: "/dashboard/profile/edit",
} as const;

export const PROFILE_HEADER = {
  title: "Profile & Skills",
  subtitle: "Here's an overview of your Profile and skills.",
} as const;

const ICON_DIR = "/images/profile";

/** Figma-exported assets (downloaded into public/images/profile). */
export const PROFILE_ICONS = {
  editPen: `${ICON_DIR}/edit-pen.svg`,
  location: `${ICON_DIR}/location.svg`,
  dot: `${ICON_DIR}/dot.svg`,
  certificate: `${ICON_DIR}/certificate-check.svg`,
  divider: `${ICON_DIR}/divider.svg`,
  portfolioFile: `${ICON_DIR}/portfolio-file.svg`,
  photoEdit: `${ICON_DIR}/photo-edit.svg`,
  upload: `${ICON_DIR}/upload.svg`,
  chipClose: `${ICON_DIR}/chip-close.svg`,
  plus: `${ICON_DIR}/plus.svg`,
  pdfUpload: `${ICON_DIR}/pdf-upload.svg`,
} as const;

// The API only accepts PDF documents.
export const RESUME_ACCEPT = ".pdf,application/pdf";
