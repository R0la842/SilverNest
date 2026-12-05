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

const VERIFICATION_LABELS = {
  pending: "Pending review",
  approved: "Verified",
  rejected: "Rejected",
  suspended: "Suspended"
};

const VERIFICATION_VALUES = {
  "Pending review": "pending",
  Verified: "approved",
  Rejected: "rejected",
  Suspended: "suspended"
};

function formatVolunteer(v) {
  let status = "Inactive";

  if (v.accountStatus === "active") {
    if (v.volunteerApprovalStatus === "approved") {
      status = "Active";
    } else if (v.volunteerApprovalStatus === "pending") {
      status = "Pending";
    }
  }

  return {
    id: v.id || v._id,
    name: v.fullName,
    email: v.email,
    phone: v.phone,
    area: v.generalArea,
    verification: VERIFICATION_LABELS[
      v.volunteerApprovalStatus
    ] || "Pending review",
    approvalStatus: v.volunteerApprovalStatus,
    accountStatus: v.accountStatus,
    emailVerified: v.emailVerified,
    hasDocument: v.hasDocument,
    status,
    tasks: v.tasks ?? null,
    rating: v.rating ?? null,
    completion: v.completion ?? null
  };
}

export default function Volunteers() {
  const [list, setList] = useState([]);
  const [q, setQ] = useState("");
  const [ver, setVer] = useState("All");
  const [status, setStatus] = useState("All");
  const [selId, setSelId] = useState(null);
  const [selected, setSelected] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const [toast, say] = useToast();

  // Load volunteers from MongoDB
  useEffect(() => {
    const controller = new AbortController();

    async function loadVolunteers() {
      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams();

        if (q.trim()) {
          params.set("search", q.trim());
        }

        if (ver !== "All") {
          params.set(
            "status",
            VERIFICATION_VALUES[ver]
          );
        }

        const data = await apiRequest(
          `/admin/volunteers?${params.toString()}`,
          "GET",
          undefined,
          controller.signal
        );

        setList(data.map(formatVolunteer));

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

    loadVolunteers();

    return () => controller.abort();

  }, [q, ver, refresh]);

  // Filter account activity status
  const rows = useMemo(() => {
    return list.filter(
      (v) => status === "All" || v.status === status
    );
  }, [list, status]);

  // Keep selected volunteer visible
  useEffect(() => {
    setSelId((previous) =>
      rows.some((v) => v.id === previous)
        ? previous
        : rows[0]?.id || null
    );
  }, [rows]);

  // Load selected volunteer details
  useEffect(() => {
    setSelected(null);
    setDetailError("");

    if (!selId) return;

    const controller = new AbortController();

    async function loadDetails() {
      try {
        const data = await apiRequest(
          `/admin/volunteers/${selId}`,
          "GET",
          undefined,
          controller.signal
        );

        if (!controller.signal.aborted) {
          setSelected(formatVolunteer(data));
        }

      } catch (err) {
        if (!controller.signal.aborted) {
          setDetailError(err.message);
        }
      }
    }

    loadDetails();

    return () => controller.abort();

  }, [selId, refresh]);

  const sel =
    selected?.id === selId ? selected : null;

  // Approve, reject or suspend volunteer
  const decide = async (approvalStatus, message) => {
    if (!sel || saving) return;

    setSaving(true);
    setError("");

    try {
      const data = await apiRequest(
        `/admin/volunteers/${sel.id}/verification`,
        "PATCH",
        {
          volunteerApprovalStatus: approvalStatus
        }
      );

      const updated = formatVolunteer(data);

      setSelected(updated);

      setList((previous) =>
        previous.map((v) =>
          v.id === updated.id ? updated : v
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

  // Download private verification document
  const viewDocument = async () => {
    if (!sel || downloading) return;

    setDownloading(true);
    setError("");

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please log in as an admin.");
      }

      const response = await fetch(
        `${API_URL}/api/admin/volunteers/${sel.id}/document`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (!response.ok) {
        const data = await response.json();

        throw new Error(
          data.message || "Unable to download document."
        );
      }

      const blob = await response.blob();

      const url = URL.createObjectURL(blob);

      const extensions = {
        "application/pdf": "pdf",
        "image/jpeg": "jpg",
        "image/png": "png"
      };

      const extension =
        extensions[blob.type] || "bin";

      const link = document.createElement("a");

      link.href = url;
      link.download =
        `verification-${sel.id}.${extension}`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      say("Verification document downloaded");

    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  };

  const dash = (x, suffix = "") =>
    x == null ? "-" : `${x}${suffix}`;

  return (
    <AdminLayout>
      <main className="ad-content">
        <div className="sn-page">

          <h1>Volunteers</h1>

          <Toolbar
            search={q}
            onSearch={(value) =>
              setQ(value.slice(0, 50))
            }
            placeholder="Search volunteer name or email"
            filters={[
              {
                label: "Verification",
                value: ver,
                onChange: setVer,
                options: [
                  "Verified",
                  "Pending review",
                  "Rejected",
                  "Suspended"
                ]
              },
              {
                label: "Status",
                value: status,
                onChange: setStatus,
                options: [
                  "Active",
                  "Pending",
                  "Inactive"
                ]
              }
            ]}
          />

          {error && (
            <p
              role="alert"
              style={{ color: "#b91c1c" }}
            >
              {error}
            </p>
          )}

          {loading && <p>Loading volunteers...</p>}

          <div className="sn-card sn-tablewrap">

            <table className="sn-table">

              <thead>
                <tr>
                  <th>Volunteer ID</th>
                  <th>Name</th>
                  <th>Verification</th>
                  <th>Tasks done</th>
                  <th>Rating</th>
                  <th>Completion</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>

                {!loading && rows.map((v) => (
                  <tr
                    key={v.id}
                    {...rowProps(
                      v.id === selId,
                      () => {
                        if (!saving && !downloading) {
                          setSelId(v.id);
                        }
                      }
                    )}
                  >

                    <td>{v.id}</td>

                    <td>{v.name}</td>

                    <td>
                      <Badge>{v.verification}</Badge>
                    </td>

                    <td>{dash(v.tasks)}</td>

                    <td>{dash(v.rating, " / 5")}</td>

                    <td>{dash(v.completion, "%")}</td>

                    <td>
                      <Badge>{v.status}</Badge>
                    </td>

                  </tr>
                ))}

                {!loading && !error && !rows.length && (
                  <tr>
                    <td
                      className="sn-empty"
                      colSpan={7}
                    >
                      No volunteers match.
                      Clear the search or filters.
                    </td>
                  </tr>
                )}

              </tbody>

            </table>

            <p className="sn-muted">
              Showing {rows.length} of {list.length} volunteers
            </p>

          </div>

          {detailError && (
            <p
              role="alert"
              style={{ color: "#b91c1c" }}
            >
              {detailError}
            </p>
          )}

          {sel && !loading && (

            <section className="sn-card">

              <h3>
                {sel.verification === "Pending review"
                  ? "Pending application"
                  : "Volunteer profile"}
                : {sel.name}{" "}
                <Badge>{sel.verification}</Badge>
              </h3>

              <dl className="sn-dl">

                <div>
                  <dt>Email</dt>
                  <dd>{sel.email}</dd>
                </div>

                <div>
                  <dt>Phone</dt>
                  <dd>
                    {sel.phone || "Not provided"}
                  </dd>
                </div>

                <div>
                  <dt>Neighborhood</dt>
                  <dd>
                    {sel.area || "Not provided"}
                  </dd>
                </div>

                <div>
                  <dt>Email verification</dt>
                  <dd>
                    {sel.emailVerified
                      ? "Verified"
                      : "Not verified"}
                  </dd>
                </div>

                <div>
                  <dt>Verification document</dt>
                  <dd>
                    {sel.hasDocument
                      ? "Uploaded"
                      : "Not uploaded"}
                  </dd>
                </div>

              </dl>

              <div className="sn-actions">

                {sel.approvalStatus !== "approved" && (
                  <button
                    className="sn-btn"
                    disabled={
                      saving ||
                      downloading ||
                      !sel.hasDocument ||
                      !sel.emailVerified
                    }
                    onClick={() =>
                      decide(
                        "approved",
                        `${sel.name} approved`
                      )
                    }
                  >
                    Approve Application
                  </button>
                )}

                {sel.approvalStatus === "pending" && (
                  <button
                    className="sn-btn ghost danger"
                    disabled={saving || downloading}
                    onClick={() =>
                      decide(
                        "rejected",
                        `${sel.name}'s application was rejected`
                      )
                    }
                  >
                    Reject Application
                  </button>
                )}

                {sel.approvalStatus === "approved" && (
                  <button
                    className="sn-btn ghost danger"
                    disabled={saving || downloading}
                    onClick={() =>
                      decide(
                        "suspended",
                        `${sel.name} suspended`
                      )
                    }
                  >
                    Suspend Volunteer
                  </button>
                )}

                {(sel.approvalStatus === "rejected" ||
                  sel.approvalStatus === "suspended") && (
                    <button
                      className="sn-btn ghost"
                      disabled={saving || downloading}
                      onClick={() =>
                        decide(
                          "pending",
                          "Application returned to pending review"
                        )
                      }
                    >
                      Return to Pending
                    </button>
                  )}

                <button
                  className="sn-btn ghost"
                  disabled={
                    saving ||
                    downloading ||
                    !sel.hasDocument
                  }
                  onClick={viewDocument}
                >
                  {downloading
                    ? "Downloading..."
                    : "View verification documents"}
                </button>

              </div>

              {!sel.hasDocument && (
                <p className="sn-muted">
                  No verification document has been uploaded.
                </p>
              )}

              {!sel.emailVerified && (
                <p className="sn-muted">
                  Email verification is required before approval.
                </p>
              )}

              {saving && <p>Saving changes...</p>}

            </section>
          )}

          {toast}

        </div>
      </main>
    </AdminLayout>
  );
}
