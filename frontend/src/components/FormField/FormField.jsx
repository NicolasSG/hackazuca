import { useId } from "react";

// A labeled field with its error message below. The message is linked to the field
// (aria-describedby) and kept out of the label, so screen readers read it once, after the
// field's name. `as` makes it a "textarea" or a "select" (with its options as children) instead
// of an input.
function FormField({
  label, error, as: Control = "input", children, ...controlProps
}) {
  const controlId = useId();
  const errorId = useId();
  let className = "form__input";
  if (Control === "textarea") className += " form__input_multiline";
  if (error) className += " form__input_invalid";
  return (
    <div className="form__field">
      <label className="form__label" htmlFor={controlId}>{label}</label>
      <Control
        id={controlId}
        className={className}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        {...controlProps}
      >
        {children}
      </Control>
      <span className="form__error" id={errorId}>{error}</span>
    </div>
  );
}

export default FormField;
