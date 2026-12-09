import { Component, type ReactNode, Suspense } from "react"

class ChartErrorBoundary extends Component<
  { children: ReactNode },
  { unavailable: boolean }
> {
  state = { unavailable: false }

  static getDerivedStateFromError() {
    return { unavailable: true }
  }

  render() {
    return this.state.unavailable ? (
      <p role="status" className="py-3 text-small text-muted-foreground">
        Chart unavailable. The report values are still available on this page.
      </p>
    ) : (
      this.props.children
    )
  }
}

export function ChartFrame({
  children,
  loadingClassName,
}: {
  children: ReactNode
  loadingClassName: string
}) {
  return (
    <ChartErrorBoundary>
      <Suspense
        fallback={
          <p
            role="status"
            className={
              loadingClassName + " py-3 text-small text-muted-foreground"
            }
          >
            Loading chart…
          </p>
        }
      >
        {children}
      </Suspense>
    </ChartErrorBoundary>
  )
}
