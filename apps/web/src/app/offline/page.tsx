import { Link } from "react-router-dom"

import { WifiOff } from '@/office/ui/common/icons'

export default function Offline() {
  return (
    <main className="offline">
      <WifiOff size={80} aria-label="Connection unavailable" />
      <h1>Something went wrong</h1>
      <p>Check your internet connection and try again.</p>
      <Link to="/app" className="btn btn-primary">
        Retry
      </Link>
    </main>
  )
}
