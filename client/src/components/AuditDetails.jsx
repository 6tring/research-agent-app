import { useState } from 'react';

function getPhaseClass(phase) {
  if (phase === 'grounding') return 'audit-phase-badge audit-phase-badge--grounding';
  if (phase === 'consistency') return 'audit-phase-badge audit-phase-badge--consistency';
  return 'audit-phase-badge audit-phase-badge--schema';
}

function AuditDetails({ events }) {
  const [isOpen, setIsOpen] = useState(true);

  const auditEvents = events.filter(e => e.type === 'audit_complete' && !e.data?.valid);
  const repairEvents = events.filter(e => e.type === 'repair_complete');

  return (
    <div className="panel">
      <div
        className="panel-header panel-header--clickable"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="panel-title">Audit Details</span>
        <span className="panel-toggle">{isOpen ? 'Collapse' : 'Expand'}</span>
      </div>
      {auditEvents.length === 0 ? (
        <div className="panel-empty">
          {events.length === 0 ? 'No audit data yet' : 'All audits passed'}
        </div>
      ) : isOpen ? (
        <div className="panel-body panel-body--scroll">
          {auditEvents.map((event, ei) => (
            <div key={ei} style={{ marginBottom: '16px' }}>
              <div className="audit-attempt-header">
                Attempt {event.data.attempt} — {event.data.errorCount} error{event.data.errorCount !== 1 ? 's' : ''}
              </div>
              {(event.data.errors || []).map((err, i) => (
                <div key={i} className="audit-error-item">
                  <span className={getPhaseClass(err.phase)}>
                    {err.phase}
                  </span>
                  <div className="audit-error-path">{err.path}</div>
                  <div className="audit-error-message">{err.message}</div>
                </div>
              ))}
              {repairEvents[ei] && (
                <div className="repair-section">
                  <div className="repair-title">Repair Actions Applied</div>
                  {repairEvents[ei].data.actions.map((action, ai) => (
                    <div key={ai} className="repair-action">
                      <strong>{action.type}:</strong> {action.description}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default AuditDetails;
