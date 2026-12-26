import { useCallback, useEffect, useState } from "react";
import { cachedCharacters, loadCharacters, type Character } from "./characters";

export function useCharacters() {
  const [chars, setChars] = useState<Character[] | null>(() => cachedCharacters());
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    if (version === 0 && cachedCharacters()) return;
    setError("");
    loadCharacters(version > 0)
      .then((c) => alive && setChars(c))
      .catch((e) => {
        if (alive) {
          setChars((prev) => prev ?? []);
          setError(e instanceof Error ? e.message : "Không tải được dữ liệu nhân vật");
        }
      });
    return () => { alive = false; };
  }, [version]);

  return { chars, error, reload };
}
