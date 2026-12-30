import React, { useCallback, useEffect, useRef, useState } from 'react';
import { aiService } from '../../services/aiService';
import { useToast } from '../../context/ToastContext';

const STARTER_PROMPTS = [
  'Explain the code structure and how to run this project',
  'What should I build or fix first?',
  'Which components and tools are required?',
  'Suggest implementation steps for the next enhancement',
  'What issues remain unresolved?',
];

export function ProjectAIChatBox({ project }) {
  const { showToast } = useToast();
  const scrollRef = useRef(null);

  const [aiStatus, setAiStatus] = useState({ configured: false, model: '' });
  const [conversationId, setConversationId] = useState('');
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadProjectChat = useCallback(async () => {
    if (!project?._id) return;
    setLoading(true);
    setError('');
    try {
      const [statusRes, convRes] = await Promise.all([
        aiService.getStatus(),
        aiService.listConversations(project._id),
      ]);
      setAiStatus(statusRes?.data || { configured: false, model: '' });
      const list = convRes?.data?.conversations || [];
      if (list.length > 0) {
        const latestId = list[0]._id;
        setConversationId(latestId);
        const msgRes = await aiService.getMessages(latestId);
        setMessages(msgRes?.data?.messages || []);
      } else {
        setConversationId('');
        setMessages([]);
      }
    } catch (err) {
      setError(err.message || 'Could not load project assistant.');
    } finally {
      setLoading(false);
    }
  }, [project?._id]);

  useEffect(() => {
    loadProjectChat();
  }, [loadProjectChat]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const handleNewChat = async () => {
    if (!project?._id) return;
    try {
      const res = await aiService.createConversation(project._id, `${project.code} Chat`);
      setConversationId(res.data.conversation._id);
      setMessages([]);
      setError('');
      showToast('Started a fresh project conversation.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not start a new chat.', 'error');
    }
  };

  const handleAsk = async (promptText) => {
    const q = (promptText ?? question).trim();
    if (!q || !project?._id || sending) return;

    setSending(true);
    setError('');
    try {
      let convId = conversationId;
      if (!convId) {
        const created = await aiService.createConversation(project._id, q.slice(0, 60));
        convId = created.data.conversation._id;
        setConversationId(convId);
      }

      const res = await aiService.ask(convId, q);
      setMessages((prev) => [...prev, res.data.userMessage, res.data.assistantMessage]);
      setQuestion('');
    } catch (err) {
      setError(err.message || 'Gemini assistant request failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="detail-section">
      <div className="detail-section-header">
        <div>
          <h2 className="detail-section-title">Gemini Project Assistant</h2>
          <p className="detail-section-subtitle">
            Ask questions about <strong>{project?.title}</strong> ({project?.code}) to continue
            development — answers use this project&apos;s code guide, parts, survey papers, tasks,
            and open issues.
          </p>
        </div>
        <div className="card-action-group">
          <span className={`badge ${aiStatus.configured ? 'badge-success' : 'badge-danger'}`}>
            {aiStatus.configured ? `Gemini Ready` : 'API Key Pending'}
          </span>
          {messages.length > 0 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleNewChat}>
              New Chat
            </button>
          )}
        </div>
      </div>

      {!aiStatus.configured && (
        <div className="alert alert-warning">
          <span>
            Add <code>GEMINI_API_KEY</code> in <code>server/.env</code> and restart the backend to
            enable live Gemini responses. The backend returns HTTP 503 rather than fabricating
            answers.
          </span>
        </div>
      )}

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tag-list">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={sending}
            onClick={() => handleAsk(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>

      <div className="chat-thread" ref={scrollRef}>
        {loading ? (
          <p className="form-hint">Loading conversation history...</p>
        ) : messages.length === 0 ? (
          <div className="chat-empty">
            <strong>Continue building {project?.code} with Gemini</strong>
            <p className="form-hint">
              Select a starter prompt above or ask a specific question about architecture, setup,
              components, or next steps.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg._id}
              className={`chat-bubble ${msg.role === 'user' ? 'chat-user' : 'chat-assistant'}`}
            >
              <div className="chat-bubble-meta">
                <strong>{msg.role === 'user' ? 'You' : 'Gemini Assistant'}</strong>
                {msg.notDocumented && (
                  <span className="badge badge-danger">Not Documented</span>
                )}
              </div>
              <p className="chat-bubble-text">{msg.content}</p>
              {msg.sources?.length > 0 && (
                <div className="tag-list" style={{ marginTop: 8 }}>
                  {msg.sources.map((src, idx) => (
                    <span key={`${src.sourceId}-${idx}`} className="badge badge-neutral">
                      {src.sourceType}: {src.section}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
        {sending && (
          <div className="chat-bubble chat-assistant">
            <span className="form-hint">Analyzing project context with Gemini...</span>
          </div>
        )}
      </div>

      <form
        className="chat-input-bar"
        onSubmit={(e) => {
          e.preventDefault();
          handleAsk();
        }}
      >
        <input
          className="input"
          placeholder={`Ask Gemini how to continue developing ${project?.title || 'this project'}...`}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={sending}
        />
        <button type="submit" className="btn btn-primary" disabled={sending || !question.trim()}>
          {sending ? 'Sending...' : 'Send'}
        </button>
      </form>
    </section>
  );
}
