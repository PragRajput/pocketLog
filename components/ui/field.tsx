import { cn } from "@/lib/utils";
import { Label } from "./label";

interface Props {
  label: React.ReactNode;
  htmlFor: string;
  optional?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function Field({ label, htmlFor, optional, className, children }: Props) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {optional && <span className="font-normal text-gray-500"> (optional)</span>}
      </Label>
      {children}
    </div>
  );
}

/** Buttons at the bottom of a form: side by side and full width on phones. */
export function FormActions({ children }: { children: React.ReactNode }) {
  return <div className="flex gap-2 pt-1 [&>*]:flex-1 sm:justify-end sm:[&>*]:flex-none">{children}</div>;
}
