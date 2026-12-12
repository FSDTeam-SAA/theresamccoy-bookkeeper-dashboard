"use client";

import { EditCertificationsSection } from "./edit-certifications-section";
import { EditOtherSection } from "./edit-other-section";
import { EditPersonalSection } from "./edit-personal-section";
import { EditPortfolioSection } from "./edit-portfolio-section";
import { EditSkillsSection } from "./edit-skills-section";
import { EditSummaryCard } from "./edit-summary-card";
import { ProfileGate } from "./profile-gate";

/** Each section saves independently through `PATCH /bookkeeper/profile/me`. */
export function ProfileEdit() {
  return (
    <ProfileGate>
      {(profile) => (
        <>
          <EditSummaryCard profile={profile} />
          <EditPersonalSection profile={profile} />
          <EditSkillsSection skills={profile.skills} />
          <EditCertificationsSection certificates={profile.certificates} />
          <EditPortfolioSection portfolio={profile.portfolio} />
          <EditOtherSection other={profile.other} />
        </>
      )}
    </ProfileGate>
  );
}
