import React, { lazy, Suspense, useEffect } from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom"

import "./styles/globals.css"
import "./styles/office.css"
import "./styles/build.css"
import "./styles/meeting.css"
import "./styles/glass.css"
import "./styles/calendar.css"
import "./styles/office-3d.css"
import "./styles/liquid.css"
import "./styles/build-glass.css"
import "./styles/social.css"
import "./styles/liquid-controls.css"
import "./styles/documentation.css"
import "./styles/appearance.css"
import "./styles/scrollbars.css"
import "./styles/glass-optics.css"
import "./styles/office-island.css"
import "./styles/ai-workforce.css"
import { installRefraction } from './office/ui/glass/refraction'

import Home from "./app/page"
const Office = lazy(() => import("./office/Office"))
const Documentation = lazy(() => import("./modules/documentation/Documentation"))
import Offline from "./app/offline/page"

try {
  const mode = localStorage.getItem("oppera-color-mode")
  if (mode === "light" || mode === "dark" || mode === "system") document.documentElement.dataset.colorMode = mode
  const finish = localStorage.getItem("oppera-glass-finish")
  if (finish === "clear" || finish === "frosted") document.documentElement.dataset.glassFinish = finish
} catch {}

export function App() {
  useEffect(()=>installRefraction(),[])
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="office-loading">Opening your office…</div>}><Routes>
        <Route path="/" element={<Home />} />
        <Route path="/app" element={<Office />} />
        <Route path="/docs" element={<Documentation />} />
        <Route path="/docs/:id" element={<Documentation />} />
        <Route path="/dev/avatar" element={<Navigate to="/app" replace />} />
        <Route path="/dev/build" element={<Navigate to="/app" replace />} />
        <Route path="/dev/map" element={<Navigate to="/app" replace />} />
        <Route path="/offline" element={<Offline />} />
        <Route path="*" element={<Offline />} />
      </Routes></Suspense>
    </BrowserRouter>
  )
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
