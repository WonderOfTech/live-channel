import { useCallback, useEffect, useState } from "react";
import AddPostDialog from "../components/AddPostDialog";
import OfficialNewsCard from "../components/OfficialNewsCard";
import PageLoading from "../components/PageLoading";
import PostCard from "../components/PostCard";
import { listPosts, type Post } from "../lib/api";
import {
  cachedOfficialNews, formatNewsDate, loadOfficialNews,
  type OfficialNewsFile, type OfficialNewsSource,
} from "../lib/officialNews";

const TABS: { source: OfficialNewsSource; label: string; handle: string; site: string; siteLabel: string }[] = [
  { source: "uma_jp", label: "Uma Musume JP", handle: "uma_musu", site: "https://umamusume.jp/news/", siteLabel: "umamusume.jp" },
  { source: "uma_en", label: "Uma Musume EN", handle: "umamusume_eng", site: "https://umamusume.com/news/", siteLabel: "umamusume.com" },
];

export default function News() {
  const [tab, setTab] = useState(0);
  const { source, handle, site, siteLabel } = TABS[tab];
  const [official, setOfficial] = useState<OfficialNewsFile | null>(() => cachedOfficialNews());
  const [officialError, setOfficialError] = useState("");
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const reloadOfficial = useCallback(() => {
    setOfficialError("");
    loadOfficialNews(true)
      .then(setOfficial)
      .catch((e) => setOfficialError(e instanceof Error ? e.message : "Không tải được tin chính thức"));
  }, []);

  useEffect(() => {
    let alive = true;
    loadOfficialNews()
      .then((f) => alive && setOfficial(f))
      .catch((e) => { if (alive) setOfficialError(e instanceof Error ? e.message : "Không tải được tin chính thức"); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    setError("");
    listPosts(source)
      .then((p) => alive && setPosts(p))
      .catch((e) => { if (alive) { setPosts([]); setError(e instanceof Error ? e.message : "Không tải được bài đăng"); } });
    return () => { alive = false; };
  }, [source, version]);

  const switchTab = (i: number) => { setPosts(null); setTab(i); };
  const items = official?.items.filter((i) => i.source === source) ?? [];
  const sourceFetchedAt = official?.sources[source]?.fetchedAt;

  return (
    <section>
      <h1>Tin tức</h1>
      <div role="tablist" className="tabs">
        {TABS.map((t, i) => (
          <button
            key={t.source} role="tab" type="button" aria-selected={i === tab}
            className={i === tab ? "btn" : "btn btn-ghost"} onClick={() => switchTab(i)}
          >{t.label}</button>
        ))}
      </div>
      <div role="tabpanel" className="news-posts">
        <p className="muted">
          Tin chính thức từ <a href={site} target="_blank" rel="noreferrer noopener">{siteLabel}</a>
          {sourceFetchedAt ? ` · Cập nhật gần nhất: ${formatNewsDate(sourceFetchedAt)}` : ""}
          {" · "}
          <a href={`https://x.com/${handle}`} target="_blank" rel="noreferrer noopener">Mở @{handle} trên X</a>
        </p>
        {officialError && (
          <div className="card stack" role="alert">
            <p className="error">Không tải được tin chính thức: {officialError}</p>
            <button className="btn btn-ghost" type="button" onClick={reloadOfficial}>Thử tải lại</button>
          </div>
        )}
        {official === null && !officialError ? (
          <PageLoading loading variant="list" label="Đang tải tin chính thức…" />
        ) : items.length === 0 && !officialError ? (
          <div className="card stack">
            <p>Chưa có tin chính thức nào được lấy về cho mục này.</p>
            <p className="muted">Đây là trạng thái trống, không phải lỗi tải. Bạn có thể xem trực tiếp trên trang chính thức hoặc trên X.</p>
            <p>
              <a href={site} target="_blank" rel="noreferrer noopener">Mở {siteLabel}</a>
              {" · "}
              <a href={`https://x.com/${handle}`} target="_blank" rel="noreferrer noopener">Mở @{handle} trên X</a>
            </p>
          </div>
        ) : (
          items.map((item) => <OfficialNewsCard key={item.id} item={item} />)
        )}

        <h2>Bài đã lưu từ X</h2>
        <AddPostDialog source={source} onAdded={reload} />
        {error && (
          <div className="card stack" role="alert">
            <p className="error">Không tải được bài đã lưu: {error}</p>
            <button className="btn btn-ghost" type="button" onClick={reload}>Thử tải lại</button>
          </div>
        )}
        {posts === null ? (
          <PageLoading loading variant="list" label="Đang tải bài đã lưu…" />
        ) : posts.length === 0 && !error ? (
          <p className="muted">Chưa có bài nào được lưu từ @{handle}. Dùng nút “Thêm bài” nếu muốn lưu một bài cụ thể.</p>
        ) : (
          posts.map((p) => <PostCard key={p.id} post={p} onChanged={reload} />)
        )}
      </div>
    </section>
  );
}
