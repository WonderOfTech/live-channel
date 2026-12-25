import { HashRouter, Route, Routes } from "react-router-dom";
import LoadingScreen from "./components/LoadingScreen";
import { useFontsReady } from "./lib/useFontsReady";
import { useDelayedFlag } from "./lib/useDelayedFlag";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import News from "./pages/News";
import Permissions from "./pages/Permissions";
import ArtistPage from "./pages/ArtistPage";
import Details from "./pages/Details";
import CharacterPage from "./pages/CharacterPage";
import ClassPage from "./pages/ClassPage";
import Schedule from "./pages/Schedule";
import Wheelspin from "./pages/Wheelspin";
import Settings from "./pages/Settings";
import Trash from "./pages/Trash";

export default function App() {
  const fontsReady = useFontsReady();
  const showLoading = useDelayedFlag(!fontsReady);
  return (
    <HashRouter>
      <LoadingScreen visible={showLoading} />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/news" element={<News />} />
          <Route path="/permissions" element={<Permissions />} />
          <Route path="/permissions/:handle" element={<ArtistPage />} />
          <Route path="/details" element={<Details />} />
          <Route path="/details/:slug" element={<CharacterPage />} />
          <Route path="/class" element={<ClassPage />} />
          <Route path="/schedule" element={<Schedule />} />
          <Route path="/wheelspin" element={<Wheelspin />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/trash" element={<Trash />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
