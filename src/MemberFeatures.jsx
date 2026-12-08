import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import './MemberFeatures.css'
import { apiFetch, clearSession } from './lib/api.js'


const initialSeniorProfile = { fullName: 'Margaret Morgan', phone: '(555) 010-2042', email: 'margaret@example.com', emergencyContact: 'Alex Morgan · (555) 010-2020' }
const initialCaregiverProfile = { fullName: 'Alex Morgan', phone: '(555) 010-2020', email: 'alex@example.com', emergencyContact: 'Margaret Morgan · (555) 010-2042' }
const initialSettingsPreferences = { taskUpdates: true, wellnessAlerts: true, messages: true, highContrast: false, largerText: true, audioAlerts: false, days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], from: '09:00', to: '17:00' }

function readStore(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}

function makeNotification(text) {
  return { id: `n-${Date.now()}`, text, time: 'Just now' }
}

function useStoredState(key, fallback) {
  const [value, setValue] = useState(() => readStore(key, fallback))
  useEffect(() => { localStorage.setItem(key, JSON.stringify(value)) }, [key, value])
  return [value, setValue]
}

function useServerProfile() {
  const [profile, setProfile] = useState({ fullName: '', phone: '', email: '', emergencyContact: '' })
  useEffect(() => {
    let cancelled = false
    apiFetch('/users/me')
      .then(({ user }) => {
        if (cancelled) return
        setProfile({
          fullName: user.fullName || '',
          phone: user.phone || '',
          email: user.email || '',
          emergencyContact: user.emergencyContact || '',
        })
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])
  return [profile, setProfile]
}

function RequestForm({ initial, onSave, onClose, linkedSeniors = [] }) {
  const [categories, setCategories] = useState([])
  const [error, setError] = useState('')
  const [form, setForm] = useState(() => ({
    title: initial?.title || '',
    category: initial?.categoryId || initial?.category || '',
    date: initial?.date || '',
    time: initial?.time || '',
    endTime: initial?.endTime || '',
    generalArea: initial?.generalArea || '',
    location: initial?.location || '',
    details: initial?.details || '',
    recurrence: initial?.recurrence || 'none',
    seniorId: initial?.seniorId || linkedSeniors[0]?._id || ''
  }))

  useEffect(() => {
    let cancelled = false

    apiFetch('/services')
      .then((result) => {
        if (cancelled) return

        const availableCategories = Array.isArray(result) ? result : []
        setCategories(availableCategories)

        setForm((current) => {
          const match = availableCategories.find(
            (category) =>
              category._id === current.category ||
              category.name === current.category
          )

          return {
            ...current,
            category:
              match?._id || current.category || availableCategories[0]?._id || ''
          }
        })
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const update = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  const submit = (event) => {
    event.preventDefault()
    setError('')
    onSave(form)
  }

  return (
    <div
      className="sn-overlay"
      role="presentation"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose()
      }
    >
      <section
        className="sn-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-title"
      >
        <button className="sn-close" onClick={onClose} aria-label="Close">
          ×
        </button>

        <p className="sn-eyebrow">ASSISTANCE REQUEST</p>
        <h2 id="request-title">
          {initial ? 'Edit your request' : 'What can we help with?'}
        </h2>
        <p className="sn-muted">Tell us a little about the help you need.</p>

        <form className="sn-form" onSubmit={submit}>
          <label>
            Request title
            <input
              name="title"
              value={form.title}
              onChange={update}
              placeholder="e.g. Pick up a prescription"
              required
              maxLength="70"
            />
          </label>

          {linkedSeniors.length > 1 && (
            <label>
              For senior
              <select name="seniorId" value={form.seniorId} onChange={update} required>
                {linkedSeniors.map((senior) => (
                  <option key={senior._id} value={senior._id}>{senior.fullName}</option>
                ))}
              </select>
            </label>
          )}

          <label>
            Type of help
            <select
              name="category"
              value={form.category}
              onChange={update}
              required
            >
              <option value="">Select a category</option>
              {categories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            General area
            <input
              name="generalArea"
              value={form.generalArea}
              onChange={update}
              placeholder="Neighborhood or area"
              required
              maxLength="120"
            />
          </label>

          <label>
            Private task address
            <input
              name="location"
              value={form.location}
              onChange={update}
              placeholder="Full address"
              required
              maxLength="250"
            />
          </label>

          <div className="sn-form-row">
            <label>
              Date
              <input
                type="date"
                name="date"
                value={form.date}
                min={new Date().toISOString().slice(0, 10)}
                onChange={update}
                required
              />
            </label>

            <label>
              Start time
              <input
                type="time"
                name="time"
                value={form.time}
                onChange={update}
                required
              />
            </label>

            <label>
              End time
              <input
                type="time"
                name="endTime"
                value={form.endTime}
                onChange={update}
                required
              />
            </label>
          </div>

          <label>
            Recurrence
            <select
              name="recurrence"
              value={form.recurrence}
              onChange={update}
            >
              <option value="none">One time</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </label>

          <label>
            Details
            <textarea
              name="details"
              value={form.details}
              onChange={update}
              placeholder="Add any details the volunteer should know"
              rows="3"
              maxLength="300"
            />
          </label>

          {error && <p role="alert">{error}</p>}

          <div className="sn-modal-actions">
            <button
              type="button"
              className="sn-button sn-button-light"
              onClick={onClose}
            >
              Cancel
            </button>
            <button className="sn-button sn-button-primary">
              {initial ? 'Save changes' : 'Send request'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function taskToRequest(task) {
  const start = new Date(task.startTime)
  const end = new Date(task.endTime)
  const [title, ...detailParts] = (task.description || '').split('\n\n')
  const category = task.category
  const pad = (value) => String(value).padStart(2, '0')
  const dateText = (value) => {
    const adjusted = new Date(value.getTime() - value.getTimezoneOffset() * 60000)
    return adjusted.toISOString().slice(0, 10)
  }
  const labels = {
    Open: 'Waiting for volunteer',
    'Volunteer Requested': 'Volunteer request pending',
    Assigned: 'Volunteer assigned',
    'In Progress': 'In progress',
    'Awaiting Review': 'Awaiting review',
    Completed: 'Completed',
    Cancelled: 'Cancelled'
  }
  return {
    id: task._id,
    title: title || 'Help request',
    details: detailParts.join('\n\n'),
    category: category?.name || 'Other',
    categoryId: category?._id || category || '',
    seniorId: task.senior?._id || task.senior || '',
    date: Number.isNaN(start.getTime()) ? '' : dateText(start),
    time: Number.isNaN(start.getTime()) ? '' : `${pad(start.getHours())}:${pad(start.getMinutes())}`,
    endTime: Number.isNaN(end.getTime()) ? '' : `${pad(end.getHours())}:${pad(end.getMinutes())}`,
    generalArea: task.generalArea || '',
    location: task.location || '',
    recurrence: task.recurrence || 'none',
    status: labels[task.status] || task.status || 'Open',
    serverStatus: task.status,
    volunteer: task.assignedVolunteer?.fullName || task.requestedVolunteer?.fullName || '',
    requestedVolunteerName: task.requestedVolunteer?.fullName || ''
  }
}

function taskPayloadFromForm(form, seniorId) {
  const startTime = new Date(`${form.date}T${form.time}`)
  const endTime = new Date(`${form.date}T${form.endTime}`)
  if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime()) || endTime <= startTime) {
    throw new Error('End time must be after start time.')
  }
  return {
    category: form.category,
    description: [form.title.trim(), form.details.trim()].filter(Boolean).join('\n\n'),
    generalArea: form.generalArea.trim(),
    location: form.location.trim(),
    startTime: startTime.toISOString(),
    endTime: endTime.toISOString(),
    recurrence: form.recurrence,
    ...(seniorId ? { senior: seniorId } : {})
  }
}

async function loadMyRequests() {
  const result = await apiFetch('/tasks/mine')
  const tasks = Array.isArray(result) ? result : result.tasks
  return Array.isArray(tasks) ? tasks.map(taskToRequest) : []
}

async function loadMyCaregiverLinks() {
  const links = await apiFetch('/caregiver-links/mine')
  return Array.isArray(links) ? links : []
}

function Notifications({ items, onClose, onClear }) {
  return <div className="sn-notice-panel"><div className="sn-notice-head"><strong>Notifications</strong><button onClick={onClose} aria-label="Close notifications">×</button></div>
    {items.length ? <><div className="sn-notice-list">{items.slice(0, 5).map((item) => <div className="sn-notice" key={item.id}><span className="sn-notice-icon">✦</span><div><p>{item.text}</p><small>{item.time}</small></div></div>)}</div><button className="sn-text-button" onClick={onClear}>Clear notifications</button></> : <p className="sn-empty-note">You’re all caught up.</p>}
  </div>
}

function Status({ status }) {
  const cls = status.toLowerCase().includes('assigned') || status === 'Approved' ? 'green' : status === 'Rejected' || status === 'Cancelled' ? 'gray' : 'gold'
  return <span className={`sn-status ${cls}`}><i />{status}</span>
}

function MessageThread({ messages, setMessages, role, senderName, partnerName, notifications, setNotifications }) {
  const [draft, setDraft] = useState('')
  const send = (event) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    const message = { id: `msg-${Date.now()}`, role, sender: senderName, text, time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) }
    setMessages([...messages, message])
    setNotifications([makeNotification(`Message sent to ${partnerName}.`), ...notifications])
    setDraft('')
  }
  return <section className="senior-box sn-chat-panel">
    <div className="sn-chat-heading"><span className="sn-chat-avatar">{(partnerName || '?').charAt(0).toUpperCase()}</span><div><h2>{partnerName}</h2><p>SilverNest conversation</p></div></div>
    <div className="sn-chat-thread" aria-live="polite">{messages.length ? messages.map((message) => <div className={`sn-chat-row ${message.role === role ? 'own' : 'other'}`} key={message.id}><div className="sn-chat-bubble"><strong>{message.sender}</strong><p>{message.text}</p><small>{message.time}{message.role === role ? ' · Sent' : ''}</small></div></div>) : <div className="sn-chat-empty"><span>♡</span><strong>No messages yet</strong><p>Start a conversation with {partnerName}.</p></div>}</div>
    <form className="sn-chat-compose" onSubmit={send}><label className="sr-only" htmlFor={`message-${role}`}>Write a message</label><textarea id={`message-${role}`} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={`Message ${partnerName}...`} rows="2" maxLength="500" required /><button className="sn-button sn-button-primary" disabled={!draft.trim()}>Send</button></form>
  </section>
}

function RequestCard({ request, onEdit, onCancel }) {
  return <article className="sn-request-card"><div className="sn-request-symbol">{request.category === 'Companionship' ? '♡' : '⌁'}</div><div className="sn-request-body"><div className="sn-request-top"><div><h3>{request.title}</h3><span className="sn-category">{request.category}</span></div><Status status={request.status} /></div>
    <div className="sn-request-meta"><span>▣ {new Date(`${request.date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span><span>◷ {request.time || 'Time not set'}</span>{request.volunteer && <span>♡ {request.volunteer}</span>}</div>
    {request.details && <p className="sn-request-details">{request.details}</p>}
    {request.status !== 'Cancelled' && <div className="sn-request-actions"><button onClick={() => onEdit(request)}>Edit request</button><button className="sn-danger-link" onClick={() => onCancel(request.id)}>Cancel request</button></div>}
  </div></article>
}

function SeniorSettings({ activeTab, onTabChange, profile, setProfile, roleLabel = 'Senior', preferenceKey = 'silvernest.senior.preferences' }) {
  const [draft, setDraft] = useState(profile)
  const [notice, setNotice] = useState('')
  const [preferences, setPreferences] = useState(() => readStore(preferenceKey, initialSettingsPreferences))
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' })
  useEffect(() => { setDraft(profile) }, [profile])
  const tabs = ['Personal Information', 'Security', 'Notifications', 'Accessibility', 'Availability']
    const saveProfile = async (event) => {
    event.preventDefault()
    try {
      const { user } = await apiFetch('/users/me', {
        method: 'PATCH',
        body: { fullName: draft.fullName, phone: draft.phone, emergencyContact: draft.emergencyContact },
      })
      setProfile({ ...profile, fullName: user.fullName, phone: user.phone || '', emergencyContact: user.emergencyContact || '' })
      setNotice('Updated successfully')
    } catch (err) {
      setNotice(err.errors?.length ? err.errors.map((e) => e.message).join(' ') : err.message)
    }
  }
  const savePreferences = (event) => { event.preventDefault(); localStorage.setItem(preferenceKey, JSON.stringify(preferences)); setNotice('Updated successfully') }
  const cancelProfile = () => { setDraft(profile); setNotice('') }
  const updatePreference = (key) => setPreferences({ ...preferences, [key]: !preferences[key] })
  const toggleDay = (day) => setPreferences({ ...preferences, days: preferences.days.includes(day) ? preferences.days.filter((item) => item !== day) : [...preferences.days, day] })
  const savePassword = async (event) => {
    event.preventDefault()
    if (passwords.next !== passwords.confirm) { setNotice('The new passwords do not match.'); return }
    try {
      await apiFetch('/users/me/password', {
        method: 'PATCH',
        body: { currentPassword: passwords.current, newPassword: passwords.next, confirmPassword: passwords.confirm },
      })
      setPasswords({ current: '', next: '', confirm: '' })
      setNotice('Password updated successfully')
    } catch (err) {
      setNotice(err.errors?.length ? err.errors.map((e) => e.message).join(' ') : err.message)
    }
  }
  const settingToggle = (key, label, description) => <div className="settings-preference" key={key}><div><strong>{label}</strong><span>{description}</span></div><button type="button" className={`settings-toggle ${preferences[key] ? 'on' : ''}`} aria-pressed={preferences[key]} onClick={() => updatePreference(key)}><i />{preferences[key] ? 'On' : 'Off'}</button></div>
  const field = (label, key, type = 'text', readOnly = false) => { const optional = readOnly || key === 'emergencyContact'; return <label className="settings-field"><strong>{label}{optional ? '' : ' *'}</strong><input type={type} value={draft[key]} readOnly={readOnly} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} required={!optional} /></label> }
  const actionRow = (onCancel) => <div className="settings-actions"><button type="submit" className="settings-save">Save Changes</button><button type="button" className="settings-cancel" onClick={onCancel}>Cancel</button></div>

  return <div className="senior-settings">
    <section className="settings-profile-card"><span className="settings-avatar">{(draft.fullName || 'M').charAt(0).toUpperCase()}</span><div><strong>{draft.fullName}</strong><small>Photo placeholder · no photograph in this wireframe</small></div><span className="settings-role">{roleLabel}</span></section>
    <div className="settings-tabs" role="tablist" aria-label="Profile and settings">{tabs.map((tab) => <button type="button" role="tab" aria-selected={activeTab === tab} className={activeTab === tab ? 'active' : ''} key={tab} onClick={() => { onTabChange(tab); setNotice('') }}>{tab}</button>)}</div>
    <section className="settings-panel">
      <h2>{activeTab}</h2>
      {activeTab === 'Personal Information' && <form onSubmit={saveProfile}><div className="settings-field-grid">{field('Full name', 'fullName')}{field('Phone number', 'phone', 'tel')}{field('Email address', 'email', 'email',true)}{field('Emergency contact', 'emergencyContact')}</div>{actionRow(cancelProfile)}</form>}
      {activeTab === 'Security' && <form onSubmit={savePassword}><div className="settings-field-grid"><label className="settings-field full"><strong>Current password</strong><input type="password" value={passwords.current} onChange={(event) => setPasswords({ ...passwords, current: event.target.value })} required /></label><label className="settings-field"><strong>New password</strong><input type="password" minLength="8" value={passwords.next} onChange={(event) => setPasswords({ ...passwords, next: event.target.value })} required /><small>Use at least 8 characters with upper case, lower case and a number.</small></label><label className="settings-field"><strong>Confirm new password</strong><input type="password" value={passwords.confirm} onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })} required /></label></div><p className="settings-help">Password changes take effect after Save Changes.</p>{actionRow(() => { setPasswords({ current: '', next: '', confirm: '' }); setNotice('') })}</form>}
      {activeTab === 'Notifications' && <form onSubmit={savePreferences}>{settingToggle('taskUpdates', 'Task updates', 'Claims, approvals, cancellations and completion updates.')}{settingToggle('wellnessAlerts', 'Wellness alerts', 'Check-in notifications from linked family members.')}{settingToggle('messages', 'Messages', 'Notify me when a participant sends a message.')}<p className="settings-help">Urgent wellness alerts are clearly identified in Notifications.</p>{actionRow(() => { setPreferences(readStore(preferenceKey, initialSettingsPreferences)); setNotice('') })}</form>}
      {activeTab === 'Accessibility' && <form onSubmit={savePreferences}>{settingToggle('highContrast', 'High-contrast mode', 'Increase contrast for text, controls and selected states.')}{settingToggle('largerText', 'Larger text', 'Use larger labels and body text throughout the workspace.')}{settingToggle('audioAlerts', 'Audio alerts', 'Play a sound when an important notification arrives.')}<p className="settings-help">Preferences apply to your account after saving.</p>{actionRow(() => setNotice(''))}</form>}
      {activeTab === 'Availability' && <form onSubmit={savePreferences}><p className="settings-help">Choose when you are usually available to receive help.</p><div className="settings-days">{['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => <label key={day}><input type="checkbox" checked={preferences.days.includes(day)} onChange={() => toggleDay(day)} />{day}</label>)}</div><div className="settings-time-grid"><label className="settings-field"><strong>Available from</strong><input type="time" value={preferences.from} onChange={(event) => setPreferences({ ...preferences, from: event.target.value })} /></label><label className="settings-field"><strong>Available until</strong><input type="time" value={preferences.to} onChange={(event) => setPreferences({ ...preferences, to: event.target.value })} /></label></div>{actionRow(() => setNotice(''))}</form>}
      {notice && <p className={`settings-notice ${/updated/i.test(notice) ? '' : 'error'}`} role="status">{notice}</p>}
    </section>
  </div>
}

function SeniorProfile({ profile, onEdit, roleLabel = 'Senior', description = 'Senior account · Oakwood', onManageLink }) {
  return <section className="senior-box senior-profile-view">
    <div className="senior-profile-summary"><span className="settings-avatar">{(profile.fullName || 'M').charAt(0).toUpperCase()}</span><div><h2>{profile.fullName}</h2><span>{description}</span></div><span className="settings-role">{roleLabel}</span></div>
    <h3>Contact information</h3>
    <dl className="senior-profile-details"><div><dt>Phone number</dt><dd>{profile.phone}</dd></div><div><dt>Email address</dt><dd>{profile.email}</dd></div><div><dt>Emergency contact</dt><dd>{profile.emergencyContact}</dd></div></dl>
    <div className="senior-profile-actions"><button className="senior-profile-edit" onClick={onEdit}>Edit personal information</button>{onManageLink && <button className="senior-profile-edit secondary" onClick={onManageLink}>Link or manage a senior</button>}</div>
  </section>
}

function CaregiverLinksPanel({ role, links, onConsent, onRevoke, onRequest }) {
  const otherPerson = (link) => role === 'senior' ? link.caregiver : link.senior
  return <section className="senior-box caregiver-review">
    <div className="senior-box-heading">
      <div><h2>Caregiver links</h2><p>{role === 'senior' ? 'Review and manage caregivers who can support you.' : 'Manage your connections to seniors.'}</p></div>
      {role === 'caregiver' && <button type="button" onClick={onRequest}>＋ Request a link</button>}
    </div>
    {links.length ? links.map((link) => {
      const person = otherPerson(link) || {}
      return <article className="sn-volunteer-card" key={link._id}>
        <div className="sn-volunteer-info"><strong>{person.fullName || 'SilverNest member'}</strong><span>{person.email || ''}</span></div>
        <Status status={link.status} />
        {role === 'senior' && link.status === 'pending' && <button className="sn-approve" onClick={() => onConsent(link._id)}>Approve</button>}
        {(link.status === 'pending' || link.status === 'active') && <button className="sn-reject" onClick={() => onRevoke(link._id)}>Revoke</button>}
      </article>
    }) : <p className="sn-empty-note">No caregiver links yet.</p>}
  </section>
}

function SeniorDashboard({ requests, setRequests, wellness, setWellness, notifications, setNotifications, messages, setMessages, onNotifications }) {
  const [editing, setEditing] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [showCheckIn, setShowCheckIn] = useState(false)
  const [mood, setMood] = useState('')
  const [section, setSection] = useState('Dashboard')
  const [search, setSearch] = useState('')
  const [settingsTab, setSettingsTab] = useState('Personal Information')
  const [seniorProfile, setSeniorProfile] = useServerProfile()
  const [caregiverLinks, setCaregiverLinks] = useState([])
  const [linkError, setLinkError] = useState('')
  const refreshCaregiverLinks = async () => {
    try {
      setCaregiverLinks(await loadMyCaregiverLinks())
      setLinkError('')
    } catch (err) {
      setLinkError(err.message || 'Could not load caregiver links.')
    }
  }
  useEffect(() => { refreshCaregiverLinks() }, [])
  const consentLink = async (id) => {
    try {
      await apiFetch(`/caregiver-links/${id}/consent`, { method: 'PATCH' })
      await refreshCaregiverLinks()
    } catch (err) { setLinkError(err.message || 'Could not approve this link.') }
  }
  const revokeLink = async (id) => {
    if (!window.confirm('Revoke this caregiver link?')) return
    try {
      await apiFetch(`/caregiver-links/${id}/revoke`, { method: 'PATCH' })
      await refreshCaregiverLinks()
    } catch (err) { setLinkError(err.message || 'Could not revoke this link.') }
  }
  const today = new Date().toISOString().slice(0, 10)
  const checkedToday = wellness.date === today
  const active = requests.filter((request) => request.status !== 'Cancelled')
  const pending = active.filter((request) => !request.status.toLowerCase().includes('assigned'))
  const saveRequest = async (form) => {
    try {
      const payload = taskPayloadFromForm(form)
      if (editing) {
        await apiFetch(`/tasks/${editing.id}`, { method: 'PATCH', body: payload })
      } else {
        await apiFetch('/tasks', { method: 'POST', body: payload })
      }
      setRequests(await loadMyRequests())
      setNotifications([makeNotification(editing ? `Your request “${form.title}” was updated.` : `Your request “${form.title}” was sent.`), ...notifications])
      setShowForm(false)
      setEditing(null)
    } catch (err) {
      window.alert(err.message || 'Could not save the request.')
    }
  }
  const editRequest = async (request) => {
    try {
      const result = await apiFetch(`/tasks/${request.id}`)
      const task = result.task || result
      setEditing(taskToRequest(task))
      setShowForm(true)
    } catch (err) {
      window.alert(err.message || 'Could not load this request.')
    }
  }
  const cancelRequest = async (id) => {
    const request = requests.find((item) => item.id === id)
    if (!window.confirm(`Cancel “${request?.title}”?`)) return
    try {
      await apiFetch(`/tasks/${id}/cancel`, { method: 'PATCH', body: {} })
      setRequests(await loadMyRequests())
    } catch (err) {
      window.alert(err.message || 'Could not cancel the request.')
    }
  }
  const completeCheckIn = (event) => {
    event.preventDefault()
    if (!mood) return
    setWellness({ date: today, mood })
    setNotifications([makeNotification('Your daily wellness check-in is saved.'), ...notifications])
    setShowCheckIn(false)
  }
  const navItems = [['Dashboard', '⌂'], ['My Requests', '▤'], ['Messages', '▱'], ['Notifications', '♧'], ['Profile', '◉'], ['Settings', '⚙']]
  const visibleRequests = requests.filter((request) => `${request.title} ${request.category} ${request.details}`.toLowerCase().includes(search.toLowerCase()))
  const requestList = <div className="sn-request-list">{visibleRequests.length ? visibleRequests.map((request) => <RequestCard key={request.id} request={request} onEdit={editRequest} onCancel={cancelRequest} />) : <p className="sn-empty-note">No matching requests.</p>}</div>

  return <div className="senior-shell">
    <aside className="senior-sidebar"><Link className="senior-logo" to="/">SilverNest</Link><p className="senior-workspace">Senior workspace</p><nav className="senior-nav" aria-label="Senior workspace navigation">{navItems.map(([label, icon]) => <button key={label} onClick={() => { if (label === 'Notifications') onNotifications(); else { setSection(label); if (label === 'Settings' || label === 'Profile') setSettingsTab('Personal Information') } }} className={section === label ? 'selected' : ''}><span>{icon}</span>{label}</button>)}</nav><Link className="senior-logout" to="/" onClick={clearSession}>⇥ &nbsp; Log Out</Link></aside>
    <div className="senior-work-area"><header className="senior-topbar"><label className="senior-search"><input placeholder="Search SilverNest..." aria-label="Search SilverNest" value={search} onChange={(event) => setSearch(event.target.value)} /><span>⌕</span></label><div className="senior-account"><button className="senior-bell" aria-label="Open notifications" onClick={onNotifications}>♧{notifications.length > 0 && <i />}</button><span className="senior-avatar">{(seniorProfile.fullName || 'M').charAt(0).toUpperCase()}</span><button className="senior-profile">{seniorProfile.fullName}⌄</button></div></header>
      <main className="senior-main">
        <div className="senior-page-title"><div><h1>{section === 'Settings' ? 'Profile and Settings' : section}</h1><p>Senior workspace · {section === 'Settings' ? settingsTab : section === 'Profile' ? 'Profile' : 'Senior'}</p></div></div>
        {section === 'Dashboard' && <>
          <div className="senior-greeting"><h2>Good morning!</h2><p>Welcome to your SilverNest dashboard.</p></div>
          <div className="senior-stat-grid"><article><div><span className="senior-stat-number">{active.length}</span><h3>Active Requests</h3></div><p>{Math.max(active.length - pending.length, 0)} open · {pending.length} pending</p></article><article><div><span className="senior-stat-number">{checkedToday ? '✓' : '—'}</span><h3>Today’s Check-In</h3></div><p>{checkedToday ? 'Completed' : 'Pending'}</p></article><article><div><span className="senior-stat-number">{notifications.length}</span><h3>Notifications</h3></div><p>{notifications.length === 1 ? 'One unread update' : `${notifications.length} unread updates`}</p></article></div>
          <div className="senior-actions"><button onClick={() => { setEditing(null); setShowForm(true) }}>Request Help</button><button onClick={() => setShowCheckIn(true)}>Daily Check-In</button></div>
          {notifications.some((item) => item.text.toLowerCase().includes('wellness')) && <button className="senior-alert" onClick={onNotifications}><strong>Urgent notification alert</strong><span>A wellness alert needs attention. Open Notifications to review the update.</span></button>}
          <div className="senior-lower-grid"><section className="senior-box"><div className="senior-box-heading"><h2>Recent Activity</h2><button onClick={() => setSection('My Requests')}>View My Requests</button></div>{active.length ? active.slice(0, 2).map((request, index) => <div className="senior-activity-row" key={request.id}><div><strong>{index === 0 ? request.title : 'Volunteer request'}</strong><span>{index === 0 ? `${request.id === 'r-1' ? 'SN-1042 · ' : ''}${new Date(`${request.date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · Oakwood` : `${request.volunteer || 'Jamie Chen'} · ${request.status === 'Waiting for volunteer' ? 'awaiting approval' : request.status}`}</span></div><button onClick={() => setSection('My Requests')}>{index === 0 ? 'Open' : 'Pending'}</button></div>) : <p className="sn-empty-note">No recent activity yet.</p>}</section>
            <section className="senior-box senior-check-box"><h2>Your daily check-in</h2><p>How are you feeling today?</p><span>A quick check-in helps your family stay informed.</span>{checkedToday ? <div className="senior-check-saved">✓ Check-in saved · Feeling {wellness.mood.toLowerCase()}</div> : <button onClick={() => setShowCheckIn(true)}>Daily Check-In</button>}</section></div>
        </>}
        {section === 'My Requests' && <section className="senior-box senior-request-page"><div className="senior-box-heading"><div><h2>Your assistance requests</h2><p>Create, edit, or cancel a request for help.</p></div><button onClick={() => { setEditing(null); setShowForm(true) }}>＋ Request Help</button></div>{requestList}</section>}
        {section === 'Notifications' && <section className="senior-box"><h2>Notifications</h2>{notifications.length ? notifications.map((item) => <div className="senior-notification-row" key={item.id}><strong>{item.text}</strong><span>{item.time}</span></div>) : <p className="sn-empty-note">You’re all caught up.</p>}</section>}
        {section === 'Messages' && <MessageThread messages={messages} setMessages={setMessages} role="senior" senderName={seniorProfile.fullName} partnerName="Alex Morgan" notifications={notifications} setNotifications={setNotifications} />}
        {section === 'Settings' && <SeniorSettings activeTab={settingsTab} onTabChange={setSettingsTab} profile={seniorProfile} setProfile={setSeniorProfile} />}
        {section === 'Profile' && <><SeniorProfile profile={seniorProfile} onEdit={() => { setSection('Settings'); setSettingsTab('Personal Information') }} /><CaregiverLinksPanel role="senior" links={caregiverLinks} onConsent={consentLink} onRevoke={revokeLink} />{linkError && <p role="alert">{linkError}</p>}</>}
      </main>
    </div>
    {showForm && <RequestForm initial={editing} onSave={saveRequest} onClose={() => { setShowForm(false); setEditing(null) }} />}
    {showCheckIn && <div className="sn-overlay"><section className="sn-modal senior-check-modal" role="dialog" aria-modal="true" aria-labelledby="checkin-title"><button className="sn-close" onClick={() => setShowCheckIn(false)} aria-label="Close">×</button><p className="sn-eyebrow">DAILY WELLNESS</p><h2 id="checkin-title">How are you feeling today?</h2><p className="sn-muted">A quick check-in helps your family stay informed.</p><form onSubmit={completeCheckIn}><div className="sn-moods">{[['Great','☺'],['Okay','◡'],['Low','☹']].map(([label, face]) => <button type="button" className={mood === label ? 'selected' : ''} key={label} onClick={() => setMood(label)}><span>{face}</span>{label}</button>)}</div><div className="sn-modal-actions"><button type="button" className="sn-button sn-button-light" onClick={() => setShowCheckIn(false)}>Cancel</button><button className="sn-button sn-button-primary" disabled={!mood}>Save check-in</button></div></form></section></div>}
  </div>
}

function CaregiverDashboard({ requests, setRequests, notifications, setNotifications, messages, setMessages, seniorName, setSeniorName, wellness, onNotifications }) {
  const [section, setSection] = useState('Dashboard')
  const [settingsTab, setSettingsTab] = useState('Personal Information')
  const [caregiverProfile, setCaregiverProfile] = useServerProfile()
  const [showLink, setShowLink] = useState(false)
  const [linkInput, setLinkInput] = useState('')
  const [caregiverLinks, setCaregiverLinks] = useState([])
  const [linkError, setLinkError] = useState('')
  const [volunteerActionError, setVolunteerActionError] = useState('')
  const [processingVolunteerId, setProcessingVolunteerId] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [toast, setToast] = useState('')
  const refreshCaregiverLinks = async () => {
    try {
      const links = await loadMyCaregiverLinks()
      setCaregiverLinks(links)
      const active = links.find((link) => link.status === 'active')
      setSeniorName(active?.senior?.fullName || '')
      setLinkError('')
    } catch (err) {
      setLinkError(err.message || 'Could not load caregiver links.')
    }
  }
  useEffect(() => { refreshCaregiverLinks() }, [])
  const activeLinks = caregiverLinks.filter((link) => link.status === 'active')
  const linkedSeniors = activeLinks.map((link) => link.senior).filter(Boolean)
  const pendingVolunteerRequests = requests.filter((request) => request.serverStatus === 'Volunteer Requested')
  const active = requests.filter((request) => request.status !== 'Cancelled')
  const pendingRequests = active.filter((request) => !request.status.toLowerCase().includes('assigned'))
  const navItems = [['Dashboard', '⌂'], ['My Requests', '▤'], ['Messages', '▱'], ['Notifications', '♧'], ['Profile', '◉'], ['Settings', '⚙']]
  const wellnessLabel = wellness.mood || 'Need a Call'
  const wellnessTime = wellness.time || '9:00 AM'
  const saveRequest = async (form) => {
    const seniorId = form.seniorId || linkedSeniors[0]?._id
    if (!seniorId) {
      window.alert('Request a caregiver link and wait for the senior to approve it before creating a task.')
      return
    }
    try {
      const payload = taskPayloadFromForm(form, seniorId)
      await apiFetch('/tasks', { method: 'POST', body: payload })
      setRequests(await loadMyRequests())
      setNotifications([makeNotification(`A help request for ${seniorName || 'the linked senior'} was created.`), ...notifications])
      setShowForm(false)
    } catch (err) {
      window.alert(err.message || 'Could not create the request.')
    }
  }
  const decideVolunteer = async (taskId, decision) => {
    setVolunteerActionError('')
    setProcessingVolunteerId(taskId)
    try {
      const endpoint = decision === 'Approved' ? 'approve-volunteer' : 'reject-volunteer'
      await apiFetch(`/tasks/${taskId}/${endpoint}`, { method: 'POST' })
      setRequests(await loadMyRequests())
      setNotifications((current) => [makeNotification(`Volunteer request ${decision.toLowerCase()}.`), ...current])
    } catch (err) {
      setVolunteerActionError(err.message || `Could not ${decision.toLowerCase()} this volunteer request.`)
    } finally {
      setProcessingVolunteerId('')
    }
  }
  const connectSenior = async (event) => {
    event.preventDefault()
    try {
      await apiFetch('/caregiver-links', { method: 'POST', body: { seniorEmail: linkInput.trim() } })
      await refreshCaregiverLinks()
      setShowLink(false)
      setLinkInput('')
      setNotifications([makeNotification('Caregiver link request sent. The senior must approve it.'), ...notifications])
    } catch (err) {
      setLinkError(err.message || 'Could not request this caregiver link.')
    }
  }
  const revokeCaregiverLink = async (id) => {
    if (!window.confirm('Revoke this caregiver link?')) return
    try {
      await apiFetch(`/caregiver-links/${id}/revoke`, { method: 'PATCH' })
      await refreshCaregiverLinks()
    } catch (err) {
      setLinkError(err.message || 'Could not revoke this link.')
    }
  }
  const requestList = active.length ? <div className="sn-request-list">{active.map((request) => <article className="sn-request-card" key={request.id}><div className="sn-request-symbol">{request.category === 'Companionship' ? '♡' : '⌁'}</div><div className="sn-request-body"><div className="sn-request-top"><div><h3>{request.title}</h3><span className="sn-category">{request.category}</span></div><Status status={request.status} /></div><div className="sn-request-meta"><span>▣ {new Date(`${request.date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span><span>◷ {request.time || 'Time not set'}</span>{request.volunteer && <span>♡ {request.volunteer}</span>}</div>{request.details && <p className="sn-request-details">{request.details}</p>}</div></article>)}</div> : <p className="sn-empty-note">No requests yet.</p>
  const volunteerReview = <section className="senior-box caregiver-review"><div className="senior-box-heading"><div><h2>Volunteer requests</h2><p>Review volunteers who offered to help {seniorName || 'your linked senior'}.</p></div><span className="sn-count">{pendingVolunteerRequests.length}</span></div>{volunteerActionError && <p role="alert" className="sn-error-note">{volunteerActionError}</p>}{pendingVolunteerRequests.length ? pendingVolunteerRequests.map((request) => { const volunteerName = request.requestedVolunteerName || request.volunteer || 'Volunteer'; const initials = volunteerName.split(' ').map((part) => part[0]).slice(0, 2).join(''); return <article className="sn-volunteer-card" key={request.id}><div className="sn-volunteer-avatar">{initials}</div><div className="sn-volunteer-info"><strong>{volunteerName}</strong><span>Request: {request.title}</span><small>{request.date} · {request.time}</small></div><div className="sn-review-actions"><button className="sn-approve" disabled={processingVolunteerId === request.id} onClick={() => decideVolunteer(request.id, 'Approved')}>{processingVolunteerId === request.id ? 'Saving…' : 'Approve'}</button><button className="sn-reject" disabled={processingVolunteerId === request.id} onClick={() => decideVolunteer(request.id, 'Rejected')}>Reject</button></div></article> }) : <p className="sn-empty-note">No pending volunteer requests.</p>}</section>
  const activityRows = active.slice(0, 1).map((request) => <div className="senior-activity-row" key={request.id}><div><strong>{request.title}</strong><span>{request.id === 'r-1' ? 'SN-1042 · ' : ''}{new Date(`${request.date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · Oakwood</span></div><button onClick={() => setSection('My Requests')}>Open</button></div>)
  return <div className="senior-shell caregiver-shell">
    <aside className="senior-sidebar"><Link className="senior-logo" to="/">SilverNest</Link><p className="senior-workspace">Family Caregiver workspace</p><nav className="senior-nav" aria-label="Caregiver workspace navigation">{navItems.map(([label, icon]) => <button key={label} onClick={() => { if (label === 'Notifications') onNotifications(); else { setSection(label); if (label === 'Settings') setSettingsTab('Personal Information') } }} className={section === label ? 'selected' : ''}><span>{icon}</span>{label}</button>)}</nav><Link className="senior-logout" to="/" onClick={clearSession}>⇥ &nbsp; Log Out</Link></aside>
    <div className="senior-work-area"><header className="senior-topbar"><label className="senior-search"><input placeholder="Search SilverNest..." aria-label="Search SilverNest" /><span>⌕</span></label><div className="senior-account"><button className="senior-bell" aria-label="Open notifications" onClick={onNotifications}>♧{notifications.length > 0 && <i />}</button><span className="senior-avatar">{(caregiverProfile.fullName || 'A').charAt(0).toUpperCase()}</span><button className="senior-profile" onClick={() => setSection('Profile')}>{caregiverProfile.fullName}⌄</button></div></header>
      <main className="senior-main">
        <div className="senior-page-title"><div><h1>{section === 'Settings' ? 'Profile and Settings' : section}</h1><p>Family Caregiver workspace · {section === 'Settings' ? settingsTab : section === 'Dashboard' ? `Caregiver — ${wellnessLabel}` : section}</p></div></div>
        {section === 'Dashboard' && <>
          <div className="senior-greeting"><h2>Good morning!</h2><p>Welcome to your SilverNest dashboard.</p></div>
          <div className="senior-stat-grid"><article><div><span className="senior-stat-number">{active.length}</span><h3>Active Requests</h3></div><p>{Math.max(active.length - pendingRequests.length, 0)} open · {pendingRequests.length} pending</p></article><article><div><span className="senior-stat-number">—</span><h3>Today’s Check-In</h3></div><p>{wellnessLabel} · {wellnessTime}</p></article><article><div><span className="senior-stat-number">{notifications.length}</span><h3>Notifications</h3></div><p>{notifications.length === 1 ? 'One unread update' : `${notifications.length} unread updates`}</p></article></div>
          <div className="senior-actions"><button onClick={() => setShowForm(true)}>Request Help</button><button onClick={() => { setToast(`Today's check-in: ${wellnessLabel} · ${wellnessTime}`); window.setTimeout(() => setToast(''), 3000) }}>Daily Check-In</button><button onClick={() => setSection('My Requests')}>View {seniorName || 'Margaret'}’s requests</button></div>
          {notifications.length > 0 && <button className="senior-alert" onClick={onNotifications}><strong>Urgent notification alert</strong><span>A wellness alert needs attention. Open Notifications to review the update.</span></button>}
          <div className="senior-lower-grid"><section className="senior-box"><div className="senior-box-heading"><h2>Recent Activity</h2><button onClick={() => setSection('My Requests')}>View My Requests</button></div>{activityRows}{pending[0] && <div className="senior-activity-row"><div><strong>Volunteer request</strong><span>{pending[0].name} · awaiting approval</span></div><button onClick={() => setSection('My Requests')}>Pending</button></div>}<button className="senior-view-requests" onClick={() => setSection('My Requests')}>View My Requests</button></section>
            <section className="senior-box caregiver-wellness"><h2>{seniorName || 'Margaret'}’s wellness</h2><strong className="caregiver-wellness-label">Selected: {wellnessLabel}</strong><p>“{wellness.mood === 'Need a Call' ? 'Could someone call me this morning?' : wellness.mood ? `${seniorName || 'Margaret'} checked in today.` : 'Could someone call me this morning?'}”</p><div><button onClick={() => { setToast(`Call ${seniorName || 'Margaret'} from your phone.`); window.setTimeout(() => setToast(''), 3000) }}>Call {seniorName || 'Margaret'}</button><button onClick={() => setSection('Messages')}>Message</button></div></section></div>
          <div className="caregiver-review-below">{volunteerReview}</div>
        </>}
        {section === 'My Requests' && <div className="caregiver-requests-grid"><section className="senior-box caregiver-request-list"><div className="senior-box-heading"><div><h2>{seniorName || 'Margaret'}’s requests</h2><p>Track assistance requests and their current status.</p></div><button onClick={() => setShowForm(true)}>＋ Request Help</button></div>{requestList}</section>{volunteerReview}</div>}
        {section === 'Messages' && <MessageThread messages={messages} setMessages={setMessages} role="caregiver" senderName={caregiverProfile.fullName} partnerName={seniorName || 'Margaret'} notifications={notifications} setNotifications={setNotifications} />}
        {section === 'Notifications' && <section className="senior-box"><h2>Notifications</h2>{notifications.length ? notifications.map((item) => <div className="senior-notification-row" key={item.id}><strong>{item.text}</strong><span>{item.time}</span></div>) : <p className="sn-empty-note">You’re all caught up.</p>}</section>}
        {section === 'Profile' && <><SeniorProfile profile={{ ...caregiverProfile, emergencyContact: seniorName ? `${seniorName} · ${caregiverProfile.emergencyContact.split('·').at(-1)?.trim() || '(555) 010-2042'}` : 'No linked senior' }} roleLabel="Caregiver" description={`Caregiver account · Linked senior: ${seniorName || 'None'}`} onEdit={() => { setSection('Settings'); setSettingsTab('Personal Information') }} onManageLink={() => { setLinkInput(''); setShowLink(true) }} /><CaregiverLinksPanel role="caregiver" links={caregiverLinks} onRequest={() => { setLinkInput(''); setShowLink(true) }} onRevoke={revokeCaregiverLink} />{linkError && <p role="alert">{linkError}</p>}</>}
        {section === 'Settings' && <SeniorSettings activeTab={settingsTab} onTabChange={setSettingsTab} profile={caregiverProfile} setProfile={setCaregiverProfile} roleLabel="Caregiver" preferenceKey="silvernest.caregiver.preferences" />}
      </main>
    </div>
    {showForm && <RequestForm onSave={saveRequest} onClose={() => setShowForm(false)} linkedSeniors={linkedSeniors} />}
    {showLink && <div className="sn-overlay"><section className="sn-modal sn-link-modal" role="dialog" aria-modal="true" aria-labelledby="link-title"><button className="sn-close" onClick={() => setShowLink(false)} aria-label="Close">×</button><span className="sn-link-illustration">♡</span><p className="sn-eyebrow">FAMILY CONNECTION</p><h2 id="link-title">Link a senior</h2><p className="sn-muted">Enter the email address on the senior’s SilverNest account. They must approve your request.</p><form className="sn-form" onSubmit={connectSenior}><label>Senior’s email<input type="email" value={linkInput} onChange={(event) => setLinkInput(event.target.value)} placeholder="senior@example.com" required /></label>{linkError && <p role="alert">{linkError}</p>}<div className="sn-modal-actions"><button type="button" className="sn-button sn-button-light" onClick={() => setShowLink(false)}>Cancel</button><button className="sn-button sn-button-primary">Connect</button></div></form></section></div>}
    {toast && <div className="caregiver-toast" role="status">{toast}</div>}
  </div>
}
export default function MemberFeatures() {
  const caregiver = useLocation().pathname === '/caregiver'
  const [requests, setRequests] = useState([])
  useEffect(() => {
    let cancelled = false
    loadMyRequests()
      .then((items) => { if (!cancelled) setRequests(items) })
      .catch((err) => { if (!cancelled) console.error('Could not load tasks:', err.message) })
    return () => { cancelled = true }
  }, [])
  const [messages, setMessages] = useStoredState('silvernest.messages', [])
  const [wellness, setWellness] = useStoredState('silvernest.wellness', {})
  const [seniorName, setSeniorName] = useState('')
  const [notifications, setNotifications] = useStoredState('silvernest.notifications', [{ id: 'wellness-alert', text: 'A wellness alert needs attention. Please check in with Margaret.', time: 'Just now' }])
  const [showNotifications, setShowNotifications] = useState(false)
  return <div className="sn-app">{caregiver
    ? <CaregiverDashboard requests={requests} setRequests={setRequests} notifications={notifications} setNotifications={setNotifications} messages={messages} setMessages={setMessages} seniorName={seniorName} setSeniorName={setSeniorName} wellness={wellness} onNotifications={() => setShowNotifications(!showNotifications)} />
    : <SeniorDashboard requests={requests} setRequests={setRequests} wellness={wellness} setWellness={setWellness} notifications={notifications} setNotifications={setNotifications} messages={messages} setMessages={setMessages} onNotifications={() => setShowNotifications(!showNotifications)} />}
    {showNotifications && <Notifications items={notifications} onClose={() => setShowNotifications(false)} onClear={() => setNotifications([])} />}
  </div>
}
