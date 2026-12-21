// Gráficos de evolução (peso, % gordura, massa muscular): um gráfico por medida, mesma linha do tempo.
import { esc, br, fmt } from './util.js';
import * as M from './modelo.js';

const MEDIDAS = [
  ['Peso', (x) => x.peso, 'kg'],
  ['% gordura', (x) => x.bio?.gord, '%'],
  ['Massa muscular', (x) => x.bio?.mMusc, 'kg'],
  ['% massa muscular', (x) => (x.bio?.mMusc == null ? x.bio?.musc : null), '%']
];

function grafico(nome, pts, un) {
  const W = 320, H = 150, L = 38, R = 12, T = 14, B = 24;
  const vs = pts.map((p) => p.v); let lo = Math.min(...vs), hi = Math.max(...vs);
  const pad = Math.max((hi - lo) * 0.15, 0.5); lo -= pad; hi += pad;
  const t0 = new Date(pts[0].d).getTime(), t1 = new Date(pts.at(-1).d).getTime();
  const x = (d) => (t1 === t0 ? (L + W - R) / 2 : L + ((new Date(d).getTime() - t0) / (t1 - t0)) * (W - L - R));
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad];
  const ult = pts.at(-1), pri = pts[0], dif = ult.v - pri.v;
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  return `<figure style="margin:0;flex:1 1 280px;min-width:240px" class="field crt-graf">
    <figcaption class="flex" style="justify-content:space-between;padding:6px 10px 0"><b>${esc(nome)}</b><span><b>${fmt(ult.v)} ${un}</b> ${pts.length > 1 ? `<span class="q">${dif > 0 ? '▲' : dif < 0 ? '▼' : '='} ${fmt(Math.abs(dif))} desde ${br(pri.d)}</span>` : ''}</span></figcaption>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img" aria-label="${esc(nome)}: ${pts.map((p) => `${br(p.d)} ${fmt(p.v)} ${un}`).join(', ')}">
      ${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#E3E7EE" stroke-width="1"/><text x="${L - 5}" y="${y(v) + 4}" text-anchor="end" font-size="12" font-family="'Plus Jakarta Sans',sans-serif" fill="#4B5563">${fmt(v)}</text>`).join('')}
      <text x="${L}" y="${H - 6}" font-size="12" font-family="'Plus Jakarta Sans',sans-serif" fill="#4B5563">${br(pri.d)}</text>${pts.length > 1 ? `<text x="${W - R}" y="${H - 6}" font-size="12" font-family="'Plus Jakarta Sans',sans-serif" fill="#4B5563" text-anchor="end">${br(ult.d)}</text>` : ''}
      <path d="${line}" fill="none" stroke="#0066FF" stroke-width="2.5" stroke-linejoin="round"/>
      ${pts.map((p, i) => `<g><circle cx="${x(p.d)}" cy="${y(p.v)}" r="${i === pts.length - 1 ? 5 : 4}" fill="${i === pts.length - 1 ? '#0066FF' : '#FFFFFF'}" stroke="#0066FF" stroke-width="2"/><circle cx="${x(p.d)}" cy="${y(p.v)}" r="12" fill="transparent"><title>${br(p.d, true)}: ${fmt(p.v)} ${un}</title></circle></g>`).join('')}
    </svg></figure>`;
}

export function graficos(id) {
  const ps = M.pesagensDe(id);
  const gs = MEDIDAS.map(([n, f, un]) => [n, ps.map((x) => ({ d: x.data, v: f(x) })).filter((p) => Number.isFinite(p.v)), un]).filter(([, pts]) => pts.length);
  if (!gs.length) return '<div class="q" style="padding:8px">Sem pesagens ainda.</div>';
  return `<div class="flex" style="gap:8px;align-items:stretch;padding:6px 2px">${gs.map(([n, pts, un]) => grafico(n, pts, un)).join('')}</div>
    <span class="q" style="font-size:12px;padding:0 4px">Passe o mouse num ponto para ver a data e o valor. O ponto cheio é a pesagem mais recente.</span>`;
}
