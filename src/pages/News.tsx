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
  const latestSavedAt = posts?.reduce<number>((max, p) => Math.max(max, Date.parse(p.createdAt) || 0), 0) ?? 0;
  const latestSavedLabel = latestSavedAt
    ? new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }).format(latestSavedAt)
    : "";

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
          <p className="muted">
            Bài đã lưu từ @{handle}
            {latestSavedLabel ? ` · Lưu gần nhất: ${latestSavedLabel}` : ""}
          </p>
          {error && (
            <div className="card stack" role="alert">
              <p className="error">Không tải được bài đã lưu: {error}</p>
              <button className="btn btn-ghost" type="button" onClick={reload}>Thử tải lại</button>
            </div>
          )}
          {posts === null ? (
            <p className="muted">Đang tải…</p>
          ) : posts.length === 0 && !error ? (
            <div className="card stack">
              <p>Chưa có bài nào được lưu.</p>
              <p className="muted">
                Đây là trạng thái trống, không phải lỗi tải. Bạn có thể xem trực tiếp trên X hoặc dùng nút “Thêm bài” để lưu bài đầu tiên.
              </p>
              <p>
                <a href={`https://x.com/${handle}`} target="_blank" rel="noreferrer noopener">
                  Mở @{handle} trên X
                </a>
              </p>
            </div>
          ) : (
            posts.map((p) => <PostCard key={p.id} post={p} onChanged={reload} />)
          )}
        </div>
        <aside className="news-timeline">
          <XTimeline key={handle} handle={handle} />
        </aside>
      </div>
    </section>
  );
}
