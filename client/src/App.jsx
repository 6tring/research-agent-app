import { useState, useCallback, useEffect } from 'react';
import SearchForm from './components/SearchForm.jsx';
import PipelineView from './components/PipelineView.jsx';
import AttemptTimeline from './components/AttemptTimeline.jsx';
import AuditDetails from './components/AuditDetails.jsx';
import ReportDisplay from './components/ReportDisplay.jsx';
import DiffView from './components/DiffView.jsx';
import JsonPanel from './components/JsonPanel.jsx';
import SessionDropdown from './components/SessionDropdown.jsx';
import HistoryView from './components/HistoryView.jsx';
import HomeView from './components/HomeView.jsx';
import { startResearch, fetchSessions, fetchSession, deleteSession } from './api/researchApi.js';
import { sessionToEvents } from './utils/sessionToEvents.js';

const VIEWS = [
  { key: 'home', label: 'Home' },
  { key: 'report', label: 'Report' },
  { key: 'pipeline', label: 'Pipeline' },
  { key: 'attempts', label: 'Attempts' },
  { key: 'audit', label: 'Audit Log' },
  { key: 'diff', label: 'Diff View' },
  { key: 'json', label: 'JSON Data' },
  { key: 'history', label: 'Session History' },
];

function App() {
  const [isLoading, setIsLoading] = useState(false);
  const [events, setEvents] = useState([]);
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [activeView, setActiveView] = useState('home');
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(false);

  const loadSessions = useCallback(async () => {
    try {
      const data = await fetchSessions();
      setSessions(data);
    } catch (err) {
      console.error('Failed to load sessions:', err.message);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const loadSession = useCallback(async (id) => {
    setSessionLoading(true);
    try {
      const session = await fetchSession(id);
      const { events: synthEvents, report: synthReport } = sessionToEvents(session);
      setEvents(synthEvents);
      setReport(synthReport);
      setActiveSessionId(id);
      setError(null);
      setActiveView(session.status === 'completed' ? 'report' : 'pipeline');
    } catch (err) {
      setError(err.message);
    } finally {
      setSessionLoading(false);
    }
  }, []);

  const handleNewResearch = useCallback(() => {
    setEvents([]);
    setReport(null);
    setError(null);
    setActiveSessionId(null);
    setActiveView('home');
  }, []);

  const handleDeleteSession = useCallback(async (id) => {
    try {
      await deleteSession(id);
      setSessions(prev => prev.filter(s => s._id !== id));
      if (activeSessionId === id) {
        handleNewResearch();
      }
    } catch (err) {
      setError(err.message);
    }
  }, [activeSessionId, handleNewResearch]);

  const handleSubmit = useCallback(async (topic) => {
    setIsLoading(true);
    setEvents([]);
    setReport(null);
    setError(null);
    setActiveSessionId(null);
    setActiveView('pipeline');
    try {
      await startResearch(topic, (event) => {
        setEvents(prev => [...prev, event]);
        if (event.type === 'session_created' && event.data?.sessionId) {
          setActiveSessionId(event.data.sessionId);
        }
        if (event.type === 'done' && event.data?.report) {
          setReport(event.data.report);
        }
        if (event.type === 'pipeline_complete' && event.data?.report) {
          setReport(event.data.report);
          setActiveView('report');
        }
        if (event.type === 'error') {
          setError(event.data.message);
        }
        if (event.type === 'pipeline_failed') {
          setError(`Pipeline failed after ${event.data.attempts} attempts`);
        }
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
      loadSessions();
    }
  }, [loadSessions]);

  return (
    <div className="app-layout">
      <header className="top-bar">
        <h1 className="top-bar-title">
          <span className="top-bar-title-proof">Proof</span>
          <span className="top-bar-title-stack">Stack</span>
        </h1>
        <div className="top-bar-controls">
          <SessionDropdown
            sessions={sessions}
            activeSessionId={activeSessionId}
            onSelectSession={loadSession}
            onNewResearch={handleNewResearch}
            isLoading={isLoading || sessionLoading}
          />
          <SearchForm onSubmit={handleSubmit} isLoading={isLoading} />
        </div>
      </header>

      <div className="app-body">
        <nav className="sidebar">
          {VIEWS.map(({ key, label }) => (
            <button
              key={key}
              className={`sidebar-nav-item${activeView === key ? ' sidebar-nav-item--active' : ''}`}
              onClick={() => setActiveView(key)}
            >
              {label}
            </button>
          ))}
        </nav>

        <main className="main-content">
          {error && <div className="error-banner">{error}</div>}

          <div className="main-view">
            <div className="content-panel">
              {activeView === 'home' && (
                <HomeView
                  sessions={sessions}
                  onSelectSession={loadSession}
                  onNavigate={setActiveView}
                />
              )}
              {activeView === 'pipeline' && <PipelineView events={events} />}
              {activeView === 'attempts' && <AttemptTimeline events={events} />}
              {activeView === 'report' && <ReportDisplay report={report} />}
              {activeView === 'audit' && <AuditDetails events={events} />}
              {activeView === 'json' && <JsonPanel events={events} report={report} />}
              {activeView === 'diff' && <DiffView events={events} />}
              {activeView === 'history' && (
                <HistoryView
                  sessions={sessions}
                  onSelectSession={loadSession}
                  onDeleteSession={handleDeleteSession}
                  activeSessionId={activeSessionId}
                />
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
