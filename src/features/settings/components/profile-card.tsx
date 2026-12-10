"use client";

import Image from "next/image";
import Link from "next/link";
import { Libre_Caslon_Text } from "next/font/google";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useBookkeeperProfile, useCurrentUser } from "@/features/account/api";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EDIT_PROFILE_HREF, ICONS } from "../constants";
import { settingsCard } from "./settings-styles";

// Figma "Heading 6": Libre Caslon Text italic, only used for the profile name.
const caslon = Libre_Caslon_Text({
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  display: "swap",
});

/** Cover banner, avatar and summary shared by both Settings tabs. */
export function ProfileCard() {
  const user = useCurrentUser();
  const profile = useBookkeeperProfile();
  const p = profile.data;
  const u = user.data;
  const loading = user.isPending;
  const name =
    [p?.firstName ?? u?.firstName, p?.lastName ?? u?.lastName]
      .filter(Boolean)
      .join(" ") || "Your profile";
  const location = [p?.city, p?.state].filter(Boolean).join(", ");
  const joined = u?.createdAt
    ? `Joined ${formatDate(u.createdAt, "MMMM yyyy")}`
    : "";

  return (
    <section aria-labelledby="settings-profile-name" className={settingsCard}>
      <div className="flex flex-col items-center">
        <div
          aria-hidden="true"
          className="-mb-16 h-[160px] w-full rounded-[8px] bg-brand-900/80 sm:-mb-[86px] sm:h-[260px]"
        />
        <div className="flex w-full max-w-[340px] flex-col items-center gap-4">
          <span className="relative flex size-[128px] overflow-hidden rounded-full border-8 border-white bg-white sm:size-[160px]">
            <UserAvatar
              name={name}
              src={p?.profilePicture ?? u?.profilePicture}
              size={160}
              className="size-full!"
            />
          </span>

          <div className="flex w-full flex-col items-center gap-6 text-center">
            <div className="flex w-full flex-col items-center gap-2">
              <div className="flex flex-col items-center gap-4">
                <div className="flex items-center gap-2">
                  {loading ? (
                    <Skeleton className="h-9 w-48" />
                  ) : (
                    <h2
                      id="settings-profile-name"
                      className={cn(
                        caslon.className,
                        "text-[26px] leading-[1.2] font-semibold text-brand-900 italic sm:text-[32px]",
                      )}
                    >
                      {name}
                    </h2>
                  )}
                  {p?.status === "approved" ? (
                    <Image
                      src={ICONS.verified}
                      width={22}
                      height={22}
                      alt="Approved bookkeeper"
                    />
                  ) : null}
                </div>
                <div className="flex flex-col items-center gap-2">
                  {p?.professionalTitle ? (
                    <p className="font-onest text-[16px] leading-[1.2] text-[#2b2b2b]">
                      {p.professionalTitle}
                    </p>
                  ) : null}
                  <p className="flex flex-wrap items-center justify-center gap-x-[14px] gap-y-1 font-onest text-[14px] leading-[1.2] font-light text-[#707070]">
                    {location ? <span>{location}</span> : null}
                    {location && joined ? (
                      <span
                        aria-hidden="true"
                        className="h-6 w-px bg-[#9d9d9d]"
                      />
                    ) : null}
                    {joined ? <span>{joined}</span> : null}
                  </p>
                </div>
              </div>
            </div>

            <Button
              asChild
              variant="brand"
              className="h-12 w-full rounded-[4px] p-[10px] text-[16px] leading-[1.2] font-medium text-white"
            >
              <Link href={EDIT_PROFILE_HREF}>Edit Profile</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
