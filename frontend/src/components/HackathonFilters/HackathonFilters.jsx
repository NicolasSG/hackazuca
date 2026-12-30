import { useState } from "react";
import { ALL_OPTION, FILTER_GROUPS, MESSAGES } from "../../utils/config";

// The filter column: one group per filter (one choice each, as radio buttons shown as pills),
// how many hackathons are shown, and a button that clears the filters. On phones the groups wait
// behind a "Filtros" button that says how many are on, so the cards come first (filters.css);
// on larger screens the button is hidden and the groups always show.
function HackathonFilters({
  filters, onChange, onClear, shownCount, totalCount,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const activeCount = FILTER_GROUPS.filter(({ name }) => filters[name] !== ALL_OPTION).length;

  let toggleClassName = "filters__toggle";
  if (isOpen) toggleClassName += " filters__toggle_open";
  if (activeCount > 0) toggleClassName += " filters__toggle_active";

  return (
    <aside className="catalog__filters filters" aria-label="Filtros">
      <button
        className={toggleClassName}
        type="button"
        aria-expanded={isOpen}
        aria-controls="filters-panel"
        onClick={() => setIsOpen((open) => !open)}
      >
        {activeCount > 0 ? `Filtros (${activeCount})` : "Filtros"}
        <svg className="filters__toggle-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div className={`filters__panel${isOpen ? " filters__panel_open" : ""}`} id="filters-panel">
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
      </div>
      <div className="filters__summary">
        <p className="filters__count" aria-live="polite">
          {`Mostrando ${shownCount} de ${totalCount} ${totalCount === 1 ? "hackathon" : "hackathons"}`}
        </p>
        {activeCount > 0 && (
          <button className="filters__clear" type="button" onClick={onClear}>{MESSAGES.clearFilters}</button>
        )}
      </div>
    </aside>
  );
}

export default HackathonFilters;
