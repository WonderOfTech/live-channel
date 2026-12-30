import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PageLoading from "../components/PageLoading";
import OfficialNewsCard from "../components/OfficialNewsCard";
import TodayOnDuty from "../components/TodayOnDuty";
import { cachedOfficialNews, loadOfficialNews, type OfficialNewsItem } from "../lib/officialNews";

// English section names are kept as the team knows them; every tile carries
// a Vietnamese description so the purpose is clear without knowing the term.
const TILES = [
  { to: "/news", label: "News", desc: "Tin tức Uma Musume bản JP/EN" },
  { to: "/permissions", label: "Permissions", desc: "Permission và minh chứng của họa sĩ" },
  { to: "/details", label: "Details", desc: "Hồ sơ chi tiết nhân vật" },
  { to: "/class", label: "Class", desc: "Danh sách lớp của nhân vật" },
  { to: "/schedule", label: "Lịch", desc: "Lịch trực của team theo tuần" },
  { to: "/wheelspin", label: "Wheelspin", desc: "Quay chọn ngẫu nhiên artist hoặc uma" },
];

export default function Home() {
  const [items, setItems] = useState<OfficialNewsItem[] | null>(
    () => cachedOfficialNews()?.items.slice(0, 5) ?? null,
  );
  const [failed, setFailed] = useState(false);
  const reload = useCallback(() => {
    setFailed(false);
    loadOfficialNews(true)
      .then((f) => setItems(f.items.slice(0, 5)))
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    let alive = true;
    loadOfficialNews()
      .then((f) => alive && setItems(f.items.slice(0, 5)))
      .catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, []);

  return (
    <section>
      <h1>Trang chủ</h1>
      <p className="greeting">Chào mừng về Kênh Live của Loves Only You</p>
      <p className="muted">
        Trang nội bộ của team: xem lịch trực và tin mới, tra cứu nhân vật/lớp,
        kiểm tra permission họa sĩ trước khi dùng tranh, và quay chọn ngẫu nhiên khi cần.
      </p>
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
      {items === null && !failed ? <PageLoading loading variant="cards" label="Đang tải tin mới…" />
        : failed ? (
          <div className="card stack" role="alert">
            <p>Chưa tải được tin mới. Bạn vẫn có thể dùng các trang khác.</p>
            <p>
              <button className="btn btn-ghost" type="button" onClick={() => { setItems(null); reload(); }}>Thử tải lại</button>{" "}
              <Link to="/news">Mở trang News</Link>
            </p>
          </div>
        )
        : items && items.length === 0 ? (
          <div className="card stack">
            <p>Chưa có tin chính thức nào được lấy về.</p>
            <p className="muted">Đây là trạng thái trống, không phải lỗi tải.</p>
            <p><Link to="/news">Mở trang News</Link></p>
          </div>
        )
        : <div className="news-posts">{items?.map((item) => <OfficialNewsCard key={item.id} item={item} showSource />)}</div>}
    </section>
  );
}
