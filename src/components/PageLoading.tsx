import { useDelayedFlag } from "../lib/useDelayedFlag";

export type SkeletonVariant = "cards" | "table" | "list" | "wheel" | "text";

type Props = {
  loading: boolean;
  variant?: SkeletonVariant;
  label?: string;
};

/**
 * Inline skeleton shown only when loading takes longer than 200ms.
 * The nav and page heading stay visible; nothing covers the whole screen.
 */
export default function PageLoading({ loading, variant = "cards", label = "Đang tải dữ liệu…" }: Props) {
  const show = useDelayedFlag(loading, 200);
  if (!show) return null;
  const blocks =
    variant === "table" ? 6 : variant === "list" ? 5 : variant === "text" ? 3 : variant === "wheel" ? 1 : 6;
  return (
    <div className={`skeleton skeleton-${variant}`} role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      {variant === "wheel" ? (
        <div className="skeleton-wheel" aria-hidden="true" />
      ) : (
        Array.from({ length: blocks }, (_, i) => (
          <div key={i} className="skeleton-block" aria-hidden="true">
            <span className="skeleton-line skeleton-line-wide" />
            <span className="skeleton-line" />
            {variant === "cards" && <span className="skeleton-line skeleton-line-short" />}
          </div>
        ))
      )}
    </div>
  );
}
