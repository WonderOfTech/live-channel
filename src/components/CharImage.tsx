import { useState } from "react";
import { imageSrc } from "../lib/charView";

type Props = { src?: string; alt: string; className?: string; priority?: boolean };

export default function CharImage({ src, alt, className, priority = false }: Props) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <div className={`char-img char-placeholder ${className ?? ""}`} role="img" aria-label={`${alt} (chưa có ảnh)`}>?</div>;
  }
  return (
    <img
      className={`char-img ${className ?? ""}`}
      src={imageSrc(src)}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : "auto"}
      onError={() => setFailed(true)}
    />
  );
}
