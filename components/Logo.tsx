export default function Logo({ size = 34 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
        <path d="M20 2 36 8v12c0 9.5-6.8 15.8-16 18C10.8 35.8 4 29.5 4 20V8z" fill="#0f1f17" stroke="#22e57a" strokeWidth="2.5" />
        <circle cx="20" cy="19" r="8" fill="none" stroke="#f2f7f3" strokeWidth="2" />
        <path d="M20 13.5l4 2.9-1.5 4.7h-5l-1.5-4.7z" fill="#f5c542" />
        <path d="M11 30h18" stroke="#22e57a" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <span className="h-display text-[26px] text-ink">
        Tana<span className="text-neon">Fut</span>
      </span>
    </span>
  );
}
