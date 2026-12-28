import { createContext } from "react";

// The logged-in user ({ _id, email, name, role }), or null when nobody is logged in. App holds
// the value in its state and provides it to every component.
const CurrentUserContext = createContext(null);

export default CurrentUserContext;
