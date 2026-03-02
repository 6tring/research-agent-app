function AttemptTimeline({ events }) {
  const attempts = [];
  let currentAttempt = null;

  events.forEach(event => {
    if (event.type === 'attempt_start') {
      currentAttempt = { number: event.data.attempt, audit: null };
    }
    if (event.type === 'audit_complete' && currentAttempt) {
      currentAttempt.audit = event.data;
      attempts.push(currentAttempt);
      currentAttempt = null;
    }
  });

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">Attempt Timeline</span>
      </div>
      {attempts.length === 0 ? (
        <div className="panel-empty">No attempts yet</div>
      ) : (
        <div className="panel-body">
          <div className="attempt-cards">
            {attempts.map((attempt) => {
              const passed = attempt.audit?.valid;
              return (
                <div
                  key={attempt.number}
                  className={`attempt-card ${passed ? 'attempt-card--pass' : 'attempt-card--fail'}`}
                >
                  <div className="attempt-card-header">
                    <span className="attempt-label">Attempt {attempt.number}</span>
                    <span className={`badge ${passed ? 'badge--pass' : 'badge--fail'}`}>
                      {passed ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                  <div className="check-row">
                    <span>Schema</span>
                    <span className={`check-indicator ${attempt.audit?.schemaValid ? 'check-indicator--pass' : 'check-indicator--fail'}`}>
                      {attempt.audit?.schemaValid ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                  <div className="check-row">
                    <span>Grounding</span>
                    <span className={`check-indicator ${attempt.audit?.groundingValid ? 'check-indicator--pass' : 'check-indicator--fail'}`}>
                      {attempt.audit?.groundingValid ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                  <div className="check-row">
                    <span>Consistency</span>
                    <span className={`check-indicator ${attempt.audit?.consistencyValid ? 'check-indicator--pass' : 'check-indicator--fail'}`}>
                      {attempt.audit?.consistencyValid ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                  {!passed && attempt.audit?.errorCount > 0 && (
                    <div className="attempt-error-count">
                      {attempt.audit.errorCount} error{attempt.audit.errorCount !== 1 ? 's' : ''} found
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default AttemptTimeline;
