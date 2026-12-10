import type { PreRegistrationDetail } from "@/types/pre-registration";

interface ContactCardProps {
  contact: PreRegistrationDetail["contacts"][number];
}

export function ContactCard({ contact }: ContactCardProps) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground">
          {contact.full_name}
        </span>
        <div className="flex items-center gap-2">
          {contact.is_primary && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
              Primary
            </span>
          )}
          <span className="text-xs text-muted-foreground capitalize">
            {contact.relationship}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span>{contact.phone}</span>
        {contact.email && <span>{contact.email}</span>}
        {contact.address && (
          <span className="col-span-2">{contact.address}</span>
        )}
      </div>
    </div>
  );
}
