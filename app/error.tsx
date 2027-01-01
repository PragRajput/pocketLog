"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RotateCcw } from "lucide-react";

// Shown when a page can't load, such as during a short database outage.
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);

  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <AlertTriangle className="h-10 w-10 text-amber-500" />
      <h1 className="mt-4 text-lg font-semibold text-gray-900">This page didn&apos;t load</h1>
      <p className="mb-5 mt-1 max-w-xs text-sm text-gray-600">Check your connection and try again. Your data is safe.</p>
      <Button onClick={() => retry()}><RotateCcw size={15} /> Try again</Button>
    </div>
  );
}
