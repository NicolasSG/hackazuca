import Hero from "../Hero/Hero";
import Catalog from "../Catalog/Catalog";

// The home page: the hero and the hackathon list (loaded by App).
function Main({
  hackathons, isLoading, error, onRetry, savedHackathonIds, pendingHackathonIds, onFavoriteClick,
  onEditClick,
}) {
  return (
    <main className="content">
      <Hero />
      <Catalog
        hackathons={hackathons}
        isLoading={isLoading}
        error={error}
        onRetry={onRetry}
        savedHackathonIds={savedHackathonIds}
        pendingHackathonIds={pendingHackathonIds}
        onFavoriteClick={onFavoriteClick}
        onEditClick={onEditClick}
      />
    </main>
  );
}

export default Main;
