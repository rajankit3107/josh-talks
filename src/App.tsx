import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './ui/AppShell'
import { AdminDashboardPage } from './ui/pages/AdminDashboardPage'
import { ContributorPage } from './ui/pages/ContributorPage'
import { HomePage } from './ui/pages/HomePage'

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/contribute" element={<ContributorPage />} />
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  )
}
