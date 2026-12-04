import { Label } from "@/components/ui/label";

interface DetailFieldProps {
  label: string;
  children: React.ReactNode;
}

export function DetailField({ label, children }: DetailFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {label}
      </Label>
      {children}
    </div>
  );
}
