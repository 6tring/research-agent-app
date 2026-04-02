import { useState } from 'react';

function SearchForm({ onSubmit, isLoading }) {
  const [topic, setTopic] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (topic.trim() && !isLoading) {
      onSubmit(topic.trim());
      setTopic('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="search-form">
      <input
        type="text"
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        placeholder="Enter a research topic (e.g., quantum computing, CRISPR gene editing)"
        className="search-input"
        disabled={isLoading}
      />
      <button
        type="submit"
        className="search-button"
        disabled={isLoading || !topic.trim()}
      >
        {isLoading ? 'Researching...' : 'Research'}
      </button>
    </form>
  );
}

export default SearchForm;
