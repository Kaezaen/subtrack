import { cn } from "@/lib/utils"

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-[0.5625rem] bg-brand text-brand-foreground",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 27"
        fill="none"
        className="size-[62%]"
        focusable="false"
      >
        <path
          d="M17.5 7H9.25a3.25 3.25 0 0 0 0 6.5h5.5a3.25 3.25 0 0 1 0 6.5H6.5M15 4.5l2.5 2.5L15 9.5M9 17.5 6.5 20 9 22.5"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}
