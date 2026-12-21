import { CAST, type Person } from '../app/social/cast';

const defaultTrust = .76;
export function trustLabel(value?: number) {
  return Math.round((value ?? defaultTrust) * 100) + (value === undefined ? '*' : '');
}

export function TrustEdge({ from, to, value, x, y, a, b, dim, showScore = true }: {
  from: Person; to: Person; value?: number;
  x: number; y: number; a: number; b: number; dim?: boolean; showScore?: boolean;
}) {
  const distrust = (value ?? defaultTrust) < .5;
  const curve = `Q${(x+a)/2+(y-b)*.22} ${(y+b)/2+(a-x)*.22} ${a} ${b}`;
  return <path d={`M${x} ${y} ${curve}`} fill="none" stroke={distrust ? 'var(--z-distrust)' : 'var(--z-trust)'} strokeDasharray="2 6"
    strokeLinecap="round" opacity={dim ? .07 : .86} strokeWidth={2+(value ?? defaultTrust)*2}>
    <title>{CAST[from].name} {distrust ? 'distrusts' : 'trusts'} {CAST[to].name}{showScore && ' · ' + trustLabel(value)}{showScore && value === undefined && ' (default)'}</title>
  </path>;
}
