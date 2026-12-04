import type { ComponentProps } from "react";

import { FormField as SharedFormField } from "@/components/shared/form-field";

// This screen always wired htmlFor -- preserved exactly via the shared
// component's flag.
export function FormField(
  props: Omit<ComponentProps<typeof SharedFormField>, "errorIcon">,
) {
  return <SharedFormField {...props} errorIcon />;
}
