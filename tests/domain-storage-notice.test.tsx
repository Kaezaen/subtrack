import { act, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { DomainStorageNotice } from "@/app/domain-storage-notice"
import { createDomainStore } from "@/state/domain-store"
import { sampleInput } from "./domain/fixtures"

describe("domain storage notice", () => {
  it("keeps successful startup quiet", () => {
    const store = createDomainStore({
      getStorage: () => ({ getItem: () => null, setItem: () => undefined }),
    })
    render(<DomainStorageNotice store={store} />)
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("reports preserved invalid data and adds unsaved status after a session change", async () => {
    const store = createDomainStore({
      getStorage: () => ({
        getItem: () => "{invalid",
        setItem: () => undefined,
      }),
    })
    render(<DomainStorageNotice store={store} />)
    expect(screen.getByRole("status")).toHaveTextContent(
      /original data is preserved/i,
    )
    expect(screen.getByRole("status")).not.toHaveTextContent(
      /changes in this session have not been saved/i,
    )
    await act(async () => {
      await store.getState().addSubscription(sampleInput)
    })
    expect(screen.getByRole("status")).toHaveTextContent(
      /changes in this session have not been saved/i,
    )
  })
})
