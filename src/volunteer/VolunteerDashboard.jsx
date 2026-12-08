import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import '../MemberFeatures.css';
import './Volunteer.css';
import { TASK_STATUS, volunteer } from './volunteerData';
import FindTasks from './FindTasks';
import MyTasks from './MyTasks';
import ServiceHours from './ServiceHours';
import { apiFetch, clearSession, getUser } from '../lib/api.js';

const defaultSafetyAlerts = [
  {
    id: 'ALERT-01',
    severity: 'high',
    title: 'Non-Medical Assistance Policy',
    message:
      'Volunteers must only perform non-medical errands, light chores, and companionship. Never administer medication or lift heavy objects.',
    dismissed: false,
  },
  {
    id: 'ALERT-02',
    severity: 'medium',
    title: 'Verify Senior Identity Upon Arrival',
    message:
      'Confirm the senior’s name and task details at the doorstep and report any safety concerns immediately.',
    dismissed: false,
  },
];

const SERVER_TO_UI_STATUS = {
  Open: TASK_STATUS.AVAILABLE,
  'Volunteer Requested': TASK_STATUS.REQUESTED,
  Assigned: TASK_STATUS.ASSIGNED,
  'In Progress': TASK_STATUS.IN_PROGRESS,
  'Awaiting Review': TASK_STATUS.AWAITING_REVIEW,
  Completed: TASK_STATUS.COMPLETED,
};

function mapServerTask(task, currentUserId) {
  const start = new Date(task.startTime);
  const end = new Date(task.endTime);
  const [title, ...detailParts] = (task.description || '').split('\n\n');
  const pad = (v) => String(v).padStart(2, '0');

  const validStart = !Number.isNaN(start.getTime());
  const validEnd = !Number.isNaN(end.getTime());

  const dateStr = validStart
    ? new Date(start.getTime() - start.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10)
    : '';
  const startStr = validStart
    ? `${pad(start.getHours())}:${pad(start.getMinutes())}`
    : '';
  const endStr = validEnd
    ? `${pad(end.getHours())}:${pad(end.getMinutes())}`
    : '';

  const diffHours =
    validStart && validEnd
      ? Math.max(0.5, Math.round(((end - start) / 3600000) * 10) / 10)
      : 1;

  const assignedId = task.assignedVolunteer?._id || task.assignedVolunteer || null;
  const requestedId =
    task.requestedVolunteer?._id || task.requestedVolunteer || null;

  return {
    id: task._id,
    title: title || 'Assistance Request',
    category: task.category?.name || 'General Help',
    area: task.generalArea || 'Dhahran',
    distanceKm: 1.5,
    description: detailParts.join('\n\n') || title || '',
    date: dateStr,
    startTime: startStr,
    endTime: endStr,
    estimatedHours: diffHours,
    approvedHours: task.creditedHours || 0,
    notes: '',
    status: SERVER_TO_UI_STATUS[task.status] || TASK_STATUS.AVAILABLE,
    volunteerId: assignedId || requestedId || currentUserId || null,
    seniorId: task.senior?._id || task.senior || null,
    seniorName: task.senior?.fullName || 'SilverNest Senior',
    address: task.location || null,
    assignedAt: task.updatedAt || null,
    startedAt: task.startedAt || null,
    completedAt: task.completedAt || task.submittedAt || null,
    reviewedAt: task.reviewedAt || null,
    proofRequired: false,
    proofFile: null,
    completionNotes: task.completionNotes || '',
  };
}

