const JOB_COLORS = {
  Lead: 'bg-violet-50 text-violet-700 border-violet-200',
  Quoted: 'bg-purple-50 text-purple-700 border-purple-200',
  Scheduled: 'bg-blue-50 text-blue-700 border-blue-200',
  'In Progress': 'bg-amber-50 text-amber-700 border-amber-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Invoiced: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  Paid: 'bg-green-50 text-green-700 border-green-200',
}

const INVOICE_COLORS = {
  Draft: 'bg-gray-50 text-gray-600 border-gray-200',
  Sent: 'bg-blue-50 text-blue-700 border-blue-200',
  Paid: 'bg-green-50 text-green-700 border-green-200',
  Overdue: 'bg-red-50 text-red-700 border-red-200',
}

const LEAD_COLORS = {
  New: 'bg-violet-50 text-violet-700 border-violet-200',
  Contacted: 'bg-blue-50 text-blue-700 border-blue-200',
  Qualified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Lost: 'bg-red-50 text-red-700 border-red-200',
}

export default function Badge({ status, type = 'job' }) {
  const map = type === 'invoice' ? INVOICE_COLORS : type === 'lead' ? LEAD_COLORS : JOB_COLORS
  const cls = map[status] || 'bg-gray-50 text-gray-600 border-gray-200'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${cls}`}>
      {status}
    </span>
  )
}
