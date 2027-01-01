import { Skeleton } from "~/app/_components/Skeleton";

export default function ExhibitionDetailLoading() {
  return (
    <div className="py-8">
      <Skeleton className="h-3 w-1/2" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        <Skeleton className="aspect-[4/3] w-full" />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-24 w-full sm:h-36" />
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-2 w-full" />
          <Skeleton className="h-11 w-full rounded-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    </div>
  );
}
