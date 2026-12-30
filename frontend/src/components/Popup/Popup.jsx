import { useEffect, useLayoutEffect, useRef } from "react";

// A modal window. App renders it only while it is open, so its listeners are added when it
// appears and removed when it goes away. It closes with the X button, the Escape key or a
// click outside the window. `isWide` gives room to a long form (the corrections of an event).
function Popup({
  title, isWide = false, onClose, children,
}) {
  const windowRef = useRef(null);

  useEffect(() => {
    function handleEscape(evt) {
      if (evt.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  // The focus goes back to where it was (usually the button that opened it) when the popup
  // closes. A layout effect runs before every useEffect inside the popup, so the opener is kept
  // before a form there moves the focus to its first field (the corrections form does).
  useLayoutEffect(() => {
    const opener = document.activeElement;
    return () => opener?.focus?.();
  }, []);

  // The first field gets the focus when the popup opens.
  useEffect(() => {
    windowRef.current.querySelector("input")?.focus();
  }, []);

  // mousedown, not click: selecting text in a field and releasing outside must not close it.
  function handleOverlayMouseDown(evt) {
    if (evt.target === evt.currentTarget) onClose();
  }

  return (
    <div className="popup" onMouseDown={handleOverlayMouseDown}>
      <div className={`popup__window${isWide ? " popup__window_wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby="popup-title" ref={windowRef}>
        <button className="popup__close" type="button" aria-label="Fechar" onClick={onClose}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <h2 className="popup__title" id="popup-title">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export default Popup;
