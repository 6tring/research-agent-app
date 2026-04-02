function SessionDropdown({ sessions, activeSessionId, onSelectSession, onNewResearch, isLoading }) {
  function handleChange(e) {
    const value = e.target.value;
    if (value === 'new') {
      onNewResearch();
    } else {
      onSelectSession(value);
    }
  }

  return (
    <select
      className="session-dropdown"
      value={activeSessionId || 'new'}
      onChange={handleChange}
      disabled={isLoading}
    >
      <option value="new">New Research</option>
      {sessions.map(session => (
        <option key={session._id} value={session._id}>
          {session.topic} — {new Date(session.createdAt).toLocaleDateString()}
        </option>
      ))}
    </select>
  );
}

export default SessionDropdown;
