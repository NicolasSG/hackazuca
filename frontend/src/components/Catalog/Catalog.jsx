import { useState } from "react";
import HackathonFilters from "../HackathonFilters/HackathonFilters";
import HackathonList from "../HackathonList/HackathonList";
import Message from "../Message/Message";
import {
  DEFAULT_SORT, MESSAGES, NO_FILTERS, SORT_OPTIONS,
} from "../../utils/config";
import { getToday, matchesFilters, sortHackathons } from "../../utils/hackathons";

// The hackathon list on the home page. The API returns every approved hackathon; the filters and
// the sort order are applied here, in the browser.
function Catalog({
  hackathons, isLoading, error, onRetry, savedHackathonIds, pendingHackathonIds, onFavoriteClick,
  onEditClick,
}) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sortBy, setSortBy] = useState(DEFAULT_SORT);

  const today = getToday();
  const shownHackathons = sortHackathons(
    hackathons.filter((hackathon) => matchesFilters(hackathon, filters, today)),
    sortBy,
    today,
  );

  function handleFilterChange(name, value) {
    setFilters((current) => ({ ...current, [name]: value }));
  }

  function clearFilters() {
    setFilters(NO_FILTERS);
  }

  let content;
  if (isLoading) {
    content = <Message className="catalog__message" text="Carregando hackathons…" />;
  } else if (error) {
    content = <Message className="catalog__message" text={error} isError onRetry={onRetry} />;
  } else if (hackathons.length === 0) {
    content = (
      <Message className="catalog__message" text="Ainda não há hackathons por aqui. Volte em breve." />
    );
  } else {
    content = (
      <>
        <HackathonFilters
          filters={filters}
          onChange={handleFilterChange}
          onClear={clearFilters}
          shownCount={shownHackathons.length}
          totalCount={hackathons.length}
        />
        <div className="catalog__results">
          <div className="catalog__sort">
            <label className="catalog__sort-label" htmlFor="catalog-sort">Ordenar por</label>
            <select
              className="catalog__sort-select"
              id="catalog-sort"
              value={sortBy}
              onChange={(evt) => setSortBy(evt.target.value)}
            >
              {SORT_OPTIONS.map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          {shownHackathons.length > 0 ? (
            <HackathonList
              hackathons={shownHackathons}
              today={today}
              savedHackathonIds={savedHackathonIds}
              pendingHackathonIds={pendingHackathonIds}
              onFavoriteClick={onFavoriteClick}
              onEditClick={onEditClick}
            />
          ) : (
            <Message text="Nenhum hackathon com esses filtros.">
              <button className="message__action" type="button" onClick={clearFilters}>
                {MESSAGES.clearFilters}
              </button>
            </Message>
          )}
        </div>
      </>
    );
  }

  return (
    <section className="catalog" aria-labelledby="catalog-title" aria-busy={isLoading}>
      <h2 className="catalog__title" id="catalog-title">Próximos hackathons</h2>
      {content}
    </section>
  );
}

export default Catalog;
