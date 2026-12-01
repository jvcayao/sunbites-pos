interface InfoRowProps {
  label: string;
  value?: string | null;
  /**
   * parent-detail-screen.tsx only: treats an empty string as a value to
   * display (??) rather than falling back to the placeholder (||), unlike
   * every other caller. Preserved pending a decision on which is correct.
   */
  preserveEmptyString?: boolean;
}

export function InfoRow({ label, value, preserveEmptyString }: InfoRowProps) {
  const display = preserveEmptyString ? (value ?? "—") : value || "—";
  return (
    <div className="py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-foreground">{display}</p>
    </div>
  );
}
