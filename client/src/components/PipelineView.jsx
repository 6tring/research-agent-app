const STEP_LABELS = {
  session_created: 'Session created',
  fetching_evidence: 'Fetching evidence from APIs...',
  evidence_fetched: 'Evidence collected',
  attempt_start: 'Starting attempt',
  producing: 'LLM generating report...',
  produce_error: 'Generation failed',
  auditing: 'Auditing report...',
  audit_complete: 'Audit complete',
  repairing: 'Repairing report...',
  repair_complete: 'Repair complete',
  pipeline_complete: 'Pipeline complete',
  pipeline_failed: 'Pipeline failed',
  error: 'Error',
  done: 'Done',
};

function getDotClass(event) {
  if (event.type === 'error' || event.type === 'pipeline_failed' || event.type === 'produce_error') return 'pipeline-dot pipeline-dot--error';
  if (event.type === 'pipeline_complete' || event.type === 'done') return 'pipeline-dot pipeline-dot--success';
  if (event.type === 'audit_complete' && event.data?.valid) return 'pipeline-dot pipeline-dot--success';
  if (event.type === 'audit_complete' && !event.data?.valid) return 'pipeline-dot pipeline-dot--warning';
  return 'pipeline-dot pipeline-dot--accent';
}

function getStepDetail(event) {
  if (event.type === 'evidence_fetched') {
    return `Wikipedia: ${event.data.wikipediaCount} sources, arXiv: ${event.data.arxivCount} papers`;
  }
  if (event.type === 'audit_complete') {
    if (event.data.valid) return 'All checks passed';
    const parts = [];
    if (!event.data.schemaValid) parts.push('schema');
    if (!event.data.groundingValid) parts.push('grounding');
    if (!event.data.consistencyValid) parts.push('consistency');
    return `Failed: ${parts.join(', ')} (${event.data.errorCount} error${event.data.errorCount !== 1 ? 's' : ''})`;
  }
  if (event.type === 'attempt_start') return `Attempt ${event.data.attempt} of ${event.data.maxAttempts}`;
  if (event.type === 'repair_complete') return `${event.data.actions.length} repair action(s) applied`;
  if (event.type === 'error') return event.data.message;
  return null;
}

function PipelineView({ events }) {
  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">Pipeline Progress</span>
      </div>
      {events.length === 0 ? (
        <div className="panel-empty">Waiting for pipeline to start...</div>
      ) : (
        <div className="panel-body panel-body--scroll">
          <ul className="pipeline-step-list">
            {events.map((event, i) => {
              const detail = getStepDetail(event);
              return (
                <li key={i}>
                  <div className="pipeline-step">
                    <span className={getDotClass(event)} />
                    {STEP_LABELS[event.type] || event.type}
                  </div>
                  {detail && <div className="pipeline-detail">{detail}</div>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export default PipelineView;
