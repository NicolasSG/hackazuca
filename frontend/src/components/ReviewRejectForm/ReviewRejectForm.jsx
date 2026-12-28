import { useEffect, useRef } from "react";
import FormField from "../FormField/FormField";
import useFormValidation from "../../hooks/useFormValidation";
import { validateRejection } from "../../utils/validation";

// Opens under an event's "Rejeitar" button. The reason is optional and stays with the event, for
// the admin only.
function ReviewRejectForm({
  id, name, isSaving, serverError, onSubmit, onCancel,
}) {
  const {
    values, errors, isValid, handleChange, handleBlur,
  } = useFormValidation({ reason: "" }, validateRejection);
  const reasonRef = useRef(null);

  useEffect(() => {
    reasonRef.current.focus();
  }, []);

  function handleSubmit(evt) {
    evt.preventDefault();
    const reason = values.reason.trim();
    // The API takes no empty reason: without one, the field is left out.
    onSubmit(reason ? { status: "rejected", rejectionReason: reason } : { status: "rejected" });
  }

  return (
    <form className="form review__form" id={id} aria-label={`Rejeitar ${name}`} noValidate onSubmit={handleSubmit}>
      <FormField
        as="textarea"
        label="Motivo (opcional, só você vê)"
        name="reason"
        rows={3}
        ref={reasonRef}
        value={values.reason}
        error={errors.reason}
        onChange={handleChange}
        onBlur={handleBlur}
      />
      {serverError && <p className="form__server-error" role="alert">{serverError}</p>}
      <div className="review__form-actions">
        <button
          className="review__button review__button_danger"
          type="submit"
          disabled={!isValid || isSaving}
        >
          {isSaving ? "Rejeitando…" : "Rejeitar evento"}
        </button>
        <button className="review__button" type="button" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}

export default ReviewRejectForm;
