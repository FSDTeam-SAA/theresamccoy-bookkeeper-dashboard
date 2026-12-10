// Shapes returned by the NestJS backend (theresamccoy_backend_nestjs).
// Contact fields (email, phone, address, ...) are redacted by the API unless
// the caller owns the record or a paid engagement unlocked them, so they are
// always optional here. Feature-specific shapes live in features/<x>/types.ts.

export type Id = string;

/** A populated `User` reference (`firstName lastName profilePicture`). */
export type UserRef = {
  _id: Id;
  firstName?: string;
  lastName?: string;
  profilePicture?: string;
  role?: string;
  email?: string;
};

export type CurrentUser = UserRef & {
  email?: string;
  phoneNumber?: string;
  address?: string;
  role: string;
  status?: "active" | "suspended";
  createdAt?: string;
};
