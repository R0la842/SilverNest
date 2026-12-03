import { useState, useEffect } from "react";
import { Switch, useToast } from "../../components/admin/ui.jsx";
import AdminLayout from "../../components/admin/AdminLayout.jsx";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const NOTIFICATIONS = [
  {
    key: "newAssistanceRequests",
    label: "New assistance requests",
    hint: "Notify me when a senior or caregiver requests help."
  },
  {
    key: "volunteerApplications",
    label: "Volunteer applications",
    hint: "Alert me when an application needs verification."
  },
  {
    key: "reportedIssues",
    label: "Reported issues",
    hint: "Receive alerts for new concerns and escalations."
  },
  {
    key: "requestStatusUpdates",
    label: "Request status updates",
    hint: "Get updates when a request is completed or cancelled."
  },
  {
    key: "weeklyEmailSummary",
    label: "Weekly email summary",
    hint: "Get a Monday report of neighborhood activity."
  }
];

async function apiRequest(path, method = "GET", body) {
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
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

export default function Settings() {
  const [saved, setSaved] = useState({
    categories: [],
    notify: []
  });

  const [draft, setDraft] = useState({
    categories: [],
    notify: []
  });

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, say] = useToast();

  const dirty =
    JSON.stringify(saved) !== JSON.stringify(draft);

  // Load categories and notification preferences
  async function loadSettings() {
    const [categories, settings] = await Promise.all([
      apiRequest("/admin/categories"),
      apiRequest("/admin/settings")
    ]);

    const data = {
      categories: categories.map((c) => ({
        id: c._id,
        name: c.name,
        description: c.description,
        on: c.isActive
      })),

      notify: NOTIFICATIONS.map((n) => ({
        ...n,
        on: settings[n.key] === true
      }))
    };

    setSaved(data);
    setDraft(data);
  }

  useEffect(() => {
    async function load() {
      try {
        await loadSettings();
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  // Toggle category
  const toggleCat = (id, on) => {
    setDraft((d) => ({
      ...d,
      categories: d.categories.map((c) =>
        c.id === id ? { ...c, on } : c
      )
    }));
  };

  // Remove category from draft
  const removeCat = (id) => {
    setDraft((d) => ({
      ...d,
      categories: d.categories.filter((c) => c.id !== id)
    }));
  };

  // Toggle notification preference
  const toggleNote = (key, on) => {
    setDraft((d) => ({
      ...d,
      notify: d.notify.map((n) =>
        n.key === key ? { ...n, on } : n
      )
    }));
  };

  // Add category to draft
  const addCat = (e) => {
    e.preventDefault();

    const n = name.trim();
    const desc = description.trim();

    if (!n || !desc) {
      return setError("Enter a category name and description.");
    }

    const slug = n.toLowerCase().replace(/\s+/g, "-");

    const supportedCategories = [
      "grocery-pickup",
      "pharmacy-pickup",
      "light-chores",
      "accompanied-walks"
    ];

    if (!supportedCategories.includes(slug)) {
      return setError("Unsupported category.");
    }

    if (
      draft.categories.some(
        (c) => c.name.toLowerCase() === n.toLowerCase()
      ) ||
      saved.categories.some(
        (c) => c.name.toLowerCase() === n.toLowerCase()
      )
    ) {
      return setError("That category already exists.");
    }

    setDraft((d) => ({
      ...d,
      categories: [
        ...d.categories,
        {
          id: crypto.randomUUID(),
          name: n,
          description: desc,
          on: true,
          isNew: true
        }
      ]
    }));

    setName("");
    setDescription("");
    setError("");
  };

  // Save changes to MongoDB through backend APIs
  const save = async () => {
    setSaving(true);
    setError("");

    try {
      // Save notification preferences
      const preferences = Object.fromEntries(
        draft.notify.map((n) => [n.key, n.on])
      );

      await apiRequest(
        "/admin/settings",
        "PUT",
        preferences
      );

      // Add new categories
      for (const category of draft.categories) {
        if (category.isNew) {
          const created = await apiRequest(
            "/admin/categories",
            "POST",
            {
              name: category.name,
              description: category.description
            }
          );

          if (!category.on) {
            await apiRequest(
              `/admin/categories/${created._id}`,
              "PATCH",
              { isActive: false }
            );
          }
        }
      }

      // Update existing categories
      for (const category of draft.categories) {
        if (category.isNew) continue;

        const old = saved.categories.find(
          (c) => c.id === category.id
        );

        if (old && old.on !== category.on) {
          await apiRequest(
            `/admin/categories/${category.id}`,
            "PATCH",
            { isActive: category.on }
          );
        }
      }

      // Remove categories using soft delete
      for (const category of saved.categories) {
        const exists = draft.categories.some(
          (c) => c.id === category.id
        );

        if (!exists) {
          await apiRequest(
            `/admin/categories/${category.id}`,
            "DELETE"
          );
        }
      }

      await loadSettings();

      say("Settings saved");

    } catch (err) {
      setError(err.message);

      // Reload because some requests may have succeeded
      try {
        await loadSettings();
      } catch {
        // Keep the original error message
      }

    } finally {
      setSaving(false);
    }
  };

  // Cancel unsaved changes
  const cancel = () => {
    setDraft(saved);
    setName("");
    setDescription("");
    setError("");
  };

  return (
    <AdminLayout>
      <main className="ad-content">
        <div className="sn-page">

          <h1>Settings</h1>

          {loading && <p>Loading settings...</p>}

          {error && (
            <p
              role="alert"
              style={{ color: "#b91c1c" }}
            >
              {error}
            </p>
          )}

          {!loading && (
            <>
              <div className="sn-split">

                <section className="sn-card">

                  <h3>Assistance request categories</h3>

                  <p className="sn-muted">
                    Choose which kinds of help seniors
                    can request.
                  </p>

                  {draft.categories.map((c) => (
                    <div className="sn-setting" key={c.id}>

                      <span>{c.name}</span>

                      <span className="sn-row">

                        <Switch
                          checked={c.on}
                          onChange={(v) => {
                            if (!saving) toggleCat(c.id, v);
                          }}
                          label={`Enable ${c.name}`}
                        />

                        <button
                          className="sn-link"
                          disabled={saving}
                          onClick={() => removeCat(c.id)}
                          aria-label={`Remove ${c.name}`}
                        >
                          Remove
                        </button>

                      </span>
                    </div>
                  ))}

                  <form
                    className="sn-toolbar"
                    onSubmit={addCat}
                    style={{
                      marginTop: 12,
                      flexWrap: "wrap"
                    }}
                  >

                    <input
                      className="sn-input"
                      placeholder="New category name"
                      aria-label="New category name"
                      value={name}
                      disabled={saving}
                      onChange={(e) => setName(e.target.value)}
                    />

                    <input
                      className="sn-input"
                      placeholder="Category description"
                      aria-label="Category description"
                      value={description}
                      disabled={saving}
                      onChange={(e) =>
                        setDescription(e.target.value)
                      }
                    />

                    <button
                      className="sn-btn ghost"
                      type="submit"
                      disabled={saving}
                    >
                      Add Category
                    </button>

                  </form>

                </section>

                <section className="sn-card">

                  <h3>Notification preferences</h3>

                  {draft.notify.map((n) => (
                    <div className="sn-setting" key={n.key}>

                      <div>
                        <strong>{n.label}</strong>
                        <p>{n.hint}</p>
                      </div>

                      <Switch
                        checked={n.on}
                        onChange={(v) => {
                          if (!saving) toggleNote(n.key, v);
                        }}
                        label={n.label}
                      />

                    </div>
                  ))}

                </section>

              </div>

              <div className="sn-actions">

                <p
                  className="sn-muted"
                  style={{ margin: "0 auto 0 0" }}
                >
                  {dirty
                    ? "You have unsaved changes."
                    : "Your changes will apply after saving."}
                </p>

                <button
                  className="sn-btn ghost"
                  disabled={!dirty || saving}
                  onClick={cancel}
                >
                  Cancel
                </button>

                <button
                  className="sn-btn"
                  disabled={!dirty || saving}
                  onClick={save}
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>

              </div>
            </>
          )}

          {toast}

        </div>
      </main>
    </AdminLayout>
  );
}