import { Link, useParams } from "react-router-dom";
import CharImage from "../components/CharImage";
import PageLoading from "../components/PageLoading";
import { useCharacters } from "../lib/useCharacters";
import { SOURCE_LABELS, classLabel, formatDorm, yearLabel } from "../lib/charView";

export default function CharacterPage() {
  const { slug } = useParams();
  const { chars, error, reload } = useCharacters();
  const c = chars?.find((x) => x.slug === slug);

  if (chars === null) return <section><h1>Nhân vật</h1><PageLoading loading variant="text" label="Đang tải nhân vật…" /></section>;
  if (!c) {
    return (
      <section>
        <h1>Nhân vật</h1>
        {error && (
          <div className="card stack" role="alert">
            <p className="error">{error}</p>
            <button className="btn btn-ghost" type="button" onClick={reload}>Thử tải lại</button>
          </div>
        )}
        {!error && <p>Không tìm thấy nhân vật này.</p>}
        <Link to="/details">← Quay lại danh sách</Link>
      </section>
    );
  }
  const rows: [string, string | undefined][] = [
    ["Tên tiếng Nhật", c.nameJp], ["Seiyuu", c.voiceActor], ["Sinh nhật", c.birthday], ["Chiều cao", c.height],
    ["Số đo ba vòng", c.threeSizes], ["Ký túc xá", c.dorm && formatDorm(c.dorm)],
    ["Khối", c.year ? yearLabel(c.year) : undefined], ["Lớp", c.schoolClass ? classLabel(c.schoolClass) : undefined],
  ];
  return (
    <section>
      <Link to="/details">← Quay lại danh sách</Link>
      <h1>{c.nameEn}</h1>
      <div className="char-detail">
        <CharImage src={c.image} alt={c.nameEn} className="char-img-lg" priority />
        <div>
          <table className="info-table">
            <tbody>
              {rows.filter(([, v]) => v).map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}
            </tbody>
          </table>
          {c.profile && <p>{c.profile}</p>}
          {c.sources.length > 0 && (
            <>
              <h2>Nguồn</h2>
              <ul className="source-list">
                {c.sources.map((s) => (
                  <li key={s.name + s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer noopener">{SOURCE_LABELS[s.name] ?? s.name}</a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
