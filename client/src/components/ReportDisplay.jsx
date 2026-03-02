function ReportDisplay({ report }) {
  const confidencePercent = report ? Math.round((report.confidence || 0) * 100) : 0;

  let confidenceClass = 'confidence-fill confidence-fill--low';
  if (confidencePercent >= 70) confidenceClass = 'confidence-fill confidence-fill--high';
  else if (confidencePercent >= 40) confidenceClass = 'confidence-fill confidence-fill--mid';

  return (
    <div className={`panel full-width ${report ? 'panel--success' : ''}`}>
      <div className="panel-header">
        <span className="panel-title">Validated Report</span>
      </div>
      {!report ? (
        <div className="panel-empty">No validated report yet</div>
      ) : (
        <div className="panel-body">
          <div className="report-topic">{report.topic}</div>
          <div className="report-summary">{report.summary}</div>

          <div className="report-section-title">Confidence: {confidencePercent}%</div>
          <div className="confidence-bar">
            <div className={confidenceClass} style={{ width: `${confidencePercent}%` }} />
          </div>

          <div className="report-section-title">Key Findings ({report.keyFindings?.length || 0})</div>
          {(report.keyFindings || []).map((finding, i) => (
            <div key={i} className="report-finding">
              {finding.finding}
              <div className="report-finding-meta">
                <span>Source #{finding.sourceIndex + 1}</span>
                <span>Confidence: {Math.round(finding.confidence * 100)}%</span>
              </div>
            </div>
          ))}

          <div className="report-section-title">Sources ({report.sources?.length || 0})</div>
          {(report.sources || []).map((source, i) => (
            <div key={i} className="report-source">
              <a href={source.url} target="_blank" rel="noopener noreferrer" className="report-source-link">
                {source.title}
              </a>
              <span className={`report-source-type report-source-type--${source.type}`}>
                {source.type}
              </span>
            </div>
          ))}

          <div className="report-section-title">Methodology</div>
          <div className="report-methodology">{report.methodology}</div>
        </div>
      )}
    </div>
  );
}

export default ReportDisplay;
