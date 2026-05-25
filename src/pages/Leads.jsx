import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { getCache, setCache } from '../lib/cache'
import Modal from '../components/ui/Modal'
import Badge from '../components/ui/Badge'
import { Plus, Search } from 'lucide-react'

const STATUSES = ['New', 'Contacted', 'Qualified', 'Lost']
const SERVICE_TYPES = ['General Landscaping', 'Garden Design', 'Maintenance', 'Heavy Equipment']
const BLANK = { name: '', email: '', phone: '', service_type: '', status: 'New', notes: '' }

export default function Leads() {
  const [leads, setLeads] = useState(() => getCache('leads') || [])
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState({ open: false, lead: null })
  const [form, setForm] = useState(BLANK)
  const [saving, setSaving] = useState(false)

  useEffect(() => { fetchLeads() }, [])

  async function fetchLeads() {
    const { data } = await supabase.from('leads').select('*').order('created_at', { ascending: false })
    const rows = data || []
    setLeads(rows)
    setCache('leads', rows)
  }

  function openAdd() { setForm(BLANK); setModal({ open: true, lead: null }) }
  function openEdit(lead) {
    setForm({ name: lead.name, email: lead.email || '', phone: lead.phone || '', service_type: lead.service_type || '', status: lead.status, notes: lead.notes || '' })
    setModal({ open: true, lead })
  }
  function closeModal() { setModal({ open: false, lead: null }) }

  async function saveLead(e) {
    e.preventDefault()
    setSaving(true)
    if (modal.lead) {
      await supabase.from('leads').update({ ...form, updated_at: new Date().toISOString() }).eq('id', modal.lead.id)
    } else {
      await supabase.from('leads').insert(form)
    }
    await fetchLeads()
    setSaving(false)
    closeModal()
  }

  async function deleteLead() {
    if (!modal.lead) return
    await supabase.from('leads').delete().eq('id', modal.lead.id)
    await fetchLeads()
    closeModal()
  }

  const filtered = leads.filter(l => {
    const matchStatus = filter === 'All' || l.status === filter
    const matchSearch = !search || l.name.toLowerCase().includes(search.toLowerCase()) || l.email?.toLowerCase().includes(search.toLowerCase())
    return matchStatus && matchSearch
  })

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Leads</h1>
          <p className="text-sm text-gray-400 mt-0.5">{leads.length} total</p>
        </div>
        <button onClick={openAdd} className="flex items-center gap-1.5 px-3 py-2 bg-gray-900 text-white text-sm rounded-lg hover:bg-gray-800 transition-colors">
          <Plus className="w-4 h-4" /> New lead
        </button>
      </div>

      <div className="flex items-center gap-3 mb-5">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <input
            className="pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400 w-56"
            placeholder="Search leads…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1">
          {['All', ...STATUSES].map(s => (
            <button key={s} onClick={() => setFilter(s)} className={`px-3 py-1.5 text-xs rounded-lg transition-colors font-medium ${filter === s ? 'bg-gray-900 text-white' : 'text-gray-500 hover:bg-gray-100'}`}>{s}</button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Name</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Email</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Phone</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Service</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Status</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Added</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">No leads found</td></tr>
            ) : filtered.map(lead => (
              <tr key={lead.id} onClick={() => openEdit(lead)} className="hover:bg-gray-50/50 cursor-pointer transition-colors">
                <td className="px-4 py-3 text-sm font-medium text-gray-900">{lead.name}</td>
                <td className="px-4 py-3 text-sm text-gray-500">{lead.email || '—'}</td>
                <td className="px-4 py-3 text-sm text-gray-500">{lead.phone || '—'}</td>
                <td className="px-4 py-3 text-sm text-gray-500">{lead.service_type || '—'}</td>
                <td className="px-4 py-3"><Badge status={lead.status} type="lead" /></td>
                <td className="px-4 py-3 text-xs text-gray-400">{new Date(lead.created_at).toLocaleDateString('nl-NL')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal isOpen={modal.open} onClose={closeModal} title={modal.lead ? 'Edit lead' : 'New lead'}>
        <form onSubmit={saveLead} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Name *</label>
            <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
              <input type="email" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Phone</label>
              <input type="tel" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Service type</label>
              <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.service_type} onChange={e => setForm(f => ({ ...f, service_type: e.target.value }))}>
                <option value="">Select…</option>
                {SERVICE_TYPES.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
              <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                {STATUSES.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Notes</label>
            <textarea rows={3} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400 resize-none" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
          </div>
          <div className="flex items-center justify-between pt-2">
            {modal.lead ? (
              <button type="button" onClick={deleteLead} className="text-xs text-red-500 hover:text-red-700 transition-colors">Delete lead</button>
            ) : <div />}
            <div className="flex gap-2">
              <button type="button" onClick={closeModal} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50">
                {saving ? 'Saving…' : modal.lead ? 'Save' : 'Create'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
