import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { getCache, setCache } from '../lib/cache'
import { TrendingUp, CheckCircle2, Clock, Briefcase } from 'lucide-react'
import Badge from '../components/ui/Badge'

const fmt = (n) => new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)

function StatCard({ icon: Icon, label, value, sub, color }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-6">
      <div className={`w-9 h-9 ${color} rounded-lg flex items-center justify-center mb-4`}>
        <Icon className="w-4 h-4 text-white" />
      </div>
      <div className="text-2xl font-semibold text-gray-900 mb-0.5">{value}</div>
      <div className="text-sm text-gray-500">{label}</div>
      {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
    </div>
  )
}

export default function Dashboard() {
  const cached = getCache('dashboard')
  const [stats, setStats] = useState(cached?.stats || { revenue: 0, completed: 0, pendingCount: 0, pendingAmount: 0, activeJobs: 0 })
  const [recentJobs, setRecentJobs] = useState(cached?.recentJobs || [])
  const [loading, setLoading] = useState(!cached)

  useEffect(() => { fetchStats() }, [])

  async function fetchStats() {
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()

    // 2 queries instead of 5 — filter in JS
    const [{ data: invoices }, { data: jobs }] = await Promise.all([
      supabase.from('invoices').select('id, total, status, updated_at'),
      supabase.from('jobs').select('id, title, stage, service_type, updated_at, clients(name)').order('created_at', { ascending: false }),
    ])

    const inv = invoices || []
    const jbs = jobs || []

    const pending = inv.filter(i => ['Sent', 'Overdue'].includes(i.status))

    const nextStats = {
      revenue: inv.filter(i => i.status === 'Paid' && i.updated_at >= startOfMonth).reduce((s, i) => s + Number(i.total || 0), 0),
      completed: jbs.filter(j => j.stage === 'Completed' && j.updated_at >= startOfMonth).length,
      pendingCount: pending.length,
      pendingAmount: pending.reduce((s, i) => s + Number(i.total || 0), 0),
      activeJobs: jbs.filter(j => ['Scheduled', 'In Progress'].includes(j.stage)).length,
    }
    const nextJobs = jbs.slice(0, 6)
    setStats(nextStats)
    setRecentJobs(nextJobs)
    setCache('dashboard', { stats: nextStats, recentJobs: nextJobs })
    setLoading(false)
  }

  if (loading) {
    return (
      <div className="p-8">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-gray-100 rounded w-32" />
          <div className="grid grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <div key={i} className="h-32 bg-gray-100 rounded-xl" />)}
          </div>
        </div>
      </div>
    )
  }

  const month = new Date().toLocaleString('en-NL', { month: 'long', year: 'numeric' })

  return (
    <div className="p-8 max-w-5xl">
      <div className="mb-8">
        <h1 className="text-lg font-semibold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-400 mt-0.5">{month}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard icon={TrendingUp} label="Revenue this month" value={`€${fmt(stats.revenue)}`} sub="From paid invoices" color="bg-emerald-500" />
        <StatCard icon={CheckCircle2} label="Jobs completed" value={stats.completed} sub="This month" color="bg-blue-500" />
        <StatCard icon={Clock} label="Pending invoices" value={stats.pendingCount} sub={`€${fmt(stats.pendingAmount)} outstanding`} color="bg-amber-500" />
        <StatCard icon={Briefcase} label="Active jobs" value={stats.activeJobs} sub="Scheduled + In Progress" color="bg-violet-500" />
      </div>

      <div className="bg-white rounded-xl border border-gray-100">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-900">Recent jobs</h2>
        </div>
        {recentJobs.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-gray-400">No jobs yet — add one from the Jobs board</div>
        ) : (
          <div className="divide-y divide-gray-50">
            {recentJobs.map(job => (
              <div key={job.id} className="px-6 py-3 flex items-center justify-between hover:bg-gray-50/50 transition-colors">
                <div>
                  <div className="text-sm font-medium text-gray-900">{job.title}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{job.clients?.name || 'No client'} · {job.service_type}</div>
                </div>
                <Badge status={job.stage} type="job" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
