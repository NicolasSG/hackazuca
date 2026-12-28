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

// One hackathon in a list: the date that matters now, what the event is, and its site.
function HackathonCard({ hackathon, today }) {
  const {
    name, link, organizer, format, eligibility, prize, topics,
  } = hackathon;
  const status = getStatus(hackathon, today);
  const mainDate = getMainDate(hackathon, status, today);
  const shortDate = mainDate.date ? formatShortDate(mainDate.date) : null;
  const durationRange = getDurationRange(hackathon);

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
      </div>
    </article>
  );
}

export default HackathonCard;
