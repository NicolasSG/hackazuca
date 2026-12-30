import { useContext } from "react";
import CurrentUserContext from "../../contexts/CurrentUserContext";
import {
  ADMIN_ROLE, FORMAT_NAMES, STATUS_NAMES, STATUS_TAG_MODIFIERS, TOPIC_NAMES,
} from "../../utils/config";
import {
  describeEventDates, describePlace, formatShortDate, getDurationRange, getMainDate, getStatus,
} from "../../utils/hackathons";

const getTagClassName = (modifier) => (modifier ? `card__tag card__tag_${modifier}` : "card__tag");

// One hackathon in a list: the date that matters now, what the event is and its site. The heart
// in the top corner saves it (App saves or removes it; logged out, it opens the signin popup).
// Where a page passes onEditClick (the home page), an admin also gets a pencil in the bottom left
// corner, which opens the corrections form without going to /admin.
function HackathonCard({
  hackathon, today, isSaved, isPending, onFavoriteClick, onEditClick,
}) {
  const currentUser = useContext(CurrentUserContext);
  const canEdit = Boolean(onEditClick) && currentUser?.role === ADMIN_ROLE;
  const {
    name, link, organizer, format, eligibility, prize, topics,
  } = hackathon;
  const status = getStatus(hackathon, today);
  const mainDate = getMainDate(hackathon, status, today);
  const shortDate = mainDate.date ? formatShortDate(mainDate.date) : null;
  const durationRange = getDurationRange(hackathon);

  let favoriteClassName = "card__favorite";
  if (isSaved) favoriteClassName += " card__favorite_saved";
  if (isPending) favoriteClassName += " card__favorite_pending";

  return (
    <article className={canEdit ? "card card_editable" : "card"}>
      <p className="card__date">
        <span className="card__date-label">{mainDate.label}</span>
        {shortDate && (
          <time className="card__time" dateTime={mainDate.date}>
            <span className="card__day">{shortDate.dayMonth}</span>
            <span className="card__year">{shortDate.year}</span>
          </time>
        )}
      </p>

      <div className="card__body">
        <p className="card__place">{`Local: ${describePlace(hackathon)}`}</p>
        <h3 className="card__title">{name}</h3>
        {organizer && <p className="card__organizer">{`Organizado por ${organizer}`}</p>}
        <ul className="card__tags" aria-label="Características">
          <li className={getTagClassName(status ? STATUS_TAG_MODIFIERS[status] : "unknown")}>
            {status ? STATUS_NAMES[status] : "Situação não informada"}
          </li>
          <li className={getTagClassName(durationRange ? "" : "unknown")}>
            {durationRange ? durationRange.label : "Duração não informada"}
          </li>
          <li className={getTagClassName(FORMAT_NAMES[format] ? "" : "unknown")}>
            {FORMAT_NAMES[format] ?? "Formato não informado"}
          </li>
        </ul>
        {topics?.length > 0 && (
          <ul className="card__topics" aria-label="Temas">
            {topics.map((topic) => (
              <li className="card__topic" key={topic}>{TOPIC_NAMES[topic] ?? topic}</li>
            ))}
          </ul>
        )}
        <dl className="card__details">
          <dt className="card__term">Evento</dt>
          <dd className="card__description">{describeEventDates(hackathon)}</dd>
          {eligibility && (
            <>
              <dt className="card__term">Quem pode</dt>
              <dd className="card__description">{eligibility}</dd>
            </>
          )}
          {prize && (
            <>
              <dt className="card__term">Premiação</dt>
              <dd className="card__description">{prize}</dd>
            </>
          )}
        </dl>
      </div>

      <footer className="card__actions">
        <a
          className="card__link"
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Ver no site do evento: ${name} (abre em outra aba)`}
        >
          Ver no site do evento
          <svg className="card__link-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
          </svg>
        </a>
        {/* A toggle: its name stays the same and aria-pressed tells whether it is saved. While
            the API answers, a click waits (aria-disabled, not disabled, so the keyboard focus
            stays on it). It sits in the top corner of the card (card.css). */}
        <button
          className={favoriteClassName}
          type="button"
          aria-pressed={isSaved}
          aria-disabled={isPending}
          aria-label={`Favoritar ${name}`}
          title={isSaved ? "Remover dos favoritos" : "Favoritar"}
          onClick={() => onFavoriteClick(hackathon)}
        >
          <svg className="card__favorite-icon" width="26" height="26" viewBox="0 0 24 24" fill={isSaved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
          </svg>
        </button>
      </footer>

      {/* A child of the card itself, so the card's grid can put it in the bottom left corner
          (card.css). Last in the page order, after the link and the heart. */}
      {canEdit && (
        <button
          className="card__edit"
          type="button"
          aria-label={`Editar ${name}`}
          title="Editar evento"
          onClick={() => onEditClick(hackathon)}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
          </svg>
        </button>
      )}
    </article>
  );
}

export default HackathonCard;
