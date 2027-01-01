import { CardSkeleton, Skeleton } from "~/app/_components/Skeleton";

function RailSkeleton() {
  return (
    <section className="mt-8">
      <Skeleton className="mb-4 h-8 w-40" />
      <div className="card-rail flex overflow-hidden">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex-none">
            <CardSkeleton />
          </div>
        ))}
      </div>
    </section>
  );
}

export default function HomeLoading() {
  return (
    <>
      <div className="bg-cobalt -mx-(--gutter) grid sm:grid-cols-[49%_51%]">
        <Skeleton className="h-[76vw] sm:col-start-2 sm:h-[clamp(430px,46vw,736px)]" />
        <div className="flex min-h-80 flex-col justify-center gap-6 px-(--gutter) sm:col-start-1 sm:row-start-1">
          <Skeleton className="h-3 w-1/3 opacity-40" />
          <Skeleton className="h-24 w-full opacity-40" />
          <Skeleton className="h-11 w-1/2 rounded-full opacity-40" />
        </div>
      </div>
      <RailSkeleton />
      <RailSkeleton />
    </>
  );
}
