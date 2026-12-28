import { useId, useRef, useState } from "react";
import ReviewEditForm from "../ReviewEditForm/ReviewEditForm";
import ReviewRejectForm from "../ReviewRejectForm/ReviewRejectForm";
import {
  MESSAGES, RECOMMENDATION_NAMES, REVIEW_FIELD_LABELS, REVIEW_FIELDS, REVIEW_STATUS_NAMES,
  SOURCE_NAMES, TOPIC_NAMES,
} from "../../utils/config";
import {
  describeField, formatMoment, getEvidence, getOpenSuggestions,
} from "../../utils/review";

// What the fields column says when the reviewer AI quoted nothing for a field.
function describeMissingEvidence(name) {
  if (name === "link") return "";
  if (name === "summary") return "Escrito pela IA revisora, não é citação.";
  return "Sem trecho.";
}

// One stored event on the review page: what the reviewer AI recommended and why, the warnings
// (rejected, possible duplicate, dates that changed in the source), every field next to the
// quote that supports it, and the admin's actions. The actions depend on the status: a pending
// event can be approved or rejected, an approved one rejected, a rejected one approved, and any
// of them corrected. "Rejeitar" and "Corrigir dados" open a form below the buttons.
function ReviewItem({ hackathon, onReview }) {
  const titleId = useId();
  const formId = useId();
  const [openForm, setOpenForm] = useState(null); // "reject", "edit" or null
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  // Changes at once, so a second click that comes before React draws the disabled buttons does
  // not send the request again. The buttons that open a form stay enabled while saving: the
  // focus goes back to them when the form closes.
  const isSavingRef = useRef(false);
  const rejectButtonRef = useRef(null);
  const editButtonRef = useRef(null);

  const { review, status } = hackathon;
  // While the corrections form is open, "Aprovar" and "Aplicar" wait: saving either one closes
  // the form, and its unsaved edits would be lost.
  const isEditing = openForm === "edit";
  const suggestions = getOpenSuggestions(hackathon);
  const duplicate = hackathon.possibleDuplicateOf;
  const openerRefs = { reject: rejectButtonRef, edit: editButtonRef };

  function closeForm() {
    // The button that opened the form gets the focus back, instead of the page.
    openerRefs[openForm]?.current?.focus();
    setOpenForm(null);
    setError("");
  }

  function toggleForm(name) {
    setOpenForm((current) => (current === name ? null : name));
    setError("");
  }

  // Sends a decision or a correction. A form closes once it is saved; on a failure it stays open
  // with the API's message. When the status changes, App takes the event off this tab.
  function save(changes) {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    setError("");
    onReview(hackathon, changes)
      .then(() => {
        if (openForm) closeForm();
      })
      .finally(() => {
        isSavingRef.current = false;
        setIsSaving(false);
      })
      .catch((err) => setError(err.message));
  }

  let rejection = null;
  if (status === "rejected") {
    const rejectionSource = hackathon.rejectedBy === "rule" ? "pela regra da coleta" : "na revisão";
    rejection = (
      <p className="review__alert">
        <strong>{`Rejeitado ${rejectionSource}`}</strong>
        {hackathon.rejectionReason ? `: ${hackathon.rejectionReason}` : ", sem motivo informado."}
      </p>
    );
  }

  return (
    <article className="review" aria-labelledby={titleId}>
      <header className="review__header">
        <p className="review__meta">
          {`Encontrado em ${formatMoment(hackathon.createdAt)} · ${new URL(hackathon.link).hostname}`}
        </p>
        <h2 className="review__title" id={titleId}>
          <a className="review__title-link" href={hackathon.link} target="_blank" rel="noopener noreferrer">
            {hackathon.name}
          </a>
        </h2>
        {hackathon.organizer && <p className="review__organizer">{hackathon.organizer}</p>}
      </header>

      {review ? (
        <div className={`review__verdict review__verdict_${review.recommendation}`}>
          <p className="review__badge">{`Parecer da IA: ${RECOMMENDATION_NAMES[review.recommendation]}`}</p>
          {review.reason && <p className="review__reason">{review.reason}</p>}
          <p className="review__source">
            {`Fonte lida: ${SOURCE_NAMES[review.source]}${review.model ? ` · ${review.model}` : ""}`}
          </p>
        </div>
      ) : (
        <div className="review__verdict">
          <p className="review__badge">Sem parecer da IA</p>
        </div>
      )}

      {rejection}
      {duplicate?.name && (
        <p className="review__alert">
          {"Talvez seja o mesmo evento que "}
          <a className="review__alert-link" href={duplicate.link} target="_blank" rel="noopener noreferrer">
            {duplicate.name}
          </a>
          {` (${REVIEW_STATUS_NAMES[duplicate.status]}). Compare os dois antes de aprovar.`}
        </p>
      )}

      {suggestions.length > 0 && (
        <section className="review__suggestions" aria-labelledby={`${titleId}-suggestions`}>
          <h3 className="review__subtitle" id={`${titleId}-suggestions`}>Datas que mudaram na fonte</h3>
          <ul className="review__suggestion-list">
            {suggestions.map((change) => {
              const label = REVIEW_FIELD_LABELS[change.field] ?? change.field;
              const suggestedText = describeField({ [change.field]: change.suggestedValue }, change.field)
                || MESSAGES.notInformed;
              return (
                <li className="review__suggestion" key={`${change.field}-${change.suggestedValue}`}>
                  <div className="review__suggestion-body">
                    <p className="review__suggestion-text">
                      <strong>{label}</strong>
                      {`: salvo ${describeField(hackathon, change.field) || MESSAGES.notInformed}, na fonte ${suggestedText}`}
                      {` (visto em ${formatMoment(change.foundAt)}).`}
                    </p>
                    {change.quote && <q className="review__quote review__quote_block">{change.quote}</q>}
                  </div>
                  <button
                    className="review__button"
                    type="button"
                    disabled={isSaving || isEditing}
                    aria-label={`Aplicar ${label}: ${suggestedText}`}
                    onClick={() => save({ [change.field]: change.suggestedValue })}
                  >
                    Aplicar
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <details className="review__details" open={status === "pending"}>
        <summary className="review__details-summary">Dados salvos e trechos da fonte</summary>
        <table className="review__table">
          <colgroup className="review__columns">
            <col className="review__col review__col_label" />
            <col className="review__col review__col_value" />
            <col className="review__col" />
          </colgroup>
          <thead className="review__table-head">
            <tr>
              <th className="review__cell review__cell_head" scope="col">Campo</th>
              <th className="review__cell review__cell_head" scope="col">Valor salvo</th>
              <th className="review__cell review__cell_head" scope="col">Trecho da fonte</th>
            </tr>
          </thead>
          <tbody className="review__table-body">
            {REVIEW_FIELDS.map(({ name, label }) => {
              const value = describeField(hackathon, name);
              const evidence = getEvidence(hackathon, name);
              let shownValue = <span className="review__empty">{MESSAGES.notInformed}</span>;
              if (value && name === "link") {
                shownValue = (
                  <a className="review__value-link" href={value} target="_blank" rel="noopener noreferrer">
                    {value}
                  </a>
                );
              } else if (value) {
                shownValue = value;
              }
              return (
                <tr className="review__row" key={name}>
                  <th className="review__cell review__cell_label" scope="row">{label}</th>
                  <td className="review__cell">{shownValue}</td>
                  <td className="review__cell review__cell_evidence">
                    {evidence.length === 0 && (
                      <span className="review__empty">{describeMissingEvidence(name)}</span>
                    )}
                    {evidence.map((item) => {
                      // The AI read another value than the one saved (the collector keeps the
                      // search's value when the quote was not confirmed).
                      const hasOtherValue = name !== "topics" && item.value && item.value !== hackathon[name];
                      return (
                        <p className="review__evidence" key={`${item.value}-${item.quote}`}>
                          {name === "topics" && `${TOPIC_NAMES[item.value] ?? item.value}: `}
                          <q className="review__quote">{item.quote}</q>
                          {hasOtherValue && (
                            <span className="review__evidence-note">
                              {`A IA leu: ${describeField({ [name]: item.value }, name)}.`}
                            </span>
                          )}
                          {!item.confirmed && (
                            <span className="review__evidence-note review__evidence-note_warning">
                              Este trecho não foi encontrado na fonte.
                            </span>
                          )}
                        </p>
                      );
                    })}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </details>

      <div className="review__actions">
        {status !== "approved" && (
          <button
            className="review__button review__button_primary"
            type="button"
            disabled={isSaving || isEditing}
            onClick={() => save({ status: "approved" })}
          >
            {status === "pending" ? "Aprovar" : "Aprovar mesmo assim"}
          </button>
        )}
        {status !== "rejected" && (
          <button
            className={`review__button${openForm === "reject" ? " review__button_active" : ""}`}
            type="button"
            ref={rejectButtonRef}
            aria-expanded={openForm === "reject"}
            aria-controls={openForm === "reject" ? formId : undefined}
            onClick={() => toggleForm("reject")}
          >
            Rejeitar
          </button>
        )}
        <button
          className={`review__button${openForm === "edit" ? " review__button_active" : ""}`}
          type="button"
          ref={editButtonRef}
          aria-expanded={openForm === "edit"}
          aria-controls={openForm === "edit" ? formId : undefined}
          onClick={() => toggleForm("edit")}
        >
          Corrigir dados
        </button>
      </div>

      {!openForm && error && <p className="review__error" role="alert">{error}</p>}
      {openForm === "reject" && (
        <ReviewRejectForm
          id={formId}
          name={hackathon.name}
          isSaving={isSaving}
          serverError={error}
          onSubmit={save}
          onCancel={closeForm}
        />
      )}
      {openForm === "edit" && (
        <ReviewEditForm
          id={formId}
          hackathon={hackathon}
          isSaving={isSaving}
          serverError={error}
          onSubmit={save}
          onCancel={closeForm}
        />
      )}
    </article>
  );
}

export default ReviewItem;
