import { ALL_OPTION, FILTER_GROUPS, MESSAGES } from "../../utils/config";

// The filter column: one group per filter (one choice each, as radio buttons shown as pills),
// how many hackathons are shown, and a button that clears the filters.
function HackathonFilters({
  filters, onChange, onClear, shownCount, totalCount,
}) {
  const hasFilters = FILTER_GROUPS.some(({ name }) => filters[name] !== ALL_OPTION);

  return (
    <aside className="catalog__filters filters" aria-label="Filtros">
      {FILTER_GROUPS.map((group) => (
        <fieldset className="filters__group" key={group.name}>
          <legend className="filters__legend">{group.legend}</legend>
          {[{ value: ALL_OPTION, label: group.allLabel }, ...group.options].map((option) => (
            <label className="filters__option" key={option.value}>
              <input
                className="filters__input"
                type="radio"
                name={`filter-${group.name}`}
                value={option.value}
                checked={filters[group.name] === option.value}
                onChange={() => onChange(group.name, option.value)}
              />
              <span className="filters__pill">{option.label}</span>
            </label>
          ))}
        </fieldset>
      ))}
      <div className="filters__summary">
        <p className="filters__count" aria-live="polite">
          {`Mostrando ${shownCount} de ${totalCount} ${totalCount === 1 ? "hackathon" : "hackathons"}`}
        </p>
        {hasFilters && (
          <button className="filters__clear" type="button" onClick={onClear}>{MESSAGES.clearFilters}</button>
        )}
      </div>
    </aside>
  );
}

export default HackathonFilters;
