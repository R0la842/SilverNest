import { useEffect, useState } from "react";
import {
  Badge,
  Modal,
  Toolbar,
  rowProps,
  useToast
} from "../../components/admin/ui.jsx";
import AdminLayout from "../../components/admin/AdminLayout.jsx";

const API_URL =
  import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, "") || "http://localhost:5000";

async function apiRequest(path, method = "GET", body, signal) {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please log in as an admin.");
  }

  const response = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    ...(body !== undefined && {
      body: JSON.stringify(body)
    }),
    signal
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

function capitalize(value) {
  return value
    ? value.charAt(0).toUpperCase() + value.slice(1)
    : "";
}

function formatUser(user) {
  return {
    id: user.id || user._id,
    name: user.fullName,
    email: user.email,
    role: capitalize(user.role),
    status: capitalize(user.accountStatus),
    phone: user.phone || "",
    area: user.generalArea || "",
    joined: user.createdAt
      ? new Date(user.createdAt).toLocaleDateString()
      : "-"
  };
}

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("All");
  const [status, setStatus] = useState("All");
  const [selId, setSelId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [modal, setModal] = useState(null);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    area: ""
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [toast, say] = useToast();

  // Load users with search and filters
  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams();

        if (q.trim()) {
          params.set("search", q.trim());
        }

        if (role !== "All") {
          params.set("role", role.toLowerCase());
        }

        if (status !== "All") {
          params.set("status", status.toLowerCase());
        }

        const data = await apiRequest(
          `/admin/users?${params.toString()}`,
          "GET",
          undefined,
          controller.signal
        );

        const list = data.map(formatUser);

        setUsers(list);

        setSelId((previous) =>
          list.some((u) => u.id === previous)
            ? previous
            : list[0]?.id || null
        );

      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message);
          setUsers([]);
          setSelId(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadUsers();

    return () => controller.abort();
  }, [q, role, status, refresh]);

  // Load selected user details
  useEffect(() => {
    setSelected(null);
    setDetailError("");

    if (!selId) return;

    const controller = new AbortController();

    async function loadDetails() {
      try {
        const data = await apiRequest(
          `/admin/users/${selId}`,
          "GET",
          undefined,
          controller.signal
        );

        setSelected(formatUser(data));

      } catch (err) {
        if (!controller.signal.aborted) {
          setDetailError(err.message);
        }
      }
    }

    loadDetails();

    return () => controller.abort();
  }, [selId, refresh]);

  const sel = selected?.id === selId ? selected : null;

  // Update account status
  const setAccount = async (newStatus) => {
    if (!sel || saving) return;

    setSaving(true);
    setError("");

    try {
      const data = await apiRequest(
        `/admin/users/${sel.id}/status`,
        "PATCH",
        {
          accountStatus: newStatus.toLowerCase()
        }
      );

      setSelected(formatUser(data));
      setModal(null);
      setRefresh((r) => r + 1);

      say(
        `${sel.name}'s account is now ${newStatus.toLowerCase()}`
      );

    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Open edit form
  const openEdit = () => {
    if (!sel) return;

    setForm({
      name: sel.name,
      phone: sel.phone,
      area: sel.area
    });

    setError("");
    setModal("edit");
  };

  // Save user information
  const saveEdit = async (e) => {
    e.preventDefault();

    if (!sel || saving) return;

    setSaving(true);
    setError("");

    try {
      const data = await apiRequest(
        `/admin/users/${sel.id}`,
        "PATCH",
        {
          fullName: form.name.trim(),
          phone: form.phone.trim(),
          generalArea: form.area.trim()
        }
      );

      setSelected(formatUser(data));
      setModal(null);
      setRefresh((r) => r + 1);

      say("Account updated");

    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const closeModal = () => {
    if (!saving) {
      setModal(null);
      setError("");
    }
  };

  return (
    <AdminLayout>
      <main className="ad-content">
        <div className="sn-page">

          <h1>User Management</h1>

          <Toolbar
            search={q}
            onSearch={(value) => setQ(value.slice(0, 50))}
            placeholder="Search name or email"
            filters={[
              {
                label: "Role",
                value: role,
                onChange: setRole,
                options: [
                  "Senior",
                  "Caregiver",
                  "Volunteer",
                  "Admin"
                ]
              },
              {
                label: "Status",
                value: status,
                onChange: setStatus,
                options: [
                  "Active",
                  "Blocked",
                  "Deactivated"
                ]
              }
            ]}
          />

          {error && (
            <p role="alert" style={{ color: "#b91c1c" }}>
              {error}
            </p>
          )}

          {loading && <p>Loading users...</p>}

          <div className="sn-card sn-tablewrap">

            <table className="sn-table">

              <thead>
                <tr>
                  <th>User ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                </tr>
              </thead>

              <tbody>

                {!loading && users.map((u) => (
                  <tr
                    key={u.id}
                    {...rowProps(
                      u.id === selId,
                      () => {
                        if (!saving && !modal) {
                          setSelId(u.id);
                        }
                      }
                    )}
                  >
                    <td>{u.id}</td>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td>{u.role}</td>
                    <td><Badge>{u.status}</Badge></td>
                    <td>{u.joined}</td>
                  </tr>
                ))}

                {!loading && !error && !users.length && (
                  <tr>
                    <td className="sn-empty" colSpan={6}>
                      No accounts match.
                      Clear the search or filters.
                    </td>
                  </tr>
                )}

              </tbody>

            </table>

            <p className="sn-muted">
              Showing {users.length} accounts
            </p>

          </div>

          {detailError && (
            <p role="alert" style={{ color: "#b91c1c" }}>
              {detailError}
            </p>
          )}

          {sel && !loading && (
            <section className="sn-card">

              <h3>
                Account details: {sel.name}{" "}
                <Badge>{sel.status}</Badge>
              </h3>

              <dl className="sn-dl">

                <div>
                  <dt>User ID / Role</dt>
                  <dd>{sel.id}, {sel.role}</dd>
                </div>

                <div>
                  <dt>Contact</dt>
                  <dd>
                    {sel.email}
                    <br />
                    {sel.phone || "Not provided"}
                  </dd>
                </div>

                <div>
                  <dt>Neighborhood</dt>
                  <dd>{sel.area || "Not provided"}</dd>
                </div>

              </dl>

              <div className="sn-actions">

                <button
                  className="sn-btn"
                  disabled={saving}
                  onClick={openEdit}
                >
                  Edit Account
                </button>

                {sel.role !== "Admin" && (
                  <>

                    {sel.status === "Blocked" ? (
                      <button
                        className="sn-btn ghost"
                        disabled={saving}
                        onClick={() => setAccount("Active")}
                      >
                        Unblock Account
                      </button>
                    ) : (
                      <button
                        className="sn-btn ghost danger"
                        disabled={saving}
                        onClick={() => setModal("Blocked")}
                      >
                        Block Account
                      </button>
                    )}

                    {sel.status === "Deactivated" ? (
                      <button
                        className="sn-btn ghost"
                        disabled={saving}
                        onClick={() => setAccount("Active")}
                      >
                        Reactivate Account
                      </button>
                    ) : (
                      <button
                        className="sn-btn ghost danger"
                        disabled={saving}
                        onClick={() =>
                          setModal("Deactivated")
                        }
                      >
                        Deactivate Account
                      </button>
                    )}

                  </>
                )}

              </div>

              <p className="sn-muted">
                Changes are saved to the database.
              </p>

            </section>
          )}

          {modal === "edit" && sel && (

            <Modal
              title="Edit account"
              onClose={closeModal}
              actions={
                <>
                  <button
                    className="sn-btn ghost"
                    disabled={saving}
                    onClick={closeModal}
                  >
                    Cancel
                  </button>

                  <button
                    className="sn-btn"
                    type="submit"
                    form="edit-account"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save changes"}
                  </button>
                </>
              }
            >

              <form id="edit-account" onSubmit={saveEdit}>

                {error && (
                  <p role="alert" style={{ color: "#b91c1c" }}>
                    {error}
                  </p>
                )}

                <label className="sn-field">
                  Full name

                  <input
                    className="sn-input"
                    required
                    value={form.name}
                    disabled={saving}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        name: e.target.value
                      })
                    }
                  />

                </label>

                <label className="sn-field">
                  Email

                  <input
                    className="sn-input"
                    type="email"
                    value={sel.email}
                    readOnly
                  />

                </label>

                <label className="sn-field">
                  Phone

                  <input
                    className="sn-input"
                    type="tel"
                    value={form.phone}
                    disabled={saving}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        phone: e.target.value
                      })
                    }
                  />

                </label>

                <label className="sn-field">
                  Neighborhood

                  <input
                    className="sn-input"
                    value={form.area}
                    disabled={saving}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        area: e.target.value
                      })
                    }
                  />

                </label>

              </form>

            </Modal>
          )}

          {(modal === "Blocked" ||
            modal === "Deactivated") && sel && (

            <Modal
              title={`${
                modal === "Blocked" ? "Block" : "Deactivate"
              } ${sel.name}?`}
              onClose={closeModal}
              actions={
                <>

                  <button
                    className="sn-btn ghost"
                    disabled={saving}
                    onClick={closeModal}
                  >
                    Cancel
                  </button>

                  <button
                    className="sn-btn danger"
                    disabled={saving}
                    onClick={() => setAccount(modal)}
                  >
                    {modal === "Blocked"
                      ? "Block Account"
                      : "Deactivate Account"}
                  </button>

                </>
              }
            >

              {error && (
                <p role="alert" style={{ color: "#b91c1c" }}>
                  {error}
                </p>
              )}

              <p>You can undo this later from this page.</p>

            </Modal>
          )}

          {toast}

        </div>
      </main>
    </AdminLayout>
  );
}