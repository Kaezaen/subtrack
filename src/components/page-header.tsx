import type { ReactNode } from "react"

type PageHeaderProps = {
  title: string
  description?: string
  actions?: ReactNode
  supportingInformation?: ReactNode
}

export function PageHeader({
  title,
  description,
  actions,
  supportingInformation,
}: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div className="min-w-0">
        <h1 className="text-page-title font-semibold tracking-[-0.04em] text-balance wrap-anywhere">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-prose text-small text-pretty text-muted-foreground">
            {description}
          </p>
        ) : null}
        {supportingInformation ? (
          <div className="mt-1 text-small text-muted-foreground">
            {supportingInformation}
          </div>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  )
}
