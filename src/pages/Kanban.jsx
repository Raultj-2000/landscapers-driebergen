import { useState, useEffect } from 'react'
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors, closestCenter } from '@dnd-kit/core'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { supabase } from '../lib/supabase'
import { getCache, setCache } from '../lib/cache'
import Modal from '../components/ui/Modal'
import { Plus, Calendar, X } from 'lucide-react'

const STAGES = ['Lead', 'Quoted', 'Scheduled', 'In Progress', 'Completed', 'Invoiced', 'Paid']
const JOB_TYPES = ['General Landscaping', 'Garden Design', 'Maintenance', 'Heavy Equipment']
const TEAM = ['Raul', 'Diede', 'Tom']

const STAGE_STYLES = {
  Lead: { dot: 'bg-violet-400', count: 'bg-violet-100 text-violet-700', hover: 'bg-violet-50 border-violet-300' },
  Quoted: { dot: 'bg-purple-400', count: 'bg-purple-100 text-purple-700', hover: 'bg-purple-50 border-purple-300' },
  Scheduled: { dot: 'bg-blue-400', count: 'bg-blue-100 text-blue-700', hover: 'bg-blue-50 border-blue-300' },
  'In Progress': { dot: 'bg-amber-400', count: 'bg-amber-100 text-amber-700', hover: 'bg-amber-50 border-amber-300' },
  Completed: { dot: 'bg-emerald-400', count: 'bg-emerald-100 text-emerald-700', hover: 'bg-emerald-50 border-emerald-300' },
  Invoiced: { dot: 'bg-cyan-400', count: 'bg-cyan-100 text-cyan-700', hover: 'bg-cyan-50 border-cyan-300' },
  Paid: { dot: 'bg-green-400', count: 'bg-green-100 text-green-700', hover: 'bg-green-50 border-green-300' },
}

const BLANK_FORM = { title: '', client_id: '', service_type: 'General Landscaping', stage: 'Lead', assigned_to: '', scheduled_date: '', description: '' }

function JobCard({ job }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: job.id })
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={`bg-white rounded-lg border border-gray-100 p-3 cursor-grab active:cursor-grabbing hover:border-gray-200 hover:shadow-sm transition-all select-none ${isDragging ? 'opacity-40 shadow-xl rotate-1' : ''}`}
    >
      <div className="text-sm font-medium text-gray-900 leading-tight mb-1">{job.title}</div>
      {job.clients?.name && <div className="text-xs text-gray-400 mb-2">{job.clients.name}</div>}
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">{job.service_type}</span>
        {job.assigned_to && (
          <div className="w-5 h-5 bg-violet-100 rounded-full flex items-center justify-center text-xs font-semibold text-violet-700">
            {job.assigned_to[0]}
          </div>
        )}
      </div>
      {job.scheduled_date && (
        <div className="mt-1.5 text-xs text-gray-400 flex items-center gap-1">
          <Calendar className="w-3 h-3" />
          {new Date(job.scheduled_date).toLocaleDateString('nl-NL')}
        </div>
      )}
    </div>
  )
}

function Column({ stage, jobs, onAdd }) {
  const { isOver, setNodeRef } = useDroppable({ id: stage })
  const s = STAGE_STYLES[stage]
  return (
    <div className="flex flex-col w-56 shrink-0">
      <div className="flex items-center gap-2 mb-2 px-1">
        <div className={`w-2 h-2 rounded-full ${s.dot}`} />
        <span className="text-xs font-semibold text-gray-700 truncate">{stage}</span>
        <span className={`ml-auto text-xs font-medium px-1.5 py-0.5 rounded-md ${s.count}`}>{jobs.length}</span>
      </div>
      <div
        ref={setNodeRef}
        className={`flex-1 min-h-48 rounded-xl p-2 space-y-2 border-2 transition-colors ${isOver ? `${s.hover} border-dashed` : 'border-transparent'}`}
      >
        {jobs.map(j => <JobCard key={j.id} job={j} />)}
        <button
          onClick={() => onAdd(stage)}
          className="w-full text-xs text-gray-400 hover:text-gray-600 py-2 rounded-lg hover:bg-white/80 transition-colors flex items-center justify-center gap-1"
        >
          <Plus className="w-3 h-3" /> Add
        </button>
      </div>
    </div>
  )
}

