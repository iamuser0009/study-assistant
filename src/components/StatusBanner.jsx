export function LoadingBanner() {
  return (
    <div className="banner banner--loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      Generating your study set…
    </div>
  );
}

export function ErrorBanner({ message, details, onRetry }) {
  return (
    <div className="banner banner--error" role="alert">
      <div>
        <strong>Something went wrong.</strong>
        <p>{message}</p>
        {details && details.length > 0 && (
          <details>
            <summary>Details</summary>
            <ul>
              {details.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <button className="btn btn--secondary" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}

export function EmptyState() {
  return (
    <div className="banner banner--empty">
      Paste some notes above and hit <strong>Generate</strong> to build flashcards and a quiz.
    </div>
  );
}
