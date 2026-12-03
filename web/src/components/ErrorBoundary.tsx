import { Component, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { ErrorScreen, ERRORS } from './ErrorScreen'

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) { console.error('Page crashed:', error) }
  render() {
    return this.state.failed
      ? <div className="container"><ErrorScreen config={ERRORS['500']} /></div>
      : this.props.children
  }
}

/** Shows the 500 page when a screen crashes while rendering. Moving to another page clears it. */
export function ErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return <Boundary key={pathname}>{children}</Boundary>
}
