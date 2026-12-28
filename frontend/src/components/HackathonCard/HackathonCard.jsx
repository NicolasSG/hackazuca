import { FORMAT_NAMES, STATUS_NAMES, TOPIC_NAMES } from "../../utils/config";
import {
  describeEventDates, describePlace, formatShortDate, getDurationRange, getMainDate, getStatus,
} from "../../utils/hackathons";

// How each situation's tag looks (card__tag_<modifier>).
const STATUS_TAG_MODIFIERS = {
  open: "highlighted",
  soon: "outlined",
  closed: "",
  finished: "faded",
};

const getTagClassName = (modifier) => (modifier ? `card__tag card__tag_${modifier}` : "card__tag");

// One hackathon in a list: the date that matters now, what the event is, its site, and the
// "Favoritar" button (App saves or removes it; logged out, it opens the signin popup).
function HackathonCard({
  hackathon, today, isSaved, isPending, onFavoriteClick,
}) {
  const {
    name, link, organizer, format, eligibility, prize, topics,
  } = hackathon;
  const status = getStatus(hackathon, today);
  const mainDate = getMainDate(hackathon, status, today);
  const shortDate = mainDate.date ? formatShortDate(mainDate.date) : null;
  const durationRange = getDurationRange(hackathon);
  const favoriteText = isSaved ? "Favoritado" : "Favoritar";

  let favoriteClassName = "card__favorite";
  if (isSaved) favoriteClassName += " card__favorite_saved";
  if (isPending) favoriteClassName += " card__favorite_pending";

  return (
    <article className="card">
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

      <div className="card__actions">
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
        {/* A toggle: aria-pressed tells whether it is saved. While the API answers, a click waits
            (aria-disabled, not disabled, so the keyboard focus stays on it). */}
        <button
          className={favoriteClassName}
          type="button"
          aria-pressed={isSaved}
          aria-disabled={isPending}
          aria-label={`${favoriteText}: ${name}`}
          onClick={() => onFavoriteClick(hackathon)}
        >
          <svg className="card__favorite-icon" width="18" height="18" viewBox="0 0 24 24" fill={isSaved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
          </svg>
          {favoriteText}
        </button>
      </div>
    </article>
  );
}

export default HackathonCard;
