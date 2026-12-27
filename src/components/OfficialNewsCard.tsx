import { formatNewsDate, type OfficialNewsItem } from "../lib/officialNews";

export default function OfficialNewsCard({ item, showSource = false }: { item: OfficialNewsItem; showSource?: boolean }) {
  return (
    <article className="card official-news-card">
      {item.imageUrl && (
        <img className="official-news-thumb" src={item.imageUrl} alt="" loading="lazy" decoding="async" />
      )}
      <div className="stack official-news-body">
        <p className="post-head">
          <time dateTime={item.publishedAt}>{formatNewsDate(item.publishedAt)}</time>
          {item.category && <span className="chip">{item.category}</span>}
          {showSource && <span>{item.source === "uma_jp" ? "Uma Musume JP" : "Uma Musume EN"}</span>}
        </p>
        <p className="official-news-title">{item.title}</p>
        <p>
          <a href={item.url} target="_blank" rel="noreferrer noopener">Đọc trên trang chính thức</a>
        </p>
      </div>
    </article>
  );
}
