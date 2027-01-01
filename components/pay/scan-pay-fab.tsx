"use client";

import { UpiPayDialog } from "./upi-pay-dialog";
import { Button } from "@/components/ui/button";
import { ScanLine } from "lucide-react";

// The phone's Pay button, above the bottom tabs and within thumb reach. Place it
// last on a page: the spacer keeps it from covering the final row.
export function ScanPayFab(props: Omit<React.ComponentProps<typeof UpiPayDialog>, "trigger">) {
  return (
    <div className="md:hidden">
      <div aria-hidden className="h-16" />
      <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-30">
        <UpiPayDialog
          {...props}
          trigger={
            <Button className="h-12 rounded-full px-5 shadow-lg shadow-indigo-600/30">
              <ScanLine size={18} /> Pay
            </Button>
          }
        />
      </div>
    </div>
  );
}
