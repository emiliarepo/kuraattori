import { CardSkeleton, Skeleton } from "./_components/Skeleton";
export default function HomeLoading() {
  return (
    <div className="kaari-home" aria-hidden>
      <Skeleton className="my-6 h-11 w-2/3 rounded-full" />
      <div className="deck">
        <div className="deck-stage">
          <CardSkeleton />
        </div>
        <Skeleton className="mx-auto mt-8 h-11 w-52 rounded-full" />
      </div>
    </div>
  );
}
