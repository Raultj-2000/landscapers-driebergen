import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { getCache, setCache } from '../lib/cache'
import Modal from '../components/ui/Modal'
import { Plus, Search, Mail, Phone, MapPin } from 'lucide-react'

const BLANK = { name: '', email: '', phone: '', address: '', notes: '' }

export default function Clients() {
  const [clients, setClients] = useState(() => getCache('clients') || [])
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState({ open: false, client: null })
  const [form, setForm] = useState(BLANK)
  const [saving, setSaving] = useState(false)

  useEffect(() => { fetchClients() }, [])

  async function fetchClients() {
    const { data } = await supabase.from('clients').select('*').order('name')
    const rows = data || []
    setClients(rows)
    setCache('clients', rows)
  }

  function openAdd() { setForm(BLANK); setModal({ open: true, client: null }) }
  function openEdit(client) {
    setForm({ name: client.name, email: client.email || '', phone: client.phone || '', address: client.address || '', notes: client.notes || '' })
    setModal({ open: true, client })
  }
  function closeModal() { setModal({ open: false, client: null }) }

  async function saveClient(e) {
    e.preventDefault()
    setSaving(true)
    if (modal.client) {
      await supabase.from('clients').update({ ...form, updated_at: new Date().toISOString() }).eq('id', modal.client.id)
    } else {
      await supabase.from('clients').insert(form)
    }
    await fetchClients()
    setSaving(false)
    closeModal()
  }

  async function deleteClient() {
    if (!modal.client) return
    await supabase.from('clients').delete().eq('id', modal.client.id)
    await fetchClients()
    closeModal()
  }

  const filtered = clients.filter(c =>
    !search || c.name.toLowerCase().includes(search.toLowerCase()) || c.email?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Clients</h1>
          <p className="text-sm text-gray-400 mt-0.5">{clients.length} total</p>
        </div>
        <button onClick={openAdd} className="flex items-center gap-1.5 px-3 py-2 bg-gray-900 text-white text-sm rounded-lg hover:bg-gray-800 transition-colors">
          <Plus className="w-4 h-4" /> New client
        </button>
      </div>

      <div className="flex items-center gap-3 mb-5">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <input
            className="pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400 w-56"
            placeholder="Search clients…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.length === 0 ? (
          <div className="col-span-3 py-16 text-center text-sm text-gray-400">No clients yet</div>
        ) : filtered.map(client => (
          <div
            key={client.id}
            onClick={() => openEdit(client)}
            className="bg-white rounded-xl border border-gray-100 p-5 cursor-pointer hover:border-gray-200 hover:shadow-sm transition-all"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 bg-emerald-50 rounded-full flex items-center justify-center text-sm font-semibold text-emerald-600">
                {client.name[0].toUpperCase()}
              </div>
              <div className="font-medium text-gray-900 text-sm">{client.name}</div>
            </div>
            {client.email && (
              <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
                <Mail className="w-3 h-3 shrink-0" />
                <span className="truncate">{client.email}</span>
              </div>
            )}
            {client.phone && (
              <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
                <Phone className="w-3 h-3 shrink-0" />
                {client.phone}
              </div>
            )}
            {client.address && (
              <div className="flex items-center gap-1.5 text-xs text-gray-400">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">{client.address}</span>
              </div>
            )}
          </div>
        ))}
      </div>

      <Modal isOpen={modal.open} onClose={closeModal} title={modal.client ? 'Edit client' : 'New client'}>
        <form onSubmit={saveClient} className="p-6 space-y-4">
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
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Address</label>
            <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Notes</label>
            <textarea rows={3} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400 resize-none" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
          </div>
          <div className="flex items-center justify-between pt-2">
            {modal.client ? (
              <button type="button" onClick={deleteClient} className="text-xs text-red-500 hover:text-red-700 transition-colors">Delete client</button>
            ) : <div />}
            <div className="flex gap-2">
              <button type="button" onClick={closeModal} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50">
                {saving ? 'Saving…' : modal.client ? 'Save' : 'Create'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
