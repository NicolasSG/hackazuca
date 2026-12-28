import { MESSAGES } from "../../utils/config";

// A short message where a list would be: loading, a failure, or nothing to show. A failure
// (`isError`) is read out at once and, with `onRetry`, offers "Tentar de novo". Any other action
// (a button or a link) comes as `children`. `className` adds the page's own element, such as
// "catalog__message".
function Message({
  text, isError = false, onRetry, className = "", children,
}) {
  return (
    <div className={className ? `${className} message` : "message"}>
      <p className="message__text" role={isError ? "alert" : undefined}>{text}</p>
      {onRetry && (
        <button className="message__action" type="button" onClick={onRetry}>{MESSAGES.retry}</button>
      )}
      {children}
    </div>
  );
}

export default Message;
