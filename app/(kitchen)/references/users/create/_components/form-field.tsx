import type { ComponentProps } from "react";

import { FormField as SharedFormField } from "@/components/shared/form-field";

import type { CreateUserFormData as FormData } from "@/lib/validation/users";

export type SetField = <K extends keyof FormData>(
  key: K,
  value: FormData[K],
) => void;

// This screen never set htmlFor/hint and always showed the error icon.
export function FormField(
  props: Omit<ComponentProps<typeof SharedFormField>, "errorIcon">,
) {
  return <SharedFormField {...props} errorIcon />;
}
