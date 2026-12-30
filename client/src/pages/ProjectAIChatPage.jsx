import React, { useCallback, useEffect, useState } from 'react';
import { projectService } from '../services/projectService';
import { aiService } from '../services/aiService';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

const QUICK_QUESTIONS = [
  'How do I run this project locally?',
  'Which module handles authentication?',
  'Which database is used and what are the main collections?',
  'What bugs remain unresolved?',
  'What should I work on first?',
  'How do I deploy this application?',
];

export function ProjectAIChatPage() {
  const { showToast } = useToast();

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [aiStatus, setAiStatus] = useState({ configured: false, model: '' });
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState('');
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([projectService.list({ limit: 50 }), aiService.getStatus()])
      .then(([pRes, sRes]) => {
        const list = pRes?.data?.projects || [];
        setProjects(list);
        if (list.length > 0) setSelectedProjectId(list[0]._id);
        setAiStatus(sRes?.data || { configured: false });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const loadConversations = useCallback(async (projId) => {
    if (!projId) return;
    try {
      const res = await aiService.listConversations(projId);
      const list = res?.data?.conversations || [];
      setConversations(list);
      setActiveConvId(list[0]?._id || '');
      if (list.length === 0) setMessages([]);
    } catch (err) {
      setError(err.message || 'Could not load conversations.');
    }
  }, []);

  useEffect(() => {
    loadConversations(selectedProjectId);
  }, [selectedProjectId, loadConversations]);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    aiService
      .getMessages(activeConvId)
      .then((res) => setMessages(res?.data?.messages || []))
      .catch((err) => showToast(err.message, 'error'));
  }, [activeConvId, showToast]);

  const startNewChat = async () => {
    if (!selectedProjectId) return;
    try {
      const res = await aiService.createConversation(selectedProjectId, 'New Project Chat');
      const conv = res.data.conversation;
      setConversations((prev) => [conv, ...prev]);
      setActiveConvId(conv._id);
      setMessages([]);
    } catch (err) {
      showToast(err.message || 'Could not start chat.', 'error');
    }
  };

  const handleAsk = async (promptText) => {
    const q = (promptText ?? question).trim();
    if (!q || !selectedProjectId) return;

    setSending(true);
    setError('');
    try {
      let convId = activeConvId;
      if (!convId) {
        const created = await aiService.createConversation(selectedProjectId, q.slice(0, 60));
        convId = created.data.conversation._id;
        setConversations((prev) => [created.data.conversation, ...prev]);
        setActiveConvId(convId);
      }

      const res = await aiService.ask(convId, q);
      setMessages((prev) => [...prev, res.data.userMessage, res.data.assistantMessage]);
      setQuestion('');
      setConversations((prev) =>
        prev.map((c) => (c._id === convId ? res.data.conversation : c))
      );
    } catch (err) {
      setError(err.message || 'AI request failed.');
    } finally {
      setSending(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading Project AI workspace..." />;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Project Assistant</h1>
          <p className="page-subheading">
            Query approved project documentation with strict project isolation and source citations.
          </p>
        </div>
        <select
          className="select"
          style={{ minWidth: 240 }}
          value={selectedProjectId}
          onChange={(e) => setSelectedProjectId(e.target.value)}
        >
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.code} — {p.title}
            </option>
          ))}
        </select>
      </div>

      {!aiStatus.configured && (
        <div className="alert alert-warning">
          <span>
            <strong>Gemini API key not added yet:</strong> Add <code>GEMINI_API_KEY</code> in{' '}
            <code>server/.env</code> to turn on AI answers.
          </span>
        </div>
      )}

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="grid-3">
        <aside className="card form-stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 className="card-title">Conversations</h2>
            <button type="button" className="btn btn-primary btn-sm" onClick={startNewChat}>
              + New
            </button>
          </div>
          {conversations.length === 0 ? (
            <p className="card-description">Start a chat to save project Q&amp;A history in MongoDB.</p>
          ) : (
            conversations.map((c) => (
              <button
                key={c._id}
                type="button"
                className="roadmap-item"
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderColor: c._id === activeConvId ? 'var(--brand-primary)' : 'var(--border-default)',
                }}
                onClick={() => setActiveConvId(c._id)}
              >
                <span className="roadmap-item-title" style={{ fontSize: 13 }}>{c.title}</span>
              </button>
            ))
          )}
        </aside>

        <section className="card form-stack" style={{ gridColumn: 'span 2', minHeight: 460 }}>
          <div className="tag-list">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={sending}
                onClick={() => handleAsk(q)}
              >
                {q}
              </button>
            ))}
          </div>

          <div className="divider" />

          <div className="form-stack" style={{ flex: 1, maxHeight: 380, overflowY: 'auto' }}>
            {messages.length === 0 ? (
              <div className="empty-state" style={{ border: 'none', padding: 28 }}>
                <h2 className="empty-state-title">Ask anything about this project</h2>
                <p className="empty-state-text">
                  Try one of the quick questions above. If information is missing from approved
                  docs, Project AI will say so clearly.
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg._id}
                  className="section-preview"
                  style={{
                    background: msg.role === 'user' ? 'var(--brand-primary-soft)' : 'var(--bg-canvas)',
                    borderColor: msg.role === 'user' ? 'var(--success-border)' : 'var(--border-default)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span className="section-preview-title">
                      {msg.role === 'user' ? 'You' : 'PARAMPARA Project AI'}
                    </span>
                    {msg.notDocumented && (
                      <span className="badge badge-warning">Not documented</span>
                    )}
                  </div>
                  <p className="section-preview-body">{msg.content}</p>
                  {msg.sources?.length > 0 && (
                    <div style={{ marginTop: 10 }}>
                      <span className="form-hint" style={{ fontWeight: 600 }}>Source references:</span>
                      <div className="tag-list" style={{ marginTop: 4 }}>
                        {msg.sources.map((src, idx) => (
                          <span key={`${src.sourceId}-${idx}`} className="badge badge-neutral">
                            {src.sourceType}: {src.title} ({src.section})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form
            style={{ display: 'flex', gap: 10 }}
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
          >
            <input
              className="input"
              placeholder="Ask about setup, APIs, bugs, architecture, or deployment..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={sending}
            />
            <button type="submit" className="btn btn-primary" disabled={sending || !question.trim()}>
              {sending ? 'Thinking...' : 'Ask AI'}
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
