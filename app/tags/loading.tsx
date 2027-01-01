import { Skeleton } from "@/components/ui/skeleton";

export default function TagsLoading() {
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="space-y-3 rounded-xl border border-gray-100 bg-white p-5">
            <Skeleton className="h-5 w-32" /><Skeleton className="h-8 w-28" /><Skeleton className="h-16 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
