import type { ComponentProps } from "react";

import { FieldError as SharedFieldError } from "@/components/shared/field-error";

// This screen always showed the error icon -- preserved exactly via the
// shared component's flag.
export function FieldError(
  props: Omit<ComponentProps<typeof SharedFieldError>, "icon">,
) {
  return <SharedFieldError {...props} icon />;
}
