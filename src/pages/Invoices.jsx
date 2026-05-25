import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import Modal from '../components/ui/Modal'
import Badge from '../components/ui/Badge'
import { Plus, Download, Trash2, Search } from 'lucide-react'
import { getCache, setCache } from '../lib/cache'

const STATUSES = ['Draft', 'Sent', 'Paid', 'Overdue']
const RATES = { 'General Landscaping': 50, 'Garden Design': 75, 'Maintenance': 40, 'Heavy Equipment': 100 }
const BLANK_ITEM = { description: '', item_type: 'labor', quantity: 1, unit_price: 0, total: 0 }
const fmt = (n) => new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 2 }).format(Number(n) || 0)

function newInvoiceNumber(count) {
  const d = new Date()
  return `INV-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}-${String(count + 1).padStart(3, '0')}`
}

function calcItem(item) {
  return { ...item, total: Number(item.quantity) * Number(item.unit_price) }
}

async function generatePDF(invoice, client, items) {
  const { default: jsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')

  const doc = new jsPDF()
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text('Landscapers Driebergen', 20, 25)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(100)
  doc.text('Driebergen, Nederland', 20, 32)
  doc.setTextColor(0)
  doc.setFontSize(22)
  doc.setFont('helvetica', 'bold')
  doc.text('FACTUUR', 150, 25, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(invoice.invoice_number, 150, 32, { align: 'right' })
  doc.line(20, 38, 190, 38)

  doc.setFontSize(9)
  doc.setTextColor(100)
  doc.text('Aan:', 20, 48)
  doc.setTextColor(0)
  doc.setFont('helvetica', 'bold')
  doc.text(client?.name || 'Onbekend', 20, 55)
  doc.setFont('helvetica', 'normal')
  if (client?.email) doc.text(client.email, 20, 61)
  if (client?.phone) doc.text(client.phone, 20, 67)
  if (client?.address) doc.text(client.address, 20, 73)

  doc.setTextColor(100)
  doc.text('Factuurdatum:', 130, 48)
  doc.text('Vervaldatum:', 130, 55)
  doc.text('Status:', 130, 62)
  doc.setTextColor(0)
  doc.text(invoice.issue_date ? new Date(invoice.issue_date).toLocaleDateString('nl-NL') : '—', 170, 48)
  doc.text(invoice.due_date ? new Date(invoice.due_date).toLocaleDateString('nl-NL') : '—', 170, 55)
  doc.text(invoice.status, 170, 62)

  autoTable(doc, {
    startY: 82,
    head: [['Omschrijving', 'Type', 'Aantal', 'Stukprijs', 'Totaal']],
    body: items.map(it => [
      it.description,
      it.item_type === 'labor' ? 'Arbeid' : it.item_type === 'materials' ? 'Materialen' : 'Materieel',
      it.item_type === 'labor' ? `${it.quantity}u` : it.quantity,
      `€ ${fmt(it.unit_price)}`,
      `€ ${fmt(it.total)}`,
    ]),
    headStyles: { fillColor: [15, 23, 42], fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 2: { halign: 'center' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    margin: { left: 20, right: 20 },
  })

  const finalY = doc.lastAutoTable.finalY + 8
  const subtotal = items.reduce((s, i) => s + Number(i.total), 0)
  const tax = subtotal * 0.21
  const total = subtotal + tax

  doc.setFontSize(9)
  doc.text('Subtotaal:', 140, finalY)
  doc.text(`€ ${fmt(subtotal)}`, 190, finalY, { align: 'right' })
  doc.text('BTW (21%):', 140, finalY + 7)
  doc.text(`€ ${fmt(tax)}`, 190, finalY + 7, { align: 'right' })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('Totaal:', 140, finalY + 16)
  doc.text(`€ ${fmt(total)}`, 190, finalY + 16, { align: 'right' })

  if (invoice.notes) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(100)
    doc.text('Opmerkingen:', 20, finalY + 30)
    doc.setTextColor(0)
    doc.text(invoice.notes, 20, finalY + 37)
  }

  doc.save(`${invoice.invoice_number}.pdf`)
}

export default function Invoices() {
  const [invoices, setInvoices] = useState(() => getCache('invoices') || [])
  const [clients, setClients] = useState([])
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState({ open: false, invoice: null })
  const [form, setForm] = useState({ client_id: '', invoice_number: '', status: 'Draft', issue_date: new Date().toISOString().slice(0, 10), due_date: '', notes: '' })
  const [items, setItems] = useState([{ ...BLANK_ITEM }])
  const [saving, setSaving] = useState(false)
  const [invoiceClients, setInvoiceClients] = useState({})

  useEffect(() => {
    fetchInvoices()
    supabase.from('clients').select('id, name, email, phone, address').order('name').then(({ data }) => {
      setClients(data || [])
      const map = {}
      data?.forEach(c => { map[c.id] = c })
      setInvoiceClients(map)
    })
  }, [])

  async function fetchInvoices() {
    const { data } = await supabase.from('invoices').select('*, clients(name)').order('created_at', { ascending: false })
    const rows = data || []
    setInvoices(rows)
    setCache('invoices', rows)
  }

  async function openAdd() {
    const { count } = await supabase.from('invoices').select('*', { count: 'exact', head: true })
    const num = newInvoiceNumber(count || 0)
    setForm({ client_id: '', invoice_number: num, status: 'Draft', issue_date: new Date().toISOString().slice(0, 10), due_date: '', notes: '' })
    setItems([{ ...BLANK_ITEM }])
    setModal({ open: true, invoice: null })
  }

  async function openEdit(inv) {
    const { data: invItems } = await supabase.from('invoice_items').select('*').eq('invoice_id', inv.id).order('created_at')
    setForm({ client_id: inv.client_id || '', invoice_number: inv.invoice_number, status: inv.status, issue_date: inv.issue_date || '', due_date: inv.due_date || '', notes: inv.notes || '' })
    setItems(invItems?.length ? invItems : [{ ...BLANK_ITEM }])
    setModal({ open: true, invoice: inv })
  }

  function closeModal() { setModal({ open: false, invoice: null }) }

  function updateItem(idx, field, val) {
    setItems(prev => {
      const next = [...prev]
      next[idx] = calcItem({ ...next[idx], [field]: val })
      return next
    })
  }

  function addItem() { setItems(prev => [...prev, { ...BLANK_ITEM }]) }
  function removeItem(idx) { setItems(prev => prev.filter((_, i) => i !== idx)) }

  const subtotal = items.reduce((s, i) => s + Number(i.total || 0), 0)
  const tax = subtotal * 0.21
  const total = subtotal + tax

  async function saveInvoice(e) {
    e.preventDefault()
    setSaving(true)

    // Empty strings break DATE columns in Postgres — must be null
    const invoiceData = {
      ...form,
      client_id: form.client_id || null,
      issue_date: form.issue_date || null,
      due_date: form.due_date || null,
      subtotal,
      tax_rate: 21,
      tax_amount: tax,
      total,
      updated_at: new Date().toISOString(),
    }

    let invoiceId = modal.invoice?.id

    if (modal.invoice) {
      const { error } = await supabase.from('invoices').update(invoiceData).eq('id', invoiceId)
      if (error) { alert(`Save failed: ${error.message}`); setSaving(false); return }
      await supabase.from('invoice_items').delete().eq('invoice_id', invoiceId)
    } else {
      const { data, error } = await supabase.from('invoices').insert(invoiceData).select('id').single()
      if (error) { alert(`Save failed: ${error.message}`); setSaving(false); return }
      invoiceId = data?.id
    }

    // Only send columns the table expects — strip any stale DB fields from edit mode
    if (invoiceId && items.length) {
      const cleanItems = items.map(it => ({
        invoice_id: invoiceId,
        description: it.description,
        item_type: it.item_type,
        quantity: Number(it.quantity),
        unit_price: Number(it.unit_price),
        total: Number(it.total),
      }))
      await supabase.from('invoice_items').insert(cleanItems)
    }

    await fetchInvoices()
    setSaving(false)
    closeModal()
  }

  async function deleteInvoice() {
    if (!modal.invoice) return
    await supabase.from('invoice_items').delete().eq('invoice_id', modal.invoice.id)
    await supabase.from('invoices').delete().eq('id', modal.invoice.id)
    await fetchInvoices()
    closeModal()
  }

  async function downloadPDF(inv, e) {
    e.stopPropagation()
    const { data: invItems } = await supabase.from('invoice_items').select('*').eq('invoice_id', inv.id)
    generatePDF(inv, invoiceClients[inv.client_id], invItems || [])
  }

  const filtered = invoices.filter(inv => {
    const matchStatus = filter === 'All' || inv.status === filter
    const matchSearch = !search || inv.invoice_number.toLowerCase().includes(search.toLowerCase()) || inv.clients?.name?.toLowerCase().includes(search.toLowerCase())
    return matchStatus && matchSearch
  })

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Invoices</h1>
          <p className="text-sm text-gray-400 mt-0.5">{invoices.length} total</p>
        </div>
        <button onClick={openAdd} className="flex items-center gap-1.5 px-3 py-2 bg-gray-900 text-white text-sm rounded-lg hover:bg-gray-800 transition-colors">
          <Plus className="w-4 h-4" /> New invoice
        </button>
      </div>

      <div className="flex items-center gap-3 mb-5">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <input className="pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400 w-56" placeholder="Search invoices…" value={search} onChange={e => setSearch(e.target.value)} />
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
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Invoice</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Client</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Status</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Issue date</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">Due date</th>
              <th className="text-right px-4 py-3 text-xs font-medium text-gray-500">Total</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-gray-400">No invoices found</td></tr>
            ) : filtered.map(inv => (
              <tr key={inv.id} onClick={() => openEdit(inv)} className="hover:bg-gray-50/50 cursor-pointer transition-colors">
                <td className="px-4 py-3 text-sm font-medium text-gray-900">{inv.invoice_number}</td>
                <td className="px-4 py-3 text-sm text-gray-500">{inv.clients?.name || '—'}</td>
                <td className="px-4 py-3"><Badge status={inv.status} type="invoice" /></td>
                <td className="px-4 py-3 text-xs text-gray-400">{inv.issue_date ? new Date(inv.issue_date).toLocaleDateString('nl-NL') : '—'}</td>
                <td className="px-4 py-3 text-xs text-gray-400">{inv.due_date ? new Date(inv.due_date).toLocaleDateString('nl-NL') : '—'}</td>
                <td className="px-4 py-3 text-sm font-medium text-gray-900 text-right">€ {fmt(inv.total)}</td>
                <td className="px-4 py-3 text-right">
                  <button onClick={(e) => downloadPDF(inv, e)} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition-colors" title="Download PDF">
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal isOpen={modal.open} onClose={closeModal} title={modal.invoice ? `Edit ${modal.invoice.invoice_number}` : 'New invoice'} size="xl">
        <form onSubmit={saveInvoice} className="p-6 space-y-5">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Invoice number</label>
              <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.invoice_number} onChange={e => setForm(f => ({ ...f, invoice_number: e.target.value }))} required />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Client</label>
              <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.client_id} onChange={e => setForm(f => ({ ...f, client_id: e.target.value }))}>
                <option value="">No client</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
              <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                {STATUSES.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Issue date</label>
              <input type="date" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.issue_date} onChange={e => setForm(f => ({ ...f, issue_date: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Due date</label>
              <input type="date" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-gray-700">Line items</label>
              <button type="button" onClick={addItem} className="text-xs text-emerald-600 hover:text-emerald-700 font-medium flex items-center gap-1">
                <Plus className="w-3 h-3" /> Add item
              </button>
            </div>
            <div className="rounded-lg border border-gray-100 overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500">Description</th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500">Type</th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500">Qty / Hours</th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500">Unit price (€)</th>
                    <th className="text-right px-3 py-2 text-xs font-medium text-gray-500">Total</th>
                    <th className="px-2 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="px-2 py-1.5">
                        <input className="w-full border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:border-emerald-400" placeholder="Description" value={item.description} onChange={e => updateItem(idx, 'description', e.target.value)} />
                      </td>
                      <td className="px-2 py-1.5">
                        <select className="border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:border-emerald-400" value={item.item_type} onChange={e => {
                          const type = e.target.value
                          const rate = type === 'labor' ? (RATES[Object.keys(RATES)[0]] || 50) : item.unit_price
                          updateItem(idx, 'item_type', type)
                          setTimeout(() => updateItem(idx, 'unit_price', type === 'labor' ? rate : item.unit_price), 0)
                        }}>
                          <option value="labor">Labor</option>
                          <option value="materials">Materials</option>
                          <option value="equipment">Equipment</option>
                        </select>
                      </td>
                      <td className="px-2 py-1.5">
                        <input type="number" min="0" step="0.5" className="w-20 border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:border-emerald-400" value={item.quantity} onChange={e => updateItem(idx, 'quantity', e.target.value)} />
                      </td>
                      <td className="px-2 py-1.5">
                        <input type="number" min="0" step="0.01" className="w-24 border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:border-emerald-400" value={item.unit_price} onChange={e => updateItem(idx, 'unit_price', e.target.value)} />
                      </td>
                      <td className="px-3 py-1.5 text-sm text-right text-gray-900 font-medium">€ {fmt(item.total)}</td>
                      <td className="px-2 py-1.5">
                        {items.length > 1 && (
                          <button type="button" onClick={() => removeItem(idx)} className="text-gray-300 hover:text-red-400 transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex justify-end">
              <div className="text-sm space-y-1 min-w-48">
                <div className="flex justify-between text-gray-500">
                  <span>Subtotal</span><span>€ {fmt(subtotal)}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>BTW (21%)</span><span>€ {fmt(tax)}</span>
                </div>
                <div className="flex justify-between font-semibold text-gray-900 pt-1 border-t border-gray-100">
                  <span>Total</span><span>€ {fmt(total)}</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Notes</label>
            <textarea rows={2} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400 resize-none" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
          </div>

          <div className="flex items-center justify-between pt-2">
            {modal.invoice ? (
              <button type="button" onClick={deleteInvoice} className="text-xs text-red-500 hover:text-red-700 transition-colors">Delete invoice</button>
            ) : <div />}
            <div className="flex gap-2">
              <button type="button" onClick={closeModal} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50">
                {saving ? 'Saving…' : modal.invoice ? 'Save' : 'Create'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
