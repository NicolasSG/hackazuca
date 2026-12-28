import { useId } from "react";

// A labeled field with its error message below. The message is linked to the field, so screen
// readers read it with the field. `as` makes it a "textarea" or a "select" (with its options as
// children) instead of an input.
function FormField({
  label, error, as: Control = "input", children, ...controlProps
}) {
  const errorId = useId();
  let className = "form__input";
  if (Control === "textarea") className += " form__input_multiline";
  if (error) className += " form__input_invalid";
  return (
    <label className="form__field">
      <span className="form__label">{label}</span>
      <Control
        className={className}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        {...controlProps}
      >
        {children}
      </Control>
      <span className="form__error" id={errorId}>{error}</span>
    </label>
  );
}

export default FormField;
