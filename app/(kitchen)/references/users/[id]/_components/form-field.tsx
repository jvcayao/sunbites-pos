import type { ComponentProps } from "react";

import { FormField as SharedFormField } from "@/components/shared/form-field";

// This screen never set htmlFor/hint/errorIcon -- plain-text FieldError,
// no icon/role="alert" -- preserved via the shared component's default.
export function FormField(
  props: Omit<ComponentProps<typeof SharedFormField>, "errorIcon">,
) {
  return <SharedFormField {...props} />;
}
