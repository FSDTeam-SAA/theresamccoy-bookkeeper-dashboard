export const CERTIFICATES_HREF = "/dashboard/certificates";
export const certificateHref = (id: string) => `${CERTIFICATES_HREF}/${id}`;

export const CERTIFICATES_TITLE = "Certificates";
export const CERTIFICATES_SUBTITLE =
  "Earned certifications from completed courses.";

export const CERTIFICATE_ICONS = {
  badge: "/images/certificates/certificate-badge.svg",
  arrowBrand: "/images/certificates/arrow-brand.svg",
} as const;
