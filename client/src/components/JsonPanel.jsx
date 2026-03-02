import { useState } from 'react';

// Extracts reports from each attempt's audit_complete event.
function extractReports(events) {
  const reports = [];
  // The audit_complete events do not carry the full report.
  // Look for the report data from the pipeline_complete or done events.
  events.forEach(event => {
    if (event.type === 'audit_complete') {
      reports.push({
        attempt: event.data.attempt,
        valid: event.data.valid,
        errors: event.data.errors || [],
      });
    }
  });
  return reports;
}

function JsonPanel({ events, report }) {
  const [activeTab, setActiveTab] = useState('report');

  const auditReports = extractReports(events);
  const repairEvents = events.filter(e => e.type === 'repair_complete');

  const tabs = [
    { id: 'report', label: 'Final Report' },
    { id: 'audit', label: 'Audit Log' },
    { id: 'repairs', label: 'Repair Log' },
  ];

  function renderContent() {
    if (activeTab === 'report') {
      if (!report) return <div className="panel-empty">No report generated yet</div>;
      return (
        <div className="panel-body">
          <pre className="json-output">{JSON.stringify(report, null, 2)}</pre>
        </div>
      );
    }

    if (activeTab === 'audit') {
      if (auditReports.length === 0) return <div className="panel-empty">No audit results yet</div>;
      return (
        <div className="panel-body">
          <pre className="json-output">{JSON.stringify(auditReports, null, 2)}</pre>
        </div>
      );
    }

    if (activeTab === 'repairs') {
      if (repairEvents.length === 0) return <div className="panel-empty">No repairs performed</div>;
      const repairData = repairEvents.map(e => ({
        attempt: e.data.attempt,
        actions: e.data.actions,
      }));
      return (
        <div className="panel-body">
          <pre className="json-output">{JSON.stringify(repairData, null, 2)}</pre>
        </div>
      );
    }

    return null;
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">JSON Output</span>
      </div>
      <div className="json-tabs">
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={`json-tab ${activeTab === tab.id ? 'json-tab--active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {renderContent()}
    </div>
  );
}

export default JsonPanel;
