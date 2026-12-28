// A message at the bottom of the screen for news that has no form to show it in: a failure,
// such as the saved login that could not be checked, or a decision saved on /admin.
function Notice({ message, onClose }) {
  return (
    <div className="notice" role="status">
      <p className="notice__text">{message}</p>
      <button className="notice__close" type="button" aria-label="Fechar aviso" onClick={onClose}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}

export default Notice;
