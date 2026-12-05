import { useState, useEffect, useCallback } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import '../../pages/admin/admin.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const links = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/volunteers', label: 'Volunteers' },
  { to: '/admin/requests', label: 'Requests' },
  { to: '/admin/issues', label: 'Reported Issues' },
  { to: '/admin/statistics', label: 'Statistics' },
  { to: '/admin/settings', label: 'Settings' },
];

export default function AdminLayout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [bellOpen, setBellOpen] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState('');

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead
  ).length;

  const fetchNotifications = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');

      if (!token) {
        setNotifications([]);
        setNotificationError('Please log in again.');
        return;
      }

      const response = await fetch(
        `${API_URL}/api/notifications`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error('Unable to load notifications');
      }

      const data = await response.json();

      setNotifications(data.notifications || []);
      setNotificationError('');
    } catch (error) {
      setNotificationError(error.message);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();

    const interval = setInterval(
      fetchNotifications,
      10000
    );

    return () => clearInterval(interval);
  }, [fetchNotifications]);

  async function markAsRead(notificationId) {
    try {
      const token = localStorage.getItem('token');

      const response = await fetch(
        `${API_URL}/api/notifications/${notificationId}/read`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error('Unable to update notification');
      }

      setNotifications((previous) =>
        previous.map((notification) =>
          notification._id === notificationId
            ? { ...notification, isRead: true }
            : notification
        )
      );

      setNotificationError('');
    } catch (error) {
      setNotificationError(error.message);
    }
  }

  function handleBellClick() {
    if (!bellOpen) {
      fetchNotifications();
    }

    setBellOpen(!bellOpen);
  }

  function handleSearch(event) {
    event.preventDefault();

    const term = search.trim().slice(0, 50);

    navigate(
      term
        ? `/admin/requests?search=${encodeURIComponent(term)}`
        : '/admin/requests'
    );
  }

  return (
    <div className="ad-shell">
      <button
        type="button"
        className="ad-menu-btn"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
      >
        ☰ Menu
      </button>

      <aside className={`ad-sidebar ${menuOpen ? 'open' : ''}`}>
        <Link to="/admin" className="ad-brand">
          SilverNest
        </Link>

        <p className="ad-workspace">Admin Portal</p>

        <nav className="ad-nav" aria-label="Admin navigation">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                'ad-link' + (isActive ? ' active' : '')
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <Link to="/login" className="ad-link ad-logout">
          Log Out
        </Link>
      </aside>

      <div className="ad-main">
        <header className="ad-topbar">
          <form
            onSubmit={handleSearch}
            className="ad-search"
            role="search"
          >
            <label
              htmlFor="ad-search"
              className="ad-sr-only"
            >
              Search requests
            </label>

            <input
              id="ad-search"
              type="search"
              maxLength={50}
              placeholder="Search requests…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </form>

          <div className="ad-bell-wrap">
            <button
              type="button"
              className="ad-bell"
              aria-label={`Notifications: ${unreadCount} unread`}
              aria-expanded={bellOpen}
              onClick={handleBellClick}
            >
              🔔

              {unreadCount > 0 && (
                <span className="ad-bell-count">
                  {unreadCount}
                </span>
              )}
            </button>

            {bellOpen && (
              <ul className="ad-bell-list">

                {notificationError && (
                  <li>{notificationError}</li>
                )}

                {!notificationError &&
                  notifications.length === 0 && (
                    <li>No notifications yet.</li>
                  )}

                {notifications.map((notification) => (
                  <li
                    key={notification._id}
                    style={{
                      backgroundColor: notification.isRead
                        ? 'transparent'
                        : '#f0f5f1',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!notification.isRead) {
                          markAsRead(notification._id);
                        }
                      }}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        color: 'inherit',
                        padding: '4px',
                      }}
                    >
                      <strong>
                        {notification.title}
                      </strong>

                      <p style={{ margin: '5px 0' }}>
                        {notification.message}
                      </p>

                      <small style={{ color: '#777' }}>
                        {new Date(
                          notification.createdAt
                        ).toLocaleString()}
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="ad-user">
            <span className="ad-avatar" aria-hidden="true">
              A
            </span>

            <span>
              <strong>Admin User</strong>
              <small>Administrator</small>
            </span>
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}