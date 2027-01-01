import { ReactNode } from "react";
import { ReviewBell } from "@/components/pay/review-center";

interface HeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function Header({ title, description, action }: HeaderProps) {
  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h1 className="text-xl md:text-2xl font-bold text-gray-900">{title}</h1>
        <div className="flex flex-shrink-0 items-center gap-2">
          {action}
          {/* Phones have it in the top bar. */}
          <ReviewBell className="hidden md:block" />
        </div>
      </div>
      {description && <p className="mt-1 text-sm text-gray-600">{description}</p>}
    </div>
  );
}
