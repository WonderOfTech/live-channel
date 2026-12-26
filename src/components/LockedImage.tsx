type Props = {
  src?: string | null;
  alt?: string;
  onOpen?: () => void;
  onUnlock?: () => void;
};

/** Proof thumbnail; without a src it shows the lock panel asking for the team passcode. */
export default function LockedImage({ src, alt = "Ảnh minh chứng", onOpen, onUnlock }: Props) {
  if (!src) {
    return (
      <div className="locked-image card">
        <span aria-hidden="true">🔒</span>
        <p>Nhập mã team để xem</p>
        {onUnlock && <button type="button" className="btn" onClick={onUnlock}>Nhập mã team</button>}
      </div>
    );
  }
  return (
    <button type="button" className="proof-thumb" onClick={onOpen} aria-label="Phóng to ảnh minh chứng">
      <img src={src} alt={alt} loading="lazy" decoding="async" />
    </button>
  );
}
