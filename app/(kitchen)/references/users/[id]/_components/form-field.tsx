import type { ComponentProps } from "react";

import { FormField as SharedFormField } from "@/components/shared/form-field";

export function FormField(
  props: Omit<ComponentProps<typeof SharedFormField>, "errorIcon">,
) {
  return <SharedFormField {...props} errorIcon />;
}
