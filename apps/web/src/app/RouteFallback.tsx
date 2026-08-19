import { Skeleton, SkeletonText } from "../components/ui";

/** Shown while a lazily loaded route chunk downloads. */
export function RouteFallback() {
  return (
    <div className="page py-10">
      <Skeleton className="h-8 w-52" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <SkeletonText lines={4} />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}
