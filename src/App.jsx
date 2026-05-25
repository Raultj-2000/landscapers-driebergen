import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Kanban from './pages/Kanban'
import Leads from './pages/Leads'
import Clients from './pages/Clients'
import Invoices from './pages/Invoices'
import { supabase } from './lib/supabase'

// Warm up the Supabase connection immediately on app load so the first
// page query hits an already-open socket instead of paying TLS setup cost.
supabase.from('clients').select('id').limit(1).then(() => {})

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="kanban" element={<Kanban />} />
        <Route path="leads" element={<Leads />} />
        <Route path="clients" element={<Clients />} />
        <Route path="invoices" element={<Invoices />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
