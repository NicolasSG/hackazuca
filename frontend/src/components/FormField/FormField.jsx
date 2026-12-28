import { useId } from "react";

// A labeled input with its error message below. The message is linked to the input, so screen
// readers read it with the field.
function FormField({ label, error, ...inputProps }) {
  const errorId = useId();
  return (
    <label className="form__field">
      <span className="form__label">{label}</span>
      <input
        className={`form__input${error ? " form__input_invalid" : ""}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        {...inputProps}
      />
      <span className="form__error" id={errorId}>{error}</span>
    </label>
  );
}

export default FormField;
