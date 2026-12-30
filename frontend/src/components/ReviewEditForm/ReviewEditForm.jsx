import { useEffect, useId, useRef } from "react";
import FormField from "../FormField/FormField";
import useFormValidation from "../../hooks/useFormValidation";
import {
  DATE_FIELDS, FORMAT_NAMES, MAX_TOPICS, REVIEW_FIELD_LABELS, TOPIC_NAMES,
} from "../../utils/config";
import { getEditChanges, getEditValues } from "../../utils/review";
import { validateReviewDates, validateReviewEdit } from "../../utils/validation";

// Opens under an event's "Corrigir dados" button on /admin, or in a popup from a card on the home
// page (`isInPopup`, without the gray box), filled with the stored values. Only the fields that
// changed are sent, so saving does not touch the rest; the status stays as it is.
function ReviewEditForm({
  id, hackathon, isSaving, serverError, onSubmit, onCancel, isInPopup = false,
}) {
  const {
    values, errors, isValid, handleChange, handleBlur, setFieldValue,
  } = useFormValidation(getEditValues(hackathon), validateReviewEdit);
  const topicsHintId = useId();
  const nameRef = useRef(null);

  // The dates are checked as soon as they change (a picked date is not "being typed"), each end
  // against its start.
  const dateErrors = validateReviewDates(values);
  const hasDateError = Object.values(dateErrors).some(Boolean);
  const changes = getEditChanges(values, hackathon);
  const hasChanges = Object.keys(changes).length > 0;
  const chosenTopics = values.topics.map((topic) => TOPIC_NAMES[topic] ?? topic).join(", ");

  useEffect(() => {
    nameRef.current.focus();
  }, []);

  // A topic checked goes to the end of the list: the cards show the topics in this order.
  function handleTopicChange(evt) {
    const { value, checked } = evt.target;
    setFieldValue(
      "topics",
      checked ? [...values.topics, value] : values.topics.filter((topic) => topic !== value),
    );
  }

  function handleSubmit(evt) {
    evt.preventDefault();
    onSubmit(changes);
  }

  // The props every text field shares.
  const getFieldProps = (name) => ({
    name,
    label: REVIEW_FIELD_LABELS[name],
    value: values[name],
    error: errors[name],
    onChange: handleChange,
    onBlur: handleBlur,
  });

  return (
    <form className={isInPopup ? "form" : "form review__form"} id={id} aria-label={`Corrigir ${hackathon.name}`} noValidate onSubmit={handleSubmit}>
      <FormField {...getFieldProps("name")} ref={nameRef} required />
      <FormField {...getFieldProps("link")} type="url" required />
      <FormField {...getFieldProps("organizer")} />
      <div className="form__row">
        <FormField {...getFieldProps("format")} as="select">
          <option value="">Não informado</option>
          {Object.entries(FORMAT_NAMES).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </FormField>
        <FormField {...getFieldProps("city")} />
        <FormField {...getFieldProps("state")} />
      </div>
      <FormField {...getFieldProps("eligibility")} as="textarea" rows={2} />

      <fieldset className="form__group">
        <legend className="form__legend">Datas</legend>
        <div className="form__row">
          {DATE_FIELDS.map((name) => (
            <FormField key={name} {...getFieldProps(name)} type="date" error={dateErrors[name]} />
          ))}
        </div>
      </fieldset>

      <fieldset className="form__group" aria-describedby={topicsHintId}>
        <legend className="form__legend">{REVIEW_FIELD_LABELS.topics}</legend>
        <p className="form__hint" id={topicsHintId}>
          {`Até ${MAX_TOPICS}, na ordem em que aparecem no site: ${chosenTopics || "nenhum escolhido"}.`}
        </p>
        <div className="form__options">
          {Object.entries(TOPIC_NAMES).map(([value, label]) => (
            <label className="form__option" key={value}>
              <input
                className="form__checkbox"
                type="checkbox"
                name="topics"
                value={value}
                checked={values.topics.includes(value)}
                onChange={handleTopicChange}
              />
              {label}
            </label>
          ))}
        </div>
        <p className="form__error" role="alert">{errors.topics}</p>
      </fieldset>

      <FormField {...getFieldProps("prize")} />
      <FormField {...getFieldProps("summary")} as="textarea" rows={4} />

      {serverError && <p className="form__server-error" role="alert">{serverError}</p>}
      <div className="review__form-actions">
        <button
          className="review__button review__button_primary"
          type="submit"
          disabled={!isValid || hasDateError || !hasChanges || isSaving}
        >
          {isSaving ? "Salvando…" : "Salvar correções"}
        </button>
        <button className="review__button" type="button" onClick={onCancel}>Cancelar</button>
        {!hasChanges && <p className="review__form-note">Nada foi alterado ainda.</p>}
      </div>
    </form>
  );
}

export default ReviewEditForm;
