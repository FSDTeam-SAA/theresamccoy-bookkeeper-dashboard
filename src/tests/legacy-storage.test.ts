import {
  clearMigratedLegacyStorage,
  MIGRATED_LEGACY_KEYS,
} from "@/lib/legacy-storage";

it("removes only migrated keys and leaves still-mock features untouched", () => {
  localStorage.setItem("bookkeeper-settings", "{}");
  localStorage.setItem("bookkeeper-apply-draft", "{}");
  localStorage.setItem("bookkeeper-applications", "{}");
  localStorage.setItem("bookkeeper-profile", "{}");
  localStorage.setItem("bookkeeper-courses", "{}");
  clearMigratedLegacyStorage();
  expect(localStorage.getItem("bookkeeper-settings")).toBeNull();
  expect(localStorage.getItem("bookkeeper-apply-draft")).toBeNull();
  expect(localStorage.getItem("bookkeeper-applications")).toBeNull();
  expect(localStorage.getItem("bookkeeper-profile")).toBeNull();
  expect(localStorage.getItem("bookkeeper-courses")).toBe("{}");
  expect(MIGRATED_LEGACY_KEYS).toContain("bookkeeper-settings");
});

it("does not throw when storage is blocked", () => {
  expect(() =>
    clearMigratedLegacyStorage({
      removeItem: () => {
        throw new Error("blocked");
      },
    }),
  ).not.toThrow();
});