function VolunteerDashboard() {
  const storedUser = getUser();

  const [activeTab, setActiveTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifPanel, setShowNotifPanel] = useState(false);

  const [volunteerProfile, setVolunteerProfile] = useState({
    ...volunteer,
    id: storedUser?._id || storedUser?.id || volunteer.id,
    name: storedUser?.fullName || volunteer.name,
    email: storedUser?.email || volunteer.email,
    phone: storedUser?.phone || '',
    city: storedUser?.generalArea || 'Dhahran',
    neighborhood: storedUser?.generalArea || 'Dhahran',
    emergencyContact: storedUser?.emergencyContact || '',
    approvalStatus:
      storedUser?.volunteerApprovalStatus === 'approved'
        ? 'Approved'
        : storedUser?.volunteerApprovalStatus || 'Approved',
  });

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileBackup, setProfileBackup] = useState(null);

  const [availableList, setAvailableList] = useState([]);
  const [myTasksList, setMyTasksList] = useState([]);
  const [categories, setCategories] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [serverApprovedHours, setServerApprovedHours] = useState(null);

  const [safetyAlerts, setSafetyAlerts] = useState(defaultSafetyAlerts);
  const [notifications, setNotifications] = useState([]);

  const [highlightedTaskId, setHighlightedTaskId] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4000);
  };

  const loadWorkspaceData = useCallback(async () => {
    try {
      const meRes = await apiFetch('/users/me');
      const u = meRes.user || meRes;
      const uid = u._id || u.id;

      setVolunteerProfile((prev) => ({
        ...prev,
        id: uid || prev.id,
        name: u.fullName || prev.name,
        email: u.email || prev.email,
        phone: u.phone || '',
        city: u.generalArea || prev.city,
        neighborhood: u.generalArea || prev.neighborhood,
        emergencyContact: u.emergencyContact || '',
        approvalStatus:
          u.volunteerApprovalStatus === 'approved'
            ? 'Approved'
            : u.volunteerApprovalStatus || prev.approvalStatus,
      }));

      const [availRes, mineRes, servicesRes, notifRes, hoursRes] =
        await Promise.allSettled([
          apiFetch('/tasks/available'),
          apiFetch('/tasks/volunteer/mine'),
          apiFetch('/services'),
          apiFetch('/notifications'),
          apiFetch('/volunteers/me/hours'),
        ]);

      if (availRes.status === 'fulfilled') {
        const rawAvail = Array.isArray(availRes.value)
          ? availRes.value
          : availRes.value.tasks || [];
        setAvailableList(rawAvail.map((t) => mapServerTask(t, null)));
      }

      if (mineRes.status === 'fulfilled') {
        const rawMine = Array.isArray(mineRes.value)
          ? mineRes.value
          : mineRes.value.tasks || [];
        setMyTasksList(rawMine.map((t) => mapServerTask(t, uid)));
      }

      if (servicesRes.status === 'fulfilled' && Array.isArray(servicesRes.value)) {
        setCategories(servicesRes.value.map((c) => c.name).filter(Boolean));
      }

      if (notifRes.status === 'fulfilled') {
        const rawNotifs = Array.isArray(notifRes.value)
          ? notifRes.value
          : notifRes.value.notifications || [];
        setNotifications(
          rawNotifs.map((n) => ({
            id: n._id,
            type: n.type || 'system',
            taskId: n.relatedTask || null,
            targetTab: 'mytasks',
            message: n.message || n.title || 'New update',
            time: n.createdAt
              ? new Date(n.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })
              : 'Recently',
            read: Boolean(n.isRead),
          }))
        );
      }

      if (hoursRes.status === 'fulfilled' && hoursRes.value) {
        const h = hoursRes.value;
        if (typeof h.totalHours === 'number') {
          setServerApprovedHours(h.totalHours);
        } else if (typeof h.approvedHours === 'number') {
          setServerApprovedHours(h.approvedHours);
        }
      }

      if (uid) {
        try {
          const revRes = await apiFetch(`/volunteers/${uid}/reviews`);
          const rawRevs = Array.isArray(revRes)
            ? revRes
            : revRes.reviews || [];
          setFeedback(
            rawRevs.map((r) => ({
              id: r._id,
              taskId: r.task?._id || r.task,
              volunteerId: uid,
              reviewerName: r.reviewer?.fullName || 'Senior',
              reviewerRole: 'Senior',
              rating: r.rating || 5,
              comment: r.comment || '',
              createdAt: r.createdAt,
            }))
          );
        } catch {
          // ignore if no reviews yet
        }
      }
    } catch (err) {
      showToast(err.message || 'Could not load volunteer workspace data.');
    }
  }, []);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  const isApproved =
    String(volunteerProfile.approvalStatus).toLowerCase() === 'approved';

  const availableTasks = availableList;
  const requestedTasks = myTasksList.filter(
    (t) => t.status === TASK_STATUS.REQUESTED
  );
  const assignedTasks = myTasksList.filter(
    (t) => t.status === TASK_STATUS.ASSIGNED
  );
  const inProgressTasks = myTasksList.filter(
    (t) => t.status === TASK_STATUS.IN_PROGRESS
  );
  const awaitingReviewTasks = myTasksList.filter(
    (t) => t.status === TASK_STATUS.AWAITING_REVIEW
  );
  const completedTasks = myTasksList.filter(
    (t) => t.status === TASK_STATUS.COMPLETED
  );

  const myAllTasks = myTasksList;

  const calculatedApprovedHours = completedTasks.reduce(
    (sum, t) => sum + (t.approvedHours || t.estimatedHours || 0),
    0
  );
  const totalApprovedHours =
    serverApprovedHours !== null ? serverApprovedHours : calculatedApprovedHours;

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  // Claim an available task via backend API
  const handleClaimTask = async (taskId) => {
    if (!isApproved) {
      showToast('Your volunteer profile must be approved before claiming tasks.');
      return;
    }

    const targetTask = availableTasks.find((t) => t.id === taskId);

    try {
      await apiFetch(`/tasks/${taskId}/claim`, { method: 'POST', body: {} });
      await loadWorkspaceData();
      showToast(
        `Task "${targetTask?.title || 'Request'}" claimed and added to My Tasks!`
      );
    } catch (err) {
      showToast(err.message || 'Could not claim this task.');
    }
  };

  // Start an assigned task via backend API
  const handleStartTask = async (taskId) => {
    const targetTask = myAllTasks.find((t) => t.id === taskId);
    try {
      await apiFetch(`/tasks/${taskId}/start`, { method: 'POST', body: {} });
      await loadWorkspaceData();
      if (targetTask) {
        showToast(`Started "${targetTask.title}". Status updated to In Progress.`);
      }
    } catch (err) {
      showToast(err.message || 'Could not start this task.');
    }
  };

  // Complete an in-progress task via backend API
  const handleCompleteTask = async (taskId, completionNotes, proofFile) => {
    const targetTask = myAllTasks.find((t) => t.id === taskId);
    try {
      const formData = new FormData();
      if (completionNotes) formData.append('completionNotes', completionNotes);
      if (proofFile instanceof File) {
        formData.append('proof', proofFile);
      }

      await apiFetch(`/tasks/${taskId}/complete`, {
        method: 'POST',
        body: formData,
      });
      await loadWorkspaceData();
      if (targetTask) {
        showToast(`"${targetTask.title}" submitted for review!`);
      }
    } catch (err) {
      showToast(err.message || 'Could not submit task completion.');
    }
  };

  const handleDismissAlert = (alertId) => {
    setSafetyAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, dismissed: true } : a))
    );
  };

  const handleNotificationClick = async (notif) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
    );
    if (notif.id && !String(notif.id).startsWith('NOTIF-')) {
      apiFetch(`/notifications/${notif.id}/read`, { method: 'PATCH' }).catch(
        () => {}
      );
    }
    if (notif.targetTab) setActiveTab(notif.targetTab);
    if (notif.taskId) {
      setHighlightedTaskId(notif.taskId);
      setTimeout(() => setHighlightedTaskId(null), 4000);
    }
    setShowNotifPanel(false);
  };

  const handleMarkAllRead = () => {
    notifications.forEach((n) => {
      if (!n.read && n.id && !String(n.id).startsWith('NOTIF-')) {
        apiFetch(`/notifications/${n.id}/read`, { method: 'PATCH' }).catch(
          () => {}
        );
      }
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const activeSafetyAlerts = safetyAlerts.filter((a) => !a.dismissed);
  const activeCount =
    requestedTasks.length + assignedTasks.length + inProgressTasks.length;

  const navItems = [
    { id: 'overview', label: 'Dashboard', icon: '⌂' },
    { id: 'find', label: `Find Tasks (${availableTasks.length})`, icon: '⌕' },
    { id: 'mytasks', label: `My Tasks (${activeCount})`, icon: '▤' },
    { id: 'hours', label: 'Service Hours', icon: '◷' },
    { id: 'notifications', label: 'Notifications', icon: '♧' },
    { id: 'profile', label: 'Profile', icon: '◯' },
  ];

  const tabTitles = {
    overview: 'Dashboard',
    find: 'Find Tasks',
    mytasks: 'My Tasks',
    hours: 'Service Hours',
    notifications: 'Notifications',
    profile: 'Profile',
  };

  const handleQuickSearch = (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    if (val.trim() && activeTab === 'overview') {
      setActiveTab('find');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/users/me', {
        method: 'PATCH',
        body: {
          fullName: volunteerProfile.name,
          phone: volunteerProfile.phone,
          emergencyContact: volunteerProfile.emergencyContact,
        },
      });
      setProfileBackup(null);
      setIsEditingProfile(false);
      showToast('Personal information updated.');
    } catch (err) {
      showToast(err.message || 'Could not update personal information.');
    }
  };

  return (
    <div className="sn-app">
      <div className="senior-shell volunteer-shell">
        <aside className="senior-sidebar">
          <Link className="senior-logo" to="/">
            SilverNest
          </Link>
          <p className="senior-workspace">Volunteer workspace</p>

          <nav
            className="senior-nav"
            aria-label="Volunteer workspace navigation"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={activeTab === item.id ? 'selected' : ''}
                onClick={() => setActiveTab(item.id)}
              >
                <span>{item.icon}</span>
                {item.label}
              </button>
            ))}
          </nav>

          <Link className="senior-logout" to="/" onClick={clearSession}>
            ⇥ &nbsp; Log Out
          </Link>
        </aside>

        <div className="senior-work-area">
          <header className="senior-topbar">
            <label className="senior-search">
              <input
                type="text"
                placeholder="Search SilverNest tasks..."
                aria-label="Search SilverNest tasks"
                value={searchQuery}
                onChange={handleQuickSearch}
              />
              <span>⌕</span>
            </label>

            <div className="senior-account">
              <button
                type="button"
                className="senior-bell"
                aria-label="Open notifications"
                onClick={() => setShowNotifPanel(!showNotifPanel)}
              >
                ♧
                {unreadNotifCount > 0 && <i />}
              </button>
              <span className="senior-avatar">
                {(volunteerProfile.name || 'V').charAt(0).toUpperCase()}
              </span>
              <button
                type="button"
                className="senior-profile"
                onClick={() => setActiveTab('profile')}
              >
                {volunteerProfile.name} ⌄
              </button>
            </div>
          </header>

          {showNotifPanel && (
            <div className="sn-notice-panel">
              <div className="sn-notice-head">
                <strong>Notifications ({unreadNotifCount} unread)</strong>
                <button
                  type="button"
                  onClick={() => setShowNotifPanel(false)}
                  aria-label="Close notifications"
                >
                  ×
                </button>
              </div>
              {notifications.length > 0 ? (
                <>
                  <div className="sn-notice-list">
                    {notifications.slice(0, 5).map((notif) => (
                      <div
                        key={notif.id}
                        className={`sn-notice vol-notice-clickable ${
                          notif.read ? 'read' : 'unread'
                        }`}
                        onClick={() => handleNotificationClick(notif)}
                      >
                        <span className="sn-notice-icon">✦</span>
                        <div>
                          <p>{notif.message}</p>
                          <small>{notif.time} · Click to view</small>
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="sn-text-button"
                    onClick={handleMarkAllRead}
                  >
                    Mark all as read
                  </button>
                </>
              ) : (
                <p className="sn-empty-note">You’re all caught up.</p>
              )}
            </div>
          )}

          <main className="senior-main">
            <div className="senior-page-title">
              <div>
                <h1>{tabTitles[activeTab]}</h1>
                <p>
                  Volunteer workspace ·{' '}
                  {isApproved
                    ? '✓ Vetted & Approved Volunteer'
                    : 'Pending Admin Approval'}{' '}
                  · {volunteerProfile.city}
                </p>
              </div>
            </div>

            {toastMessage && (
              <div className="caregiver-toast" role="status">
                {toastMessage}
              </div>
            )}

            {activeTab === 'overview' && (
              <>
                <div className="senior-greeting">
                  <h2>
                    Good morning,{' '}
                    {(volunteerProfile.name || 'Volunteer').split(' ')[0]}!
                  </h2>
                  <p>Welcome to your SilverNest volunteer dashboard.</p>
                </div>

                <div className="senior-stat-grid">
                  <article>
                    <div>
                      <span className="senior-stat-number">{activeCount}</span>
                      <h3>Active Tasks</h3>
                    </div>
                    <p>
                      {assignedTasks.length} assigned · {inProgressTasks.length}{' '}
                      in progress · {requestedTasks.length} requested
                    </p>
                  </article>

                  <article>
                    <div>
                      <span className="senior-stat-number">
                        {totalApprovedHours}h
                      </span>
                      <h3>Approved Hours</h3>
                    </div>
                    <p>
                      Goal: {volunteerProfile.serviceHoursGoal}h ·{' '}
                      {completedTasks.length} approved tasks
                    </p>
                  </article>

                  <article>
                    <div>
                      <span className="senior-stat-number">
                        {availableTasks.length}
                      </span>
                      <h3>Open Requests</h3>
                    </div>
                    <p>Available in {volunteerProfile.city}</p>
                  </article>
                </div>

                <div className="senior-actions">
                  <button type="button" onClick={() => setActiveTab('find')}>
                    Browse Available Tasks
                  </button>
                  <button type="button" onClick={() => setActiveTab('mytasks')}>
                    Open My Tasks
                  </button>
                </div>

                {activeSafetyAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`senior-alert vol-safety-alert ${alert.severity}`}
                  >
                    <div className="vol-alert-row">
                      <div>
                        <strong>⚠ Safety Alert: {alert.title}</strong>
                        <span>{alert.message}</span>
                      </div>
                      <button
                        type="button"
                        className="sn-button sn-button-light"
                        onClick={() => handleDismissAlert(alert.id)}
                      >
                        Acknowledge
                      </button>
                    </div>
                  </div>
                ))}

                <div className="senior-lower-grid">
                  <section className="senior-box">
                    <div className="senior-box-heading">
                      <h2>Upcoming & Active Tasks</h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('mytasks')}
                      >
                        View All My Tasks
                      </button>
                    </div>

                    {[...inProgressTasks, ...assignedTasks, ...requestedTasks]
                      .length > 0 ? (
                      [...inProgressTasks, ...assignedTasks, ...requestedTasks]
                        .slice(0, 3)
                        .map((task) => (
                          <div className="senior-activity-row" key={task.id}>
                            <div>
                              <strong>{task.title}</strong>
                              <span>
                                {task.seniorName || task.area} · {task.date} (
                                {task.startTime}–{task.endTime}) · {task.status}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveTab('mytasks')}
                            >
                              {task.status === TASK_STATUS.IN_PROGRESS
                                ? 'Complete'
                                : 'Open'}
                            </button>
                          </div>
                        ))
                    ) : (
                      <p className="sn-empty-note">
                        No active tasks right now. Browse available requests to
                        claim one.
                      </p>
                    )}
                  </section>

                  <section className="senior-box">
                    <div className="senior-box-heading">
                      <h2>Recent Notifications</h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('notifications')}
                      >
                        See All
                      </button>
                    </div>

                    {notifications.length > 0 ? (
                      notifications.slice(0, 3).map((notif) => (
                        <div
                          key={notif.id}
                          className="senior-activity-row vol-notif-row"
                          onClick={() => handleNotificationClick(notif)}
                        >
                          <div>
                            <strong>{notif.message}</strong>
                            <span>{notif.time}</span>
                          </div>
                          <button type="button">View</button>
                        </div>
                      ))
                    ) : (
                      <p className="sn-empty-note">No notifications yet.</p>
                    )}
                  </section>
                </div>
              </>
            )}

            {activeTab === 'find' && (
              <section className="senior-box">
                <FindTasks
                  tasks={availableTasks}
                  availableTasks={availableTasks}
                  categories={categories}
                  onClaimTask={handleClaimTask}
                  highlightedTaskId={highlightedTaskId}
                  isApproved={isApproved}
                  externalSearch={searchQuery}
                />
              </section>
            )}

          {activeTab === 'mytasks' && (
              <section className="senior-box">
                <MyTasks
                  tasks={myAllTasks}
                  volunteer={volunteerProfile}
                  requestedTasks={requestedTasks}
                  assignedTasks={assignedTasks}
                  inProgressTasks={inProgressTasks}
                  awaitingReviewTasks={awaitingReviewTasks}
                  completedTasks={completedTasks}
                  onStartTask={handleStartTask}
                  onCompleteTask={handleCompleteTask}
                  highlightedTaskId={highlightedTaskId}
                />
              </section>
            )}

            {activeTab === 'hours' && (
              <section className="senior-box">
                <ServiceHours
                  tasks={myAllTasks}
                  completedTasks={[...completedTasks, ...awaitingReviewTasks]}
                  feedback={feedback}
                  volunteer={volunteerProfile}
                  volunteerProfile={volunteerProfile}
                />
              </section>
            )}

            {activeTab === 'notifications' && (
              <section className="senior-box">
                <div className="senior-box-heading">
                  <h2>Notifications ({unreadNotifCount} unread)</h2>
                  {unreadNotifCount > 0 && (
                    <button type="button" onClick={handleMarkAllRead}>
                      Mark all as read
                    </button>
                  )}
                </div>

                {notifications.length > 0 ? (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className={`senior-notification-row vol-notif-row ${
                        !notif.read ? 'unread' : ''
                      }`}
                      onClick={() => handleNotificationClick(notif)}
                    >
                      <strong>{notif.message}</strong>
                      <span>{notif.time} · Open task →</span>
                    </div>
                  ))
                ) : (
                  <p className="sn-empty-note">You’re all caught up.</p>
                )}
              </section>
            )}

            {activeTab === 'profile' && (
              <section className="senior-box senior-profile-view">
                <div className="senior-profile-summary">
                  <span className="settings-avatar">
                    {(volunteerProfile.name || 'V').charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <h2>{volunteerProfile.name}</h2>
                    <span>
                      Volunteer account · {volunteerProfile.city}
                    </span>
                  </div>
                  <span className="settings-role">Volunteer</span>
                </div>

                {!isEditingProfile ? (
                  <>
                    <h3>Contact information</h3>
                    <dl className="senior-profile-details">
                      <div>
                        <dt>Phone number</dt>
                        <dd>{volunteerProfile.phone || 'Not set'}</dd>
                      </div>
                      <div>
                        <dt>Email address</dt>
                        <dd>{volunteerProfile.email}</dd>
                      </div>
                      <div>
                        <dt>Emergency contact</dt>
                        <dd>{volunteerProfile.emergencyContact || 'Not set'}</dd>
                      </div>
                    </dl>

                    <div className="senior-profile-actions">
                      <button
                        type="button"
                        className="senior-profile-edit"
                        onClick={() => {
                          setProfileBackup({ ...volunteerProfile });
                          setIsEditingProfile(true);
                        }}
                      >
                        Edit personal information
                      </button>
                    </div>
                  </>
                ) : (
                  <form onSubmit={handleSaveProfile}>
                    <h3>Edit personal information</h3>
                    <div className="settings-field-grid">
                      <label className="settings-field">
                        <strong>Full name</strong>
                        <input
                          type="text"
                          value={volunteerProfile.name}
                          onChange={(e) =>
                            setVolunteerProfile({
                              ...volunteerProfile,
                              name: e.target.value,
                            })
                          }
                          required
                        />
                      </label>
                      <label className="settings-field">
                        <strong>Phone number</strong>
                        <input
                          type="tel"
                          value={volunteerProfile.phone}
                          onChange={(e) =>
                            setVolunteerProfile({
                              ...volunteerProfile,
                              phone: e.target.value,
                            })
                          }
                          required
                        />
                      </label>
                      <label className="settings-field">
                        <strong>Email address</strong>
                        <input
                          type="email"
                          value={volunteerProfile.email}
                          readOnly
                        />
                      </label>
                      <label className="settings-field">
                        <strong>Emergency contact</strong>
                        <input
                          type="text"
                          value={volunteerProfile.emergencyContact}
                          onChange={(e) =>
                            setVolunteerProfile({
                              ...volunteerProfile,
                              emergencyContact: e.target.value,
                            })
                          }
                          required
                        />
                      </label>
                    </div>
                    <div className="settings-actions">
                      <button type="submit" className="settings-save">
                        Save Changes
                      </button>
                      <button
                        type="button"
                        className="settings-cancel"
                        onClick={() => {
                          if (profileBackup) {
                            setVolunteerProfile(profileBackup);
                          }
                          setProfileBackup(null);
                          setIsEditingProfile(false);
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

export default VolunteerDashboard;