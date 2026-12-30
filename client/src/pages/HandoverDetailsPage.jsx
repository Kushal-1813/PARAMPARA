import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { handoverService } from '../services/handoverService';
import { HandoverFormSections } from '../components/handover/HandoverFormSections';
import { StatusBadge } from '../components/common/StatusBadge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { formatDateTime } from '../utils/formatters';

export function HandoverDetailsPage() {
  const { handoverId } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [handover, setHandover] = useState(null);
  const [sections, setSections] = useState({});
  const [title, setTitle] = useState('');
  const [versionCount, setVersionCount] = useState(0);
  const [linkedTasks, setLinkedTasks] = useState([]);
  const [linkedIssues, setLinkedIssues] = useState([]);

  const [mode, setMode] = useState('preview'); // 'preview' | 'edit'
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Workflow modal note states
  const [actionModal, setActionModal] = useState(null); // 'clarify' | 'reject' | 'resubmit' | null
  const [noteInput, setNoteInput] = useState('');

  const loadHandover = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await handoverService.getById(handoverId);
      const h = res.data.handover;
      setHandover(h);
      setTitle(h.title);
      setSections(h.sections || {});
      setVersionCount(res.data.versionCount || 0);
      setLinkedTasks(res.data.linkedTasks || []);
      setLinkedIssues(res.data.linkedIssues || []);
    } catch (err) {
      setError(err.message || 'Could not load handover.');
    } finally {
      setLoading(false);
    }
  }, [handoverId]);

  useEffect(() => {
    loadHandover();
  }, [loadHandover]);

  if (loading) return <LoadingSpinner label="Loading handover details..." />;
  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!handover) return null;

  const isAdmin = user?.role === 'admin';
  const isOutgoing = handover.project?.outgoingDeveloper === user?.id || handover.project?.outgoingDeveloper?._id === user?.id;
  const isIncoming = handover.project?.incomingDeveloper === user?.id || handover.project?.incomingDeveloper?._id === user?.id;

  const canEdit =
    (isAdmin || isOutgoing || handover.createdBy?._id === user?.id) &&
    ['draft', 'clarification_requested'].includes(handover.status);
  const canSubmit = (isAdmin || isOutgoing) && handover.status === 'draft';
  const canResubmit = (isAdmin || isOutgoing) && handover.status === 'clarification_requested';
  const canStartReview =
    (isAdmin || isIncoming) && ['submitted', 'resubmitted'].includes(handover.status);
  const canDecide =
    (isAdmin || isIncoming) && ['submitted', 'under_review', 'resubmitted'].includes(handover.status);

  const handleSave = async () => {
    setBusy(true);
    try {
      const res = await handoverService.update(handoverId, { title, sections });
      setHandover(res.data.handover);
      setMode('preview');
      showToast('Handover draft updated.', 'success');
    } catch (err) {
      showToast(err.message || 'Save failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const runTransition = async (actionFn, successMsg) => {
    setBusy(true);
    try {
      await actionFn();
      setActionModal(null);
      setNoteInput('');
      showToast(successMsg, 'success');
      await loadHandover();
    } catch (err) {
      showToast(err.message || 'Status transition failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
            <Link to={`/projects/${handover.project?._id}`} className="project-code">
              {handover.project?.code}
            </Link>
            <StatusBadge value={handover.status} />
            <span className="badge badge-neutral">v{handover.versionNumber}</span>
            <span className="badge badge-indigo">
              Score: {handover.readinessScore?.overall || 0}/100
            </span>
            <span className="badge badge-neutral">{versionCount} saved copies</span>
          </div>
          <h1 className="page-heading">{handover.title}</h1>
          <p className="page-subheading">
            Created by {handover.createdBy?.name} · Updated {formatDateTime(handover.updatedAt)}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canEdit && mode === 'preview' && (
            <button type="button" className="btn btn-secondary" onClick={() => setMode('edit')}>
              Edit Draft
            </button>
          )}
          {canEdit && mode === 'edit' && (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setMode('preview')}>
                Preview
              </button>
              <button type="button" className="btn btn-primary" onClick={handleSave} disabled={busy}>
                {busy ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          )}
          {canSubmit && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() =>
                runTransition(() => handoverService.submit(handoverId), 'Handover submitted for review.')
              }
            >
              Submit Handover
            </button>
          )}
          {canResubmit && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => {
                setNoteInput(handover.clarificationResponse || '');
                setActionModal('resubmit');
              }}
            >
              Resubmit Handover
            </button>
          )}
          {canStartReview && handover.status !== 'under_review' && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() =>
                runTransition(() => handoverService.startReview(handoverId), 'Review started.')
              }
            >
              Start Review
            </button>
          )}
          {canDecide && (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => {
                  setNoteInput('');
                  setActionModal('clarify');
                }}
              >
                Request Clarification
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={busy}
                onClick={() => {
                  setNoteInput('');
                  setActionModal('reject');
                }}
              >
                Reject
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() =>
                  runTransition(() => handoverService.accept(handoverId), 'Handover accepted!')
                }
              >
                Accept Handover
              </button>
            </>
          )}
        </div>
      </div>

      <div className="tag-list">
        <Link to="/risks" className="btn btn-secondary btn-sm">Gap Analysis</Link>
        <Link to="/versions" className="btn btn-secondary btn-sm">Version History</Link>
        <Link to="/project-ai" className="btn btn-secondary btn-sm">Project Assistant</Link>
      </div>

      {handover.clarificationNote && (
        <div className="alert alert-warning">
          <div>
            <strong>Clarification Requested:</strong> {handover.clarificationNote}
            {handover.clarificationResponse && (
              <div style={{ marginTop: 6 }}>
                <strong>Reply from Leaving Dev:</strong> {handover.clarificationResponse}
              </div>
            )}
          </div>
        </div>
      )}

      {handover.rejectionReason && (
        <div className="alert alert-danger">
          <div>
            <strong>Rejection Reason:</strong> {handover.rejectionReason}
          </div>
        </div>
      )}

      {handover.secretWarnings?.length > 0 && (
        <div className="alert alert-danger">
          <div>
            <strong>Secret Hygiene Warning:</strong> Possible credentials were detected in this
            handover draft. Replace real secrets with placeholder names:
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              {handover.secretWarnings.map((w, idx) => (
                <li key={`${w.field}-${w.lineHint}-${idx}`}>
                  {w.patternType} in <code>{w.field}</code> ({w.lineHint})
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {mode === 'edit' && (
        <div className="card">
          <div className="form-group">
            <label className="form-label" htmlFor="edit-ho-title">Handover Title</label>
            <input
              id="edit-ho-title"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
        </div>
      )}

      <HandoverFormSections
        sections={sections}
        onChange={setSections}
        readOnly={mode !== 'edit'}
      />

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Linked Project Tasks ({linkedTasks.length})</h2>
          {linkedTasks.length === 0 ? (
            <p className="card-description" style={{ marginTop: 6 }}>No tasks recorded on the project yet.</p>
          ) : (
            <div className="form-stack" style={{ marginTop: 12, gap: 8 }}>
              {linkedTasks.map((t) => (
                <div key={t._id} className="roadmap-item">
                  <span>{t.title}</span>
                  <StatusBadge value={t.status} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="card-title">Linked Project Issues ({linkedIssues.length})</h2>
          {linkedIssues.length === 0 ? (
            <p className="card-description" style={{ marginTop: 6 }}>No bugs recorded on the project yet.</p>
          ) : (
            <div className="form-stack" style={{ marginTop: 12, gap: 8 }}>
              {linkedIssues.map((issue) => (
                <div key={issue._id} className="roadmap-item">
                  <span>{issue.title}</span>
                  <StatusBadge value={issue.severity} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {actionModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h3 className="card-title">
              {actionModal === 'clarify'
                ? 'Request Clarification'
                : actionModal === 'reject'
                  ? 'Reject Handover'
                  : 'Resubmit Handover'}
            </h3>
            <p className="card-description" style={{ marginTop: 6 }}>
              {actionModal === 'clarify'
                ? 'Write what needs more detail from the Leaving Dev.'
                : actionModal === 'reject'
                  ? 'Provide a clear reason for rejecting this handover. This decision is recorded in version history.'
                  : 'Summarise what you updated in response to the clarification request.'}
            </p>
            <textarea
              className="textarea"
              style={{ marginTop: 12 }}
              placeholder="Write your note here..."
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
            />
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setActionModal(null)}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`btn ${actionModal === 'reject' ? 'btn-danger' : 'btn-primary'}`}
                disabled={busy}
                onClick={() => {
                  if (actionModal === 'clarify') {
                    runTransition(
                      () => handoverService.requestClarification(handoverId, noteInput),
                      'Clarification request sent.'
                    );
                  } else if (actionModal === 'reject') {
                    runTransition(
                      () => handoverService.reject(handoverId, noteInput),
                      'Handover rejected.'
                    );
                  } else {
                    runTransition(
                      () => handoverService.resubmit(handoverId, noteInput),
                      'Handover resubmitted.'
                    );
                  }
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
