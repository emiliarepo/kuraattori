import { CardSkeleton, Skeleton } from "~/app/_components/Skeleton";

export default function BrowseLoading() {
  return (
    <div className="py-8 sm:grid sm:grid-cols-[minmax(12rem,22%)_minmax(0,1fr)] sm:items-start sm:gap-x-10">
      <div className="mb-6 flex items-baseline justify-between gap-4 sm:col-span-2">
        <Skeleton className="h-24 w-60 sm:h-36" />
      </div>
      <aside className="mb-4 hidden sm:mb-0 sm:block">
        <Skeleton className="h-96 w-full" />
      </aside>
      <div className="grid grid-cols-2 gap-5">
        {Array.from({ length: 4 }, (_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
