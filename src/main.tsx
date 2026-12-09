import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { createBrowserRouter, RouterProvider } from "react-router"
import { routes } from "@/app/router"
import "@/styles/index.css"

const root = document.getElementById("root")

if (!root) {
  throw new Error("Application root is missing.")
}

const router = createBrowserRouter(routes)

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
