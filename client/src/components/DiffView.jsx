import { useState } from 'react';

// Extracts the report object from each audit_complete event's surrounding context.
// The actual report is captured in the producing/repair steps before the audit.
function extractAttemptReports(events) {
  const reports = [];
  let pendingReport = null;

  events.forEach(event => {
    // The audit_complete event carries the report data in its errors context,
    // but the actual report is what was audited. We reconstruct from the full event stream.
    if (event.type === 'audit_complete') {
      reports.push({
        attempt: event.data.attempt,
        auditData: event.data,
      });
    }
  });

  return reports;
}

// Computes field-level diff between two audit results.
function computeAuditDiff(prev, curr) {
  const lines = [];

  if (prev.schemaValid !== curr.schemaValid) {
    lines.push({ type: prev.schemaValid ? 'removed' : 'added', text: `Schema: ${prev.schemaValid ? 'PASS' : 'FAIL'} → ${curr.schemaValid ? 'PASS' : 'FAIL'}` });
  }
  if (prev.groundingValid !== curr.groundingValid) {
    lines.push({ type: prev.groundingValid ? 'removed' : 'added', text: `Grounding: ${prev.groundingValid ? 'PASS' : 'FAIL'} → ${curr.groundingValid ? 'PASS' : 'FAIL'}` });
  }
  if (prev.consistencyValid !== curr.consistencyValid) {
    lines.push({ type: prev.consistencyValid ? 'removed' : 'added', text: `Consistency: ${prev.consistencyValid ? 'PASS' : 'FAIL'} → ${curr.consistencyValid ? 'PASS' : 'FAIL'}` });
  }
  if (prev.errorCount !== curr.errorCount) {
    lines.push({ type: curr.errorCount < prev.errorCount ? 'added' : 'removed', text: `Error count: ${prev.errorCount} → ${curr.errorCount}` });
  }

  // Show errors that were fixed (present in prev, absent in curr).
  const prevPaths = new Set((prev.errors || []).map(e => e.path));
  const currPaths = new Set((curr.errors || []).map(e => e.path));

  const fixed = (prev.errors || []).filter(e => !currPaths.has(e.path));
  const remaining = (curr.errors || []).filter(e => prevPaths.has(e.path));
  const newErrors = (curr.errors || []).filter(e => !prevPaths.has(e.path));

  if (fixed.length > 0) {
    lines.push({ type: 'label', text: 'Fixed errors:' });
    fixed.forEach(e => lines.push({ type: 'added', text: `  ${e.phase}: ${e.path} — ${e.message}` }));
  }
  if (newErrors.length > 0) {
    lines.push({ type: 'label', text: 'New errors:' });
    newErrors.forEach(e => lines.push({ type: 'removed', text: `  ${e.phase}: ${e.path} — ${e.message}` }));
  }
  if (remaining.length > 0) {
    lines.push({ type: 'label', text: 'Remaining errors:' });
    remaining.forEach(e => lines.push({ type: 'neutral', text: `  ${e.phase}: ${e.path} — ${e.message}` }));
  }

  return lines;
}

function DiffView({ events }) {
  const [isOpen, setIsOpen] = useState(true);

  const reports = extractAttemptReports(events);

  return (
    <div className="panel">
      <div
        className="panel-header panel-header--clickable"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="panel-title">Attempt Comparison</span>
        <span className="panel-toggle">{isOpen ? 'Collapse' : 'Expand'}</span>
      </div>
      {reports.length < 2 ? (
        <div className="panel-empty">Need at least 2 attempts to compare</div>
      ) : isOpen ? (
        <div className="panel-body panel-body--scroll">
          {reports.slice(1).map((curr, i) => {
            const prev = reports[i];
            const lines = computeAuditDiff(prev.auditData, curr.auditData);
            return (
              <div key={i} style={{ marginBottom: '16px' }}>
                <div className="diff-attempt-header">
                  Attempt {prev.attempt} → Attempt {curr.attempt}
                </div>
                <div className="diff-block">
                  {lines.length > 0 ? lines.map((line, li) => (
                    <div key={li} className={`diff-line--${line.type}`}>
                      {line.type === 'added' && '+ '}{line.type === 'removed' && '- '}{line.text}
                    </div>
                  )) : (
                    <span>No changes in validation results</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export default DiffView;
