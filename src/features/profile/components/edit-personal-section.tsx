"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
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
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { applyServerErrors, getErrorMessage } from "@/lib/http";
import { useSaveProfile } from "../api";
import { personalToFields } from "../mappers";
import type { Profile } from "../types";
import { personalInfoSchema, type PersonalInfoValues } from "../schemas";
import {
  SectionCard,
  fieldClass,
  fieldErrorClass,
  fieldLabelClass,
  sectionButtonClass,
} from "./profile-ui";

const FIELD_NAMES = ["fullName", "location", "phone", "bio"] as const;

const FIELDS: {
  name: Exclude<keyof PersonalInfoValues, "bio">;
  label: string;
  type: string;
  autoComplete: string;
}[] = [
  { name: "fullName", label: "Full Name", type: "text", autoComplete: "name" },
  {
    name: "location",
    label: "Location",
    type: "text",
    autoComplete: "address-level2",
  },
  { name: "phone", label: "Phone", type: "tel", autoComplete: "tel" },
];

export function EditPersonalSection({ profile }: { profile: Profile }) {
  const { email, ...editable } = profile.personal;
  const save = useSaveProfile();

  const form = useForm<PersonalInfoValues>({
    resolver: zodResolver(personalInfoSchema),
    defaultValues: editable,
  });

  const onSubmit = async (values: PersonalInfoValues) => {
    try {
      await save.mutateAsync({ fields: personalToFields(values) });
    } catch (error) {
      if (!applyServerErrors(error, form.setError, FIELD_NAMES))
        toast.error(getErrorMessage(error, "Could not save your changes."));
      return;
    }
    form.reset(values);
    toast.success("Personal information saved");
  };

  return (
    <SectionCard title="Personal Information" titleId="edit-personal">
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-3">
              <label htmlFor="profile-email" className={fieldLabelClass}>
                Email
              </label>
              <Input
                id="profile-email"
                type="email"
                value={email}
                readOnly
                aria-describedby="profile-email-note"
                className={cn(fieldClass, "cursor-not-allowed opacity-70")}
              />
              <p
                id="profile-email-note"
                className="font-onest text-[12px] text-[#6a6a6a]"
              >
                Your sign-in email can’t be changed here.
              </p>
            </div>
            {FIELDS.map((field) => (
              <FormField
                key={field.name}
                control={form.control}
                name={field.name}
                render={({ field: input }) => (
                  <FormItem className="gap-3">
                    <FormLabel className={fieldLabelClass}>
                      {field.label}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type={field.type}
                        autoComplete={field.autoComplete}
                        className={fieldClass}
                        {...input}
                      />
                    </FormControl>
                    <FormMessage className={fieldErrorClass} />
                  </FormItem>
                )}
              />
            ))}
          </div>
          <FormField
            control={form.control}
            name="bio"
            render={({ field }) => (
              <FormItem className="gap-3">
                <FormLabel className={fieldLabelClass}>
                  Professional Bio
                </FormLabel>
                <FormControl>
                  <Textarea
                    rows={4}
                    className={cn(fieldClass, "min-h-[120px] resize-y")}
                    {...field}
                  />
                </FormControl>
                <FormMessage className={fieldErrorClass} />
              </FormItem>
            )}
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              variant="brand"
              disabled={form.formState.isSubmitting}
              className={sectionButtonClass}
            >
              {form.formState.isSubmitting ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </Form>
    </SectionCard>
  );
}
