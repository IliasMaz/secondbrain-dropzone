import { NavLink, Outlet } from 'react-router'

export function AppLayout() {
  return (
    <div className="app">
      <header className="app-header">
        <span className="app-title">SecondBrain Dropzone</span>
        <nav aria-label="Primary">
          <NavLink to="/" end>
            Inbox
          </NavLink>
          <NavLink to="/search">Search</NavLink>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  )
}
