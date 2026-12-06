export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-0 animate-pulse">
      <div className="aspect-[4/3] w-full bg-[#EBF3FF]" />
      <div className="space-y-3 p-4">
        <div className="flex justify-between">
          <div className="h-3 w-16 rounded bg-[#E2E8F0]" />
          <div className="h-3 w-14 rounded bg-[#E2E8F0]" />
        </div>
        <div className="h-4 w-4/5 rounded bg-[#E2E8F0]" />
        <div className="h-3 w-24 rounded bg-[#F1F5F9]" />
        <div className="flex items-center justify-between pt-2">
          <div className="h-6 w-24 rounded bg-[#E2E8F0]" />
          <div className="h-10 w-10 rounded-xl bg-[#EBF3FF]" />
        </div>
      </div>
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
      <div className="h-[440px] w-full animate-pulse rounded-3xl bg-gradient-to-r from-[#EBF3FF] via-[#F4F8FF] to-[#E2EEFF]" />
    </div>
  );
}
