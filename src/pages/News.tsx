import { useCallback, useEffect, useState } from "react";
import AddPostDialog from "../components/AddPostDialog";
import PageLoading from "../components/PageLoading";
import PostCard from "../components/PostCard";
import XTimeline from "../components/XTimeline";
import { listPosts, type Post } from "../lib/api";

const TABS = [
  { source: "uma_jp", label: "Uma Musume JP", handle: "uma_musu" },
  { source: "uma_en", label: "Uma Musume EN", handle: "umamusume_eng" },
] as const;

export default function News() {
  const [tab, setTab] = useState(0);
  const { source, handle } = TABS[tab];
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    setError("");
    listPosts(source)
      .then((p) => alive && setPosts(p))
      .catch((e) => { if (alive) { setPosts([]); setError(e instanceof Error ? e.message : "Không tải được bài đăng"); } });
    return () => { alive = false; };
  }, [source, version]);

  const switchTab = (i: number) => { setPosts(null); setTab(i); };

  return (
    <section>
      <PageLoading loading={posts === null} />
      <h1>Tin tức</h1>
      <div role="tablist" className="tabs">
        {TABS.map((t, i) => (
          <button
            key={t.source} role="tab" type="button" aria-selected={i === tab}
            className={i === tab ? "btn" : "btn btn-ghost"} onClick={() => switchTab(i)}
          >{t.label}</button>
        ))}
      </div>
      <div role="tabpanel" className="news-layout">
        <div className="news-posts">
          <AddPostDialog source={source} onAdded={reload} />
          {error && <p role="alert" className="error">{error}</p>}
          {posts === null ? (
            <p className="muted">Đang tải…</p>
          ) : posts.length === 0 && !error ? (
            <p className="muted">Chưa có bài nào được lưu.</p>
          ) : (
            posts.map((p) => <PostCard key={p.id} post={p} onChanged={reload} />)
          )}
        </div>
        <aside className="news-timeline">
          <XTimeline handle={handle} />
        </aside>
      </div>
    </section>
  );
}
