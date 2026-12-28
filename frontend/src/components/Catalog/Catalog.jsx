import { useState } from "react";
import HackathonFilters from "../HackathonFilters/HackathonFilters";
import HackathonCard from "../HackathonCard/HackathonCard";
import { NO_FILTERS, SORT_OPTIONS } from "../../utils/config";
import { getToday, matchesFilters, sortHackathons } from "../../utils/hackathons";

// The hackathon list on the home page. The API returns every approved hackathon; the filters and
// the sort order are applied here, in the browser.
function Catalog({
  hackathons, isLoading, error, onRetry,
}) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sortBy, setSortBy] = useState(SORT_OPTIONS[0].value);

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
    content = (
      <div className="catalog__message catalog__message_wide">
        <p className="catalog__message-text">Carregando hackathons…</p>
      </div>
    );
  } else if (error) {
    content = (
      <div className="catalog__message catalog__message_wide">
        <p className="catalog__message-text" role="alert">{error}</p>
        <button className="catalog__action" type="button" onClick={onRetry}>Tentar de novo</button>
      </div>
    );
  } else if (hackathons.length === 0) {
    content = (
      <div className="catalog__message catalog__message_wide">
        <p className="catalog__message-text">Ainda não há hackathons por aqui. Volte em breve.</p>
      </div>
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
            <ul className="catalog__list">
              {shownHackathons.map((hackathon) => (
                <li className="catalog__item" key={hackathon._id}>
                  <HackathonCard hackathon={hackathon} today={today} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="catalog__message">
              <p className="catalog__message-text">Nenhum hackathon com esses filtros.</p>
              <button className="catalog__action" type="button" onClick={clearFilters}>Limpar filtros</button>
            </div>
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