export default function Kanban() {
  const [jobs, setJobs] = useState(() => getCache('jobs') || [])
  const [clients, setClients] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [modal, setModal] = useState({ open: false, job: null, defaultStage: 'Lead' })
  const [form, setForm] = useState(BLANK_FORM)
  const [saving, setSaving] = useState(false)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  useEffect(() => {
    fetchJobs()
    supabase.from('clients').select('id, name').order('name').then(({ data }) => setClients(data || []))
  }, [])

  async function fetchJobs() {
    const { data } = await supabase.from('jobs').select('*, clients(name)').order('created_at')
    const rows = data || []
    setJobs(rows)
    setCache('jobs', rows)
  }

  function openAdd(stage) {
    setForm({ ...BLANK_FORM, stage })
    setModal({ open: true, job: null, defaultStage: stage })
  }

  function openEdit(job) {
    setForm({ title: job.title, client_id: job.client_id || '', service_type: job.service_type || 'General Landscaping', stage: job.stage, assigned_to: job.assigned_to || '', scheduled_date: job.scheduled_date || '', description: job.description || '' })
    setModal({ open: true, job, defaultStage: job.stage })
  }

  function closeModal() { setModal({ open: false, job: null, defaultStage: 'Lead' }) }

  async function saveJob(e) {
    e.preventDefault()
    setSaving(true)
    const payload = { ...form, client_id: form.client_id || null }
    if (modal.job) {
      await supabase.from('jobs').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', modal.job.id)
    } else {
      await supabase.from('jobs').insert(payload)
    }
    await fetchJobs()
    setSaving(false)
    closeModal()
  }

  async function deleteJob() {
    if (!modal.job) return
    await supabase.from('jobs').delete().eq('id', modal.job.id)
    await fetchJobs()
    closeModal()
  }

  async function handleDragEnd({ active, over }) {
    setActiveId(null)
    if (!over || active.id === over.id) return
    if (STAGES.includes(over.id)) {
      await supabase.from('jobs').update({ stage: over.id, updated_at: new Date().toISOString() }).eq('id', active.id)
      setJobs(prev => prev.map(j => j.id === active.id ? { ...j, stage: over.id } : j))
    }
  }

  const byStage = (stage) => jobs.filter(j => j.stage === stage)
  const activeJob = activeId ? jobs.find(j => j.id === activeId) : null

  return (
    <div className="flex flex-col h-full">
      <div className="px-8 py-5 border-b border-gray-100 bg-white shrink-0">
        <h1 className="text-lg font-semibold text-gray-900">Jobs</h1>
        <p className="text-sm text-gray-400 mt-0.5">Drag cards between stages to update status</p>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={({ active }) => setActiveId(active.id)} onDragEnd={handleDragEnd}>
        <div className="flex-1 overflow-x-auto">
          <div className="flex gap-3 p-6 min-w-max h-full items-start">
            {STAGES.map(stage => (
              <Column key={stage} stage={stage} jobs={byStage(stage)} onAdd={openAdd} />
            ))}
          </div>
        </div>

        <DragOverlay>
          {activeJob && (
            <div className="bg-white rounded-lg border border-gray-200 p-3 shadow-2xl w-56 rotate-2 opacity-95">
              <div className="text-sm font-medium text-gray-900">{activeJob.title}</div>
              <div className="text-xs text-gray-400 mt-1">{activeJob.clients?.name}</div>
            </div>
          )}
        </DragOverlay>
      </DndContext>

      <Modal isOpen={modal.open} onClose={closeModal} title={modal.job ? 'Edit job' : 'New job'}>
        <form onSubmit={saveJob} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Title *</label>
            <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Client</label>
              <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.client_id} onChange={e => setForm(f => ({ ...f, client_id: e.target.value }))}>
                <option value="">No client</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Service type</label>
              <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.service_type} onChange={e => setForm(f => ({ ...f, service_type: e.target.value }))}>
                {JOB_TYPES.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Stage</label>
              <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.stage} onChange={e => setForm(f => ({ ...f, stage: e.target.value }))}>
                {STAGES.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Assigned to</label>
              <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.assigned_to} onChange={e => setForm(f => ({ ...f, assigned_to: e.target.value }))}>
                <option value="">Unassigned</option>
                {TEAM.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Scheduled date</label>
            <input type="date" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" value={form.scheduled_date} onChange={e => setForm(f => ({ ...f, scheduled_date: e.target.value }))} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Notes</label>
            <textarea rows={3} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400 resize-none" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          </div>
          <div className="flex items-center justify-between pt-2">
            {modal.job ? (
              <button type="button" onClick={deleteJob} className="text-xs text-red-500 hover:text-red-700 transition-colors">Delete job</button>
            ) : <div />}
            <div className="flex gap-2">
              <button type="button" onClick={closeModal} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50">
                {saving ? 'Saving…' : modal.job ? 'Save' : 'Create'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
