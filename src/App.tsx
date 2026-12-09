import { useEffect, useState } from "react";
import { HashRouter, Route, Routes } from "react-router-dom";
import LoadingScreen from "./components/LoadingScreen";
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
import Settings from "./pages/Settings";
import Trash from "./pages/Trash";

function useFontsReady(): boolean {
  const [ready, setReady] = useState(() => typeof document === "undefined" || !document.fonts);
  useEffect(() => {
    if (!document.fonts) return;
    let cancelled = false;
    document.fonts.ready.then(() => { if (!cancelled) setReady(true); }, () => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; };
  }, []);
  return ready;
}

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
          <Route path="/settings" element={<Settings />} />
          <Route path="/trash" element={<Trash />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
