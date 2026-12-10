"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useBookkeeperProfile, useCurrentUser } from "@/features/account/api";
import { applyServerErrors, getErrorMessage } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useSavePersonalInfo } from "../api";
import { personalInfoSchema, type PersonalInfoValues } from "../schema";
import {
  discardButton,
  fieldError,
  fieldInput,
  fieldLabel,
  saveButton,
  sectionTitle,
  settingsCard,
} from "./settings-styles";

const FIELD_NAMES = ["firstName", "lastName", "phoneNumber"] as const;

const FIELDS: {
  name: keyof PersonalInfoValues;
  label: string;
  type: string;
  autoComplete: string;
  inputMode?: "email" | "tel";
}[] = [
  {
    name: "firstName",
    label: "First Name",
    type: "text",
    autoComplete: "given-name",
  },
  {
    name: "lastName",
    label: "Last Name",
    type: "text",
    autoComplete: "family-name",
  },
  {
    name: "phoneNumber",
    label: "Phone Number",
    type: "tel",
    autoComplete: "tel",
    inputMode: "tel",
  },
];

/**
 * Profile tab form (Figma 11380:12128). Name and phone are saved to the
 * server; email is shown read-only because the API cannot change it.
 */
export function PersonalInfoForm() {
  const user = useCurrentUser();
  const profile = useBookkeeperProfile();
  const save = useSavePersonalInfo(profile.data);

  // The marketplace profile (when it exists) is the source of truth for the
  // name and phone; otherwise fall back to the account.
  const source = profile.data ?? user.data;
  const saved: PersonalInfoValues | undefined = source
    ? {
        firstName: source.firstName ?? "",
        lastName: source.lastName ?? "",
        phoneNumber: (profile.data?.phoneNumber ?? user.data?.phoneNumber) ?? "",
      }
    : undefined;

  const form = useForm<PersonalInfoValues>({
    resolver: zodResolver(personalInfoSchema),
    defaultValues: { firstName: "", lastName: "", phoneNumber: "" },
    // Re-syncs whenever fresh server data arrives (initial load, after save).
    values: saved,
    mode: "onTouched",
  });

  const loading = user.isPending || (profile.isPending && !profile.isError);
  const failed = user.isError || (profile.isError && !profile.data);

  const onSubmit = async (values: PersonalInfoValues) => {
    try {
      await save.mutateAsync(values);
      toast.success("Personal information saved");
    } catch (error) {
      if (!applyServerErrors(error, form.setError, FIELD_NAMES))
        toast.error(getErrorMessage(error, "Could not save your changes."));
    }
  };

  const { isDirty, isSubmitting } = form.formState;
  const email = user.data?.email ?? profile.data?.email ?? "";

  if (failed)
    return (
      <section aria-labelledby="personal-info-title" className={settingsCard}>
        <h2 id="personal-info-title" className={sectionTitle}>
          Personal Information
        </h2>
        <p role="alert" className={fieldError}>
          We couldn’t load your details.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => {
              void user.refetch();
              void profile.refetch();
            }}
          >
            Try again
          </button>
        </p>
      </section>
    );

  return (
    <section
      aria-labelledby="personal-info-title"
      aria-busy={loading}
      className={settingsCard}
    >
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-10"
        >
          <div className="flex flex-col gap-4">
            <h2 id="personal-info-title" className={sectionTitle}>
              Personal Information
            </h2>
            {loading ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-[72px] w-full" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {FIELDS.slice(0, 2).map((field) => (
                  <PersonalField key={field.name} form={form} field={field} />
                ))}
                <div className="flex flex-col gap-2">
                  <label htmlFor="settings-email" className={fieldLabel}>
                    Email Address
                  </label>
                  <Input
                    id="settings-email"
                    type="email"
                    value={email}
                    readOnly
                    aria-describedby="settings-email-note"
                    className={cn(fieldInput, "cursor-not-allowed opacity-70")}
                  />
                  <p
                    id="settings-email-note"
                    className="font-onest text-[14px] leading-[1.3] text-[#6c757d]"
                  >
                    Your email can’t be changed here. Contact support to update it.
                  </p>
                </div>
                <PersonalField form={form} field={FIELDS[2]} />
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end sm:gap-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => form.reset(saved)}
              disabled={!isDirty}
              className={discardButton}
            >
              Discard Changes
            </Button>
            <Button
              type="submit"
              variant="brand"
              disabled={loading || !isDirty || isSubmitting}
              className={saveButton}
            >
              {isSubmitting ? "Saving…" : "Save Changes"}
            </Button>
          </div>
        </form>
      </Form>
    </section>
  );
}

function PersonalField({
  form,
  field,
}: {
  form: ReturnType<typeof useForm<PersonalInfoValues>>;
  field: (typeof FIELDS)[number];
}) {
  return (
    <FormField
      control={form.control}
      name={field.name}
      render={({ field: control }) => (
        <FormItem className="gap-2">
          <FormLabel className={cn(fieldLabel, "data-[error=true]:text-alert")}>
            {field.label}
          </FormLabel>
          <FormControl>
            <Input
              {...control}
              type={field.type}
              autoComplete={field.autoComplete}
              inputMode={field.inputMode}
              className={fieldInput}
            />
          </FormControl>
          <FormMessage className={fieldError} />
        </FormItem>
      )}
    />
  );
}
