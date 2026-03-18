import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__inner">
          <div className="brand">
            <div className="brand__mark" aria-hidden="true">
              JT
            </div>
            <div className="brand__text">
              <div className="brand__name">India Image Collection</div>
              <div className="brand__sub">Offline-first contributor + admin review</div>
            </div>
          </div>

          <nav className="nav">
            <NavLink
              to="/"
              className={({ isActive }) => (isActive ? 'nav__link isActive' : 'nav__link')}
              end
            >
              Home
            </NavLink>
            <NavLink
              to="/contribute"
              className={({ isActive }) => (isActive ? 'nav__link isActive' : 'nav__link')}
            >
              Contribute
            </NavLink>
            <NavLink
              to="/admin"
              className={({ isActive }) => (isActive ? 'nav__link isActive' : 'nav__link')}
            >
              Admin
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="main">
        <div className="container">{children}</div>
      </main>
    </div>
  )
}

