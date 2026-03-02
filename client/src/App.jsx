import { useState, useCallback } from 'react';
import SearchForm from './components/SearchForm.jsx';
import PipelineView from './components/PipelineView.jsx';
import AttemptTimeline from './components/AttemptTimeline.jsx';
import AuditDetails from './components/AuditDetails.jsx';
import ReportDisplay from './components/ReportDisplay.jsx';
import DiffView from './components/DiffView.jsx';
import JsonPanel from './components/JsonPanel.jsx';
import { startResearch } from './api/researchApi.js';

const VIEWS = [
  { key: 'pipeline', label: 'Pipeline' },
  { key: 'attempts', label: 'Attempts' },
  { key: 'report', label: 'Report' },
  { key: 'audit', label: 'Audit Log' },
  { key: 'json', label: 'JSON Data' },
  { key: 'diff', label: 'Diff View' },
];

function App() {
  const [isLoading, setIsLoading] = useState(false);
  const [events, setEvents] = useState([]);
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [activeView, setActiveView] = useState('pipeline');

  const handleSubmit = useCallback(async (topic) => {
    setIsLoading(true);
    setEvents([]);
    setReport(null);
    setError(null);
    try {
      await startResearch(topic, (event) => {
        setEvents(prev => [...prev, event]);
        if (event.type === 'done' && event.data?.report) {
          setReport(event.data.report);
        }
        if (event.type === 'pipeline_complete' && event.data?.report) {
          setReport(event.data.report);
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
    }
  }, []);

  return (
    <div className="app-layout">
      <header className="top-bar">
        <h1 className="top-bar-title">Research Agent</h1>
        <div className="top-bar-search">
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
              {activeView === 'pipeline' && <PipelineView events={events} />}
              {activeView === 'attempts' && <AttemptTimeline events={events} />}
              {activeView === 'report' && <ReportDisplay report={report} />}
              {activeView === 'audit' && <AuditDetails events={events} />}
              {activeView === 'json' && <JsonPanel events={events} report={report} />}
              {activeView === 'diff' && <DiffView events={events} />}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
