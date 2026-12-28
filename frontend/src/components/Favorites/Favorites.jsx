import { Link } from "react-router";
import HackathonList from "../HackathonList/HackathonList";
import { DEFAULT_SORT, PATHS } from "../../utils/config";
import { getToday, sortHackathons } from "../../utils/hackathons";

// The user's saved hackathons (a protected page), in the home page's default order: nearest
// deadline first, ended ones last. Removing one here takes its card away.
function Favorites({
  favorites, isLoading, error, onRetry, savedHackathonIds, pendingHackathonIds, onFavoriteClick,
}) {
  const today = getToday();
  const hackathons = sortHackathons(
    favorites.map((favorite) => favorite.hackathon),
    DEFAULT_SORT,
    today,
  );

  let content;
  if (isLoading) {
    content = (
      <div className="message">
        <p className="message__text">Carregando seus favoritos…</p>
      </div>
    );
  } else if (error) {
    content = (
      <div className="message">
        <p className="message__text" role="alert">{error}</p>
        <button className="message__action" type="button" onClick={onRetry}>Tentar de novo</button>
      </div>
    );
  } else if (hackathons.length === 0) {
    content = (
      <div className="message">
        <p className="message__text">
          Você ainda não salvou nenhum hackathon. Use “Favoritar” nos que quiser acompanhar.
        </p>
        <Link className="message__action" to={PATHS.home}>Ver os hackathons</Link>
      </div>
    );
  } else {
    content = (
      <>
        <p className="favorites__count" aria-live="polite">
          {`Você salvou ${hackathons.length} ${hackathons.length === 1 ? "hackathon" : "hackathons"}.`}
        </p>
        <HackathonList
          hackathons={hackathons}
          today={today}
          savedHackathonIds={savedHackathonIds}
          pendingHackathonIds={pendingHackathonIds}
          onFavoriteClick={onFavoriteClick}
        />
      </>
    );
  }

  return (
    <main className="content">
      <section className="favorites" aria-labelledby="favorites-title" aria-busy={isLoading}>
        <h1 className="favorites__title" id="favorites-title">Meus favoritos</h1>
        {content}
      </section>
    </main>
  );
}

export default Favorites;
