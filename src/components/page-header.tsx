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
    <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-(--page-header-spacing)">
      <div className="min-w-0">
        <h1 className="text-page-title font-semibold tracking-[-0.04em] text-balance">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-prose text-body text-pretty text-muted-foreground">
            {description}
          </p>
        ) : null}
        {supportingInformation ? (
          <div className="mt-3 text-small text-muted-foreground">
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
