import { useEffect, useState } from "react";
import { loadCharacters, type Character } from "./characters";

export function useCharacters() {
  const [chars, setChars] = useState<Character[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    loadCharacters()
      .then((c) => alive && setChars(c))
      .catch((e) => { if (alive) { setChars([]); setError(e instanceof Error ? e.message : "Không tải được dữ liệu nhân vật"); } });
    return () => { alive = false; };
  }, []);
  return { chars, error };
}
