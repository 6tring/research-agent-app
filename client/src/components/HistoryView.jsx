function HistoryView({ sessions, onSelectSession, onDeleteSession, activeSessionId }) {
  function handleDelete(e, id) {
    e.stopPropagation();
    onDeleteSession(id);
  }

  if (sessions.length === 0) {
    return (
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">Session History</span>
        </div>
        <div className="panel-empty">No past sessions found</div>
      </div>
    );
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">Session History</span>
      </div>
      <div className="panel-body">
        <div className="history-cards">
          {sessions.map(session => (
            <div
              key={session._id}
              className={`history-card${session._id === activeSessionId ? ' history-card--active' : ''}`}
              onClick={() => onSelectSession(session._id)}
            >
              <div className="history-card-header">
                <span className="history-card-topic">{session.topic}</span>
                <div className="history-card-actions">
                  <span className={`badge ${session.status === 'completed' ? 'badge--pass' : 'badge--fail'}`}>
                    {session.status.toUpperCase()}
                  </span>
                  <button
                    className="history-delete-btn"
                    onClick={(e) => handleDelete(e, session._id)}
                    title="Delete session"
                  >
                    ×
                  </button>
                </div>
              </div>
              <div className="history-card-meta">
                <span>{new Date(session.createdAt).toLocaleString()}</span>
                <span>{session.totalAttempts || 0} attempt{(session.totalAttempts || 0) !== 1 ? 's' : ''}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default HistoryView;
