import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PageLoading from "../components/PageLoading";
import PostCard from "../components/PostCard";
import TodayOnDuty from "../components/TodayOnDuty";
import { listPosts, type Post } from "../lib/api";

const TILES = [
  { to: "/news", label: "News", desc: "Tin tức Uma Musume" },
  { to: "/permissions", label: "Permissions", desc: "Xin phép họa sĩ" },
  { to: "/details", label: "Details", desc: "Thông tin nhân vật" },
  { to: "/class", label: "Class", desc: "Danh sách lớp" },
  { to: "/schedule", label: "Lịch", desc: "Lịch trực" },
  { to: "/wheelspin", label: "Wheelspin", desc: "Quay ngẫu nhiên artist, uma" },
];

const when = (p: Post) => Date.parse(p.postedAt ?? p.createdAt) || 0;

export default function Home() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [partialFailed, setPartialFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([listPosts("uma_jp"), listPosts("uma_en")]).then((rs) => {
      if (!alive) return;
      const ok = rs.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
      setFailed(rs.every((r) => r.status === "rejected"));
      setPartialFailed(rs.some((r) => r.status === "rejected") && rs.some((r) => r.status === "fulfilled"));
      setPosts(ok.sort((x, y) => when(y) - when(x)).slice(0, 5));
    });
    return () => { alive = false; };
  }, [version]);

  return (
    <section>
      <PageLoading loading={posts === null} />
      <h1>Trang chủ</h1>
      <p className="greeting">Chào mừng về Kênh Live của Loves Only You</p>
      <div className="tile-grid">
        {TILES.map((t) => (
          <Link key={t.to} to={t.to} className="card tile">
            <strong>{t.label}</strong>
            <span className="muted">{t.desc}</span>
          </Link>
        ))}
      </div>
      <TodayOnDuty />
      <h2>Tin mới nhất</h2>
      {partialFailed && posts !== null && (
        <div className="card stack" role="alert">
          <p>Một nguồn tin chưa tải được, nên danh sách dưới đây có thể chưa đầy đủ.</p>
          <p>
            <button className="btn btn-ghost" type="button" onClick={() => { setPosts(null); reload(); }}>Thử tải lại</button>{" "}
            <Link to="/news">Mở trang News</Link>
          </p>
        </div>
      )}
      {posts === null ? <p className="muted">Đang tải…</p>
        : failed ? (
          <div className="card stack" role="alert">
            <p>Chưa tải được tin mới (có thể chưa cấu hình Supabase). Bạn vẫn có thể dùng các trang khác.</p>
            <p>
              <button className="btn btn-ghost" type="button" onClick={() => { setPosts(null); reload(); }}>Thử tải lại</button>{" "}
              <Link to="/news">Mở trang News</Link>
            </p>
          </div>
        )
        : posts.length === 0 ? (
          <div className="card stack">
            <p>Chưa có bài nào được lưu.</p>
            <p className="muted">Đây là trạng thái trống, không phải lỗi tải. Mở News để xem timeline hoặc lưu bài đầu tiên.</p>
            <p><Link to="/news">Mở trang News</Link></p>
          </div>
        )
        : <div className="news-posts">{posts.map((p) => <PostCard key={p.id} post={p} onChanged={reload} />)}</div>}
    </section>
  );
}
