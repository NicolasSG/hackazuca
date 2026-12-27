import { Navigate, Route, Routes } from "react-router";
import Header from "./Header/Header";
import Main from "./Main/Main";
import Favorites from "./Favorites/Favorites";
import HowWeCheck from "./HowWeCheck/HowWeCheck";
import Footer from "./Footer/Footer";
import { PATHS } from "../utils/config";

function App() {
  return (
    <div className="page">
      <Header />
      <Routes>
        <Route path={PATHS.home} element={<Main />} />
        <Route path={PATHS.favorites} element={<Favorites />} />
        <Route path={PATHS.howWeCheck} element={<HowWeCheck />} />
        {/* Any other address goes back to the home page. */}
        <Route path="*" element={<Navigate to={PATHS.home} replace />} />
      </Routes>
      <Footer />
    </div>
  );
}

export default App;
