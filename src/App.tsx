import { lazy } from "react";
import { HashRouter, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";

const News = lazy(() => import("./pages/News"));
const Permissions = lazy(() => import("./pages/Permissions"));
const ArtistPage = lazy(() => import("./pages/ArtistPage"));
const Details = lazy(() => import("./pages/Details"));
const CharacterPage = lazy(() => import("./pages/CharacterPage"));
const ClassPage = lazy(() => import("./pages/ClassPage"));
const Schedule = lazy(() => import("./pages/Schedule"));
const Wheelspin = lazy(() => import("./pages/Wheelspin"));
const Settings = lazy(() => import("./pages/Settings"));
const Trash = lazy(() => import("./pages/Trash"));

export default function App() {
  return (
    <HashRouter>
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
