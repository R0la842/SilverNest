import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, getToken } from '../lib/api.js';

export default function ReportConcernForm({
  defaultTaskId = '',
  defaultReportedUserId = '',
  onSuccess,
}) {
  const [description, setDescription] = useState('');
  const [taskId, setTaskId] = useState(defaultTaskId);
  const [reportedUserId, setReportedUserId] = useState(defaultReportedUserId);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const isLoggedIn = Boolean(getToken());

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitted(false);

    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      setError('Please describe the safety concern or issue.');
      return;
    }

    if (trimmedDescription.length > 2000) {
      setError('Description must be 2000 characters or fewer.');
      return;
    }

    const payload = { description: trimmedDescription };

    if (taskId.trim()) {
      payload.task = taskId.trim();
    }

    if (reportedUserId.trim()) {
      payload.reportedUser = reportedUserId.trim();
    }

    setSubmitting(true);
    try {
      const created = await apiFetch('/issues', {
        method: 'POST',
        body: payload,
      });

      setSubmitted(true);
      setDescription('');
      if (!defaultTaskId) setTaskId('');
      if (!defaultReportedUserId) setReportedUserId('');
      if (onSuccess) onSuccess(created);
    } catch (err) {
      setError(err.message || 'Failed to submit your report.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!isLoggedIn) {
    return (
      <div className="login-error" role="alert">
        <strong>Sign in required</strong>
        <p>
          Please <Link to="/login">log in</Link> to submit a safety concern for administrator review.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="report-concern-form">
      <div className="signup-field">
        <label htmlFor="issueDescription">
          Describe your safety concern or issue *
        </label>
        <textarea
          id="issueDescription"
          name="description"
          rows={5}
          maxLength={2000}
          placeholder="Provide details about what happened, when it occurred, and any relevant context..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={submitting}
          required
          style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontFamily: 'inherit' }}
        />
        <small>{description.length} / 2000 characters</small>
      </div>

      <div className="signup-row">
        <div className="signup-field">
          <label htmlFor="issueTaskId">Related Task ID (optional)</label>
          <input
            type="text"
            id="issueTaskId"
            name="task"
            placeholder="e.g. 6750a1b2c3d4e5f6a7b8c9d0"
            value={taskId}
            onChange={(e) => setTaskId(e.target.value)}
            disabled={submitting || Boolean(defaultTaskId)}
          />
        </div>

        <div className="signup-field">
          <label htmlFor="issueUserId">Reported User ID (optional)</label>
          <input
            type="text"
            id="issueUserId"
            name="reportedUser"
            placeholder="e.g. 6750a1b2c3d4e5f6a7b8c9d1"
            value={reportedUserId}
            onChange={(e) => setReportedUserId(e.target.value)}
            disabled={submitting || Boolean(defaultReportedUserId)}
          />
        </div>
      </div>

      {error && (
        <p className="signup-error" role="alert">
          {error}
        </p>
      )}

      {submitted && (
        <p className="activation-message" role="status">
          Thank you. Your report has been submitted and will be reviewed by an administrator.
        </p>
      )}

      <button
        type="submit"
        className="create-account-btn"
        disabled={submitting}
      >
        {submitting ? 'Submitting report...' : 'Submit Safety Report'}
      </button>
    </form>
  );
}
