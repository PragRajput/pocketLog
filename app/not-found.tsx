import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <h1 className="text-lg font-semibold text-gray-900">There&apos;s nothing here</h1>
      <p className="mb-5 mt-1 max-w-xs text-sm text-gray-600">The link may be old or mistyped.</p>
      <Link href="/" className={buttonVariants()}>Go to dashboard</Link>
    </div>
  );
}
