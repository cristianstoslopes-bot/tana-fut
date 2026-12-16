/** Camisa desenhada nas cores oficiais do clube (Wikidata). Arte própria do TANA FUT, não é o uniforme licenciado. */
const BODY = 'M14 6 L24 2 Q32 7 40 2 L50 6 L62 16 L54 28 L48 24 L48 60 L16 60 L16 24 L10 28 L2 16 Z';

function lum(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

export function shirtColors(colors?: string[]): [string, string, string | undefined] {
  const c = colors && colors.length ? colors : ['#2A3B33'];
  return [c[0]!, c[1] ?? c[0]!, c[2]];
}

export default function Shirt({
  colors,
  label,
  size = 64,
  title,
  className = '',
}: {
  colors?: string[];
  label?: string | number;
  size?: number;
  title?: string;
  className?: string;
}) {
  const [a, b, collar] = shirtColors(colors);
  const striped = !!colors && colors.length >= 2;
  const id = `s${(a + b).replace(/#/g, '')}${striped ? 'x' : ''}`;
  const text = label === undefined ? '' : String(label);
  const ink = lum(a) > 0.6 ? '#0b1a12' : '#ffffff';
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={title ?? 'Camisa do clube'} className={`shrink-0 ${className}`}>
      {title && <title>{title}</title>}
      <defs>
        <clipPath id={`c${id}`}>
          <path d={BODY} />
        </clipPath>
      </defs>
      <path d={BODY} fill={a} />
      {striped && (
        <g clipPath={`url(#c${id})`}>
          {[16, 28, 40].map((x) => (
            <rect key={x} x={x} y="0" width="6" height="64" fill={b} />
          ))}
        </g>
      )}
      {!striped && <path d="M2 16 L10 28 L16 24 L16 20 Z M62 16 L54 28 L48 24 L48 20 Z" fill={b} opacity=".35" />}
      <path d="M24 2 Q32 9 40 2" fill="none" stroke={collar ?? (striped ? b : '#ffffff55')} strokeWidth="3" />
      <path d={BODY} fill="none" stroke="#00000040" strokeWidth="1.2" />
      {text && (
        <text
          x="32"
          y="44"
          textAnchor="middle"
          fontSize={text.length > 2 ? 13 : 17}
          fontWeight="800"
          fill={ink}
          stroke={striped ? a : 'none'}
          strokeWidth={striped ? 3 : 0}
          paintOrder="stroke"
          fontFamily="system-ui, sans-serif"
        >
          {text}
        </text>
      )}
    </svg>
  );
}
