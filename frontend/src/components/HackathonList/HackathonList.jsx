import HackathonCard from "../HackathonCard/HackathonCard";

// A list of hackathon cards, on the home page and on /favoritos. `savedHackathonIds` and
// `pendingHackathonIds` come from App: which ones the user saved, and which wait for the API.
// `onEditClick` comes only from the home page, where an admin can correct an event.
function HackathonList({
  hackathons, today, savedHackathonIds, pendingHackathonIds, onFavoriteClick, onEditClick,
}) {
  return (
    <ul className="cards">
      {hackathons.map((hackathon) => (
        <li className="cards__item" key={hackathon._id}>
          <HackathonCard
            hackathon={hackathon}
            today={today}
            isSaved={savedHackathonIds.includes(hackathon._id)}
            isPending={pendingHackathonIds.includes(hackathon._id)}
            onFavoriteClick={onFavoriteClick}
            onEditClick={onEditClick}
          />
        </li>
      ))}
    </ul>
  );
}

export default HackathonList;
