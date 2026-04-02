function HomeView({ sessions, onSelectSession, onNavigate }) {
  const recentSessions = sessions.slice(0, 4);

  return (
    <div className="panel">
      <div className="panel-body">
        <div className="home-view">
          <div className="home-hero">
            <h2 className="home-headline">Evidence-backed research powered by a self-healing AI pipeline</h2>
            <p className="home-subtext">
              Enter a research topic in the search bar above. ProofStack gathers evidence from Wikipedia and arXiv,
              generates a structured report, then validates every claim through a multi-phase audit. When issues are
              found, the pipeline automatically repairs and re-validates until the report meets quality standards.
            </p>
          </div>

          <div className="home-steps">
            <div className="home-step">
              <div className="home-step-number">1</div>
              <div className="home-step-content">
                <h3 className="home-step-title">Producer</h3>
                <p className="home-step-desc">Gathers evidence from academic and encyclopedic sources, then generates a structured research report with citations.</p>
              </div>
            </div>
            <div className="home-step-arrow">→</div>
            <div className="home-step">
              <div className="home-step-number">2</div>
              <div className="home-step-content">
                <h3 className="home-step-title">Auditor</h3>
                <p className="home-step-desc">Validates the report against three checks — schema compliance, source grounding, and internal consistency.</p>
              </div>
            </div>
            <div className="home-step-arrow">→</div>
            <div className="home-step">
              <div className="home-step-number">3</div>
              <div className="home-step-content">
                <h3 className="home-step-title">Repairer</h3>
                <p className="home-step-desc">Fixes audit failures automatically and resubmits for validation, repeating until the report passes or max attempts are reached.</p>
              </div>
            </div>
          </div>

          <div className="home-actions">
            <button className="home-action-btn" onClick={() => onNavigate('history')}>
              View Session History
            </button>
          </div>

          {recentSessions.length > 0 && (
            <div className="home-recent">
              <h3 className="home-recent-title">Recent Searches</h3>
              <div className="home-recent-list">
                {recentSessions.map(session => (
                  <div
                    key={session._id}
                    className="home-recent-item"
                    onClick={() => onSelectSession(session._id)}
                  >
                    <span className="home-recent-topic">{session.topic}</span>
                    <div className="home-recent-meta">
                      <span className={`badge ${session.status === 'completed' ? 'badge--pass' : 'badge--fail'}`}>
                        {session.status.toUpperCase()}
                      </span>
                      <span className="home-recent-date">{new Date(session.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default HomeView;
