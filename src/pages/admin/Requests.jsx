import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiFetch } from '../../lib/api.js'
import { Badge, Toolbar, rowProps, useToast } from '../../components/admin/ui.jsx'
import AdminLayout from '../../components/admin/AdminLayout.jsx'

const STATUSES = [
  'Open',
  'Volunteer Requested',
  'Assigned',
  'In Progress',
  'Awaiting Review',
  'Completed',
  'Cancelled'
]

async function loadAllTasks() {
  const firstPage = await apiFetch('/admin/tasks?page=1&limit=100')
  const tasks = Array.isArray(firstPage.tasks) ? firstPage.tasks : []
  const pages = Number(firstPage.pages) || 1

  for (let page = 2; page <= pages; page += 1) {
    const result = await apiFetch(`/admin/tasks?page=${page}&limit=100`)
    if (Array.isArray(result.tasks)) tasks.push(...result.tasks)
  }

  return tasks
}

function formatDate(value) {
  if (!value) return 'Not scheduled'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Not scheduled'
    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function shortId(id) {
  return id ? `#${String(id).slice(-6).toUpperCase()}` : '—'
}

function taskType(task) {
  return task.category?.name || 'Other'
}

function volunteerName(task) {
  return task.assignedVolunteer?.fullName || task.requestedVolunteer?.fullName || ''
}

export default function Requests() {
  const [items, setItems] = useState([])
  const [params] = useSearchParams()
  const [q, setQ] = useState(params.get('search') || '')
  const [status, setStatus] = useState('All')
  const [type, setType] = useState('All')
  const [selId, setSelId] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [saving, setSaving] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [toast, say] = useToast()

  useEffect(() => setQ(params.get('search') || ''), [params])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')

    loadAllTasks()
      .then((tasks) => {
        if (!cancelled) {
          setItems(tasks)
          setSelId((current) => current || tasks[0]?._id || '')
        }
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error.message || 'Could not load requests.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [refreshKey])

  const types = useMemo(
    () => [...new Set(items.map(taskType))].sort((a, b) => a.localeCompare(b)),
    [items]
  )

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return items.filter((task) => {
      const matchesStatus = status === 'All' || task.status === status
      const matchesType = type === 'All' || taskType(task) === type
      const searchable = [
        task._id,
        task.description,
        task.generalArea,
        task.category?.name,
        task.senior?.fullName,
        task.creator?.fullName,
        task.requestedVolunteer?.fullName,
        task.assignedVolunteer?.fullName
      ].filter(Boolean).join(' ').toLowerCase()
      return matchesStatus && matchesType && (!term || searchable.includes(term))
    })
  }, [items, q, status, type])

  const sel = rows.find((task) => task._id === selId) || rows[0] || null

  async function cancelSelectedTask() {
    if (!sel || ['Completed', 'Cancelled'].includes(sel.status)) return
    if (!window.confirm(`Cancel request ${shortId(sel._id)}?`)) return

    setSaving(true)
    setActionError('')
    try {
      await apiFetch(`/admin/tasks/${sel._id}/cancel`, { method: 'PATCH' })
      say('Request cancelled.')
      setRefreshKey((value) => value + 1)
    } catch (error) {
      setActionError(error.message || 'Could not cancel this request.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminLayout>
      <main className="ad-content">
        <div className="sn-page">
          <h1>Requests Management</h1>
          <Toolbar
            search={q}
            onSearch={setQ}
            placeholder="Search request ID, task, senior, or volunteer"
            filters={[
              { label: 'Status', value: status, onChange: setStatus, options: STATUSES },
              { label: 'Task type', value: type, onChange: setType, options: types }
            ]}
          />

          {loadError && <p role="alert">{loadError}</p>}
          {actionError && <p role="alert">{actionError}</p>}

          <div className="sn-card sn-tablewrap">
            <table className="sn-table">
              <thead>
                <tr><th>Request ID</th><th>Task type</th><th>Requested by</th><th>Volunteer</th><th>Date</th><th>Status</th></tr>
              </thead>
              <tbody>
                {rows.map((task) => (
                  <tr key={task._id} {...rowProps(task._id === sel?._id, () => setSelId(task._id))}>
                    <td>{shortId(task._id)}</td>
                    <td>{taskType(task)}</td>
                    <td>{task.senior?.fullName || task.creator?.fullName || 'Unknown'}</td>
                    <td>{volunteerName(task) || 'Unassigned'}</td>
                    <td>{formatDate(task.startTime)}</td>
                    <td><Badge>{task.status || 'Open'}</Badge></td>
                  </tr>
                ))}
                {!loading && !rows.length && <tr><td className="sn-empty" colSpan={6}>No requests match the selected search or filters.</td></tr>}
                {loading && <tr><td className="sn-empty" colSpan={6}>Loading requests from the database…</td></tr>}
              </tbody>
            </table>
            <p className="sn-muted">Showing {rows.length} of {items.length} database requests</p>
          </div>

          {sel && (
            <section className="sn-card">
              <h3>Request details: {shortId(sel._id)} <Badge>{sel.status}</Badge></h3>
              <dl className="sn-dl">
                <div><dt>Senior</dt><dd>{sel.senior?.fullName || 'Unknown'}</dd></div>
                <div><dt>General area</dt><dd>{sel.generalArea || 'Not provided'}</dd></div>
                {sel.location && <div><dt>Address</dt><dd>{sel.location}</dd></div>}
                <div><dt>Task / Scheduled time</dt><dd>{taskType(sel)}<br />{formatDate(sel.startTime)}{sel.startTime ? `, ${new Date(sel.startTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : ''}</dd></div>
                <div><dt>Volunteer</dt><dd>{volunteerName(sel) || 'Unassigned'}</dd></div>
                <div><dt>Details</dt><dd>{sel.description || 'No additional details.'}</dd></div>
              </dl>
              <div className="sn-actions">
                <button className="sn-btn ghost danger" disabled={saving || ['Completed', 'Cancelled'].includes(sel.status)} onClick={cancelSelectedTask}>
                  {saving ? 'Saving…' : 'Cancel Request'}
                </button>
              </div>
              {['Completed', 'Cancelled'].includes(sel.status) && <p className="sn-muted">Completed and cancelled requests cannot be changed.</p>}
            </section>
          )}
          {!loading && !loadError && !items.length && <p className="sn-muted">No requests have been created in the database yet.</p>}
          {toast}
        </div>
      </main>
    </AdminLayout>
  )
}
