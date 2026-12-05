import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Toolbar,
  rowProps,
  useToast
} from "../../components/admin/ui.jsx";
import AdminLayout from "../../components/admin/AdminLayout.jsx";

const API_URL =
  import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, "") || "http://localhost:5000";

const STATUS_LABELS = {
  open: "Open",
  "in-review": "In review",
  resolved: "Resolved",
  dismissed: "Dismissed"
};

const PRIORITY_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High"
};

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
    throw new Error(data.message || "Request failed");
  }

  return data;
}

function formatIssue(issue) {
  return {
    id: issue._id || issue.id,
    title: issue.description,
    detail: issue.description,
    reporter: issue.reportedBy?.fullName || "Unknown",
    reportedUser: issue.reportedUser?.fullName || "Not specified",
    requestId: issue.task?._id || issue.task || null,
    priority: PRIORITY_LABELS[issue.priority],
    priorityValue: issue.priority,
    status: STATUS_LABELS[issue.status],
    statusValue: issue.status,
    date: new Date(issue.createdAt).toLocaleString(),
    notes: issue.notes || []
  };
}

export default function ReportedIssues() {
  const [list, setList] = useState([]);
  const [q, setQ] = useState("");
  const [priority, setPriority] = useState("All");
  const [status, setStatus] = useState("All");
  const [selId, setSelId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const [toast, say] = useToast();

  // Load reported issues
  useEffect(() => {
    const controller = new AbortController();

    async function loadIssues() {
      setLoading(true);
      setError("");

      try {
        const data = await apiRequest(
          "/admin/issues",
          "GET",
          undefined,
          controller.signal
        );

        if (!controller.signal.aborted) {
          setList(data.map(formatIssue));
        }

      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message);
          setList([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadIssues();

    return () => controller.abort();

  }, [refresh]);

  // Search and filter issues
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();

    return list.filter((i) =>
      (priority === "All" || i.priority === priority) &&
      (status === "All" || i.status === status) &&
      `${i.id} ${i.title} ${i.reporter} ${i.requestId || ""}`
        .toLowerCase()
        .includes(t)
    );

  }, [list, q, priority, status]);

  // Keep selected issue visible
  useEffect(() => {
    setSelId((previous) =>
      rows.some((i) => i.id === previous)
        ? previous
        : rows[0]?.id || null
    );
  }, [rows]);

  // Load selected issue details
  useEffect(() => {
    setSelected(null);

    if (!selId) return;

    const controller = new AbortController();

    async function loadDetails() {
      try {
        const data = await apiRequest(
          `/admin/issues/${selId}`,
          "GET",
          undefined,
          controller.signal
        );

        if (!controller.signal.aborted) {
          setSelected(formatIssue(data));
        }

      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message);
        }
      }
    }

    loadDetails();

    return () => controller.abort();

  }, [selId, refresh]);

  useEffect(() => {
    setDraft("");
  }, [selId]);

  const sel =
    selected?.id === selId ? selected : null;

  const unresolved = list.filter(
    (i) => !["resolved", "dismissed"].includes(i.statusValue)
  ).length;

  const highPriority = list.filter(
    (i) =>
      i.priorityValue === "high" &&
      !["resolved", "dismissed"].includes(i.statusValue)
  ).length;

  // Update issue status or priority
  const patch = async (updates, message) => {
    if (!sel || saving) return;

    setSaving(true);
    setError("");

    try {
      const data = await apiRequest(
        `/admin/issues/${sel.id}`,
        "PATCH",
        updates
      );

      const updated = formatIssue(data);

      setSelected(updated);

      setList((previous) =>
        previous.map((i) =>
          i.id === updated.id ? updated : i
        )
      );

      setRefresh((r) => r + 1);

      say(message);

    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Add internal admin note
  const addNote = async () => {
    if (!sel || !draft.trim() || saving) return;

    setSaving(true);
    setError("");

    try {
      const data = await apiRequest(
        `/admin/issues/${sel.id}/notes`,
        "POST",
        {
          text: draft.trim()
        }
      );

      const updated = formatIssue(data);

      setSelected(updated);

      setList((previous) =>
        previous.map((i) =>
          i.id === updated.id ? updated : i
        )
      );

      setDraft("");

      say("Note added successfully");

    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout>
      <main className="ad-content">
        <div className="sn-page">

          <h1>Reported Issues</h1>

          <p className="sn-muted">
            {unresolved} unresolved, {highPriority} high priority
          </p>

          <Toolbar
            search={q}
            onSearch={(value) => setQ(value.slice(0, 50))}
            placeholder="Search issue, reporter or request"
            filters={[
              {
                label: "Priority",
                value: priority,
                onChange: setPriority,
                options: ["High", "Medium", "Low"]
              },
              {
                label: "Status",
                value: status,
                onChange: setStatus,
                options: [
                  "Open",
                  "In review",
                  "Resolved",
                  "Dismissed"
                ]
              }
            ]}
          />

          {error && (
            <p role="alert" style={{ color: "#b91c1c" }}>
              {error}
            </p>
          )}

          {loading && <p>Loading reported issues...</p>}

          <div className="sn-card sn-tablewrap">

            <table className="sn-table">

              <thead>
                <tr>
                  <th>Issue ID</th>
                  <th>Issue</th>
                  <th>Reported by</th>
                  <th>Request</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Reported</th>
                </tr>
              </thead>

              <tbody>

                {!loading && rows.map((i) => (
                  <tr
                    key={i.id}
                    {...rowProps(
                      i.id === selId,
                      () => {
                        if (!saving) setSelId(i.id);
                      }
                    )}
                  >

                    <td>#{i.id.slice(-6)}</td>

                    <td>{i.title}</td>

                    <td>{i.reporter}</td>

                    <td>
                      {i.requestId
                        ? `#${i.requestId}`
                        : "-"}
                    </td>

                    <td>
                      <Badge>{i.priority}</Badge>
                    </td>

                    <td>
                      <Badge>{i.status}</Badge>
                    </td>

                    <td>{i.date}</td>

                  </tr>
                ))}

                {!loading && !error && !rows.length && (
                  <tr>
                    <td className="sn-empty" colSpan={7}>
                      No issues match. Clear the search or filters.
                    </td>
                  </tr>
                )}

              </tbody>

            </table>

          </div>

          {sel && !loading && (

            <div className="sn-split">

              <section className="sn-card">

                <h3>
                  Issue details: #{sel.id.slice(-6)}{" "}
                  <Badge>{sel.status}</Badge>
                </h3>

                <dl className="sn-dl">

                  <div>
                    <dt>Reported by</dt>
                    <dd>{sel.reporter}</dd>
                  </div>

                  <div>
                    <dt>Reported user</dt>
                    <dd>{sel.reportedUser}</dd>
                  </div>

                  <div>
                    <dt>Linked request</dt>
                    <dd>{sel.requestId || "Not linked"}</dd>
                  </div>

                  <div>
                    <dt>Priority</dt>
                    <dd>
                      <Badge>{sel.priority}</Badge>
                    </dd>
                  </div>

                  <div>
                    <dt>Description</dt>
                    <dd>{sel.detail}</dd>
                  </div>

                  <div>
                    <dt>Change priority</dt>
                    <dd>
                      <select
                        className="sn-input"
                        value={sel.priorityValue}
                        disabled={saving}
                        onChange={(e) =>
                          patch(
                            { priority: e.target.value },
                            "Priority updated"
                          )
                        }
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </dd>
                  </div>

                </dl>

                <div className="sn-actions">

                  <button
                    className="sn-btn"
                    disabled={
                      saving ||
                      sel.statusValue !== "open"
                    }
                    onClick={() =>
                      patch(
                        { status: "in-review" },
                        "Issue is now under review"
                      )
                    }
                  >
                    Start Review
                  </button>

                  <button
                    className="sn-btn"
                    disabled={
                      saving ||
                      ["resolved", "dismissed"].includes(
                        sel.statusValue
                      )
                    }
                    onClick={() =>
                      patch(
                        { status: "resolved" },
                        "Issue resolved successfully"
                      )
                    }
                  >
                    Resolve Issue
                  </button>

                  <button
                    className="sn-btn ghost danger"
                    disabled={
                      saving ||
                      ["resolved", "dismissed"].includes(
                        sel.statusValue
                      ) ||
                      (
                        sel.priorityValue === "high" &&
                        sel.statusValue === "in-review"
                      )
                    }
                    onClick={() =>
                      patch(
                        {
                          status: "in-review",
                          priority: "high"
                        },
                        "Issue moved to high-priority review"
                      )
                    }
                  >
                    Escalate Issue
                  </button>

                  <button
                    className="sn-btn ghost danger"
                    disabled={
                      saving ||
                      ["resolved", "dismissed"].includes(
                        sel.statusValue
                      )
                    }
                    onClick={() =>
                      patch(
                        { status: "dismissed" },
                        "Issue dismissed"
                      )
                    }
                  >
                    Dismiss Issue
                  </button>

                  {["resolved", "dismissed"].includes(
                    sel.statusValue
                  ) && (
                    <button
                      className="sn-btn ghost"
                      disabled={saving}
                      onClick={() =>
                        patch(
                          { status: "open" },
                          "Issue reopened"
                        )
                      }
                    >
                      Reopen Issue
                    </button>
                  )}

                </div>

              </section>

              <section className="sn-card">

                <h3>Internal notes</h3>

                <ul className="sn-notes">

                  {sel.notes.map((n, k) => (
                    <li key={n._id || k}>
                      {n.text}
                      <br />
                      <small>
                        {n.addedBy?.fullName || "Admin"}
                        {" — "}
                        {new Date(n.createdAt).toLocaleString()}
                      </small>
                    </li>
                  ))}

                  {!sel.notes.length && (
                    <li>
                      No notes yet. Add an update for the
                      admin team below.
                    </li>
                  )}

                </ul>

                <textarea
                  className="sn-input"
                  rows={2}
                  maxLength={1000}
                  disabled={saving}
                  aria-label="Write an update for the admin team"
                  placeholder="Write an update for the admin team"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />

                <p className="sn-muted">
                  {draft.length}/1000
                </p>

                <div className="sn-actions">

                  <button
                    className="sn-btn ghost"
                    disabled={!draft.trim() || saving}
                    onClick={addNote}
                  >
                    Add Note
                  </button>

                </div>

              </section>

            </div>
          )}

          {saving && <p>Saving changes...</p>}

          {toast}

        </div>
      </main>
    </AdminLayout>
  );
}
