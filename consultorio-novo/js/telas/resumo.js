// Aba Resumo do paciente: bater o olho antes da consulta.
import { esc, br, fmt, brl, difDias } from '../util.js';
import { janela } from '../ui.js';
import * as M from '../modelo.js';
import { textoMarcas, conectado, estado } from '../appPaciente.js';
import { cartao, acoes as acoesApp } from './acesso.js';

const DEVER = 'Dever de casa';

function grafico(ps) {
  const pts = ps.filter((x) => Number.isFinite(x.peso)).map((x) => ({ d: x.data, v: x.peso }));
  if (pts.length < 2) return '';
  const W = 640, H = 200, L = 44, R = 16, T = 16, B = 28;
  let lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v));
  const pad = Math.max((hi - lo) * 0.2, 0.5); lo -= pad; hi += pad;
  const t0 = new Date(pts[0].d).getTime(), t1 = new Date(pts.at(-1).d).getTime();
  const x = (d) => L + ((new Date(d).getTime() - t0) / (t1 - t0 || 1)) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const line = pts.map((p) => `${x(p.d).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const area = `M${x(pts[0].d)},${H - B} L${line.replaceAll(' ', ' L')} L${x(pts.at(-1).d)},${H - B} Z`;
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad];
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img" aria-label="Peso: ${pts.map((p) => `${br(p.d)} ${fmt(p.v)} kg`).join(', ')}">
    ${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#E3E7EE"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="#4B5563" font-family="'Plus Jakarta Sans',sans-serif">${fmt(v)}</text>`).join('')}
    ${pts.map((p) => `<text x="${x(p.d)}" y="${H - 8}" text-anchor="middle" font-size="12" fill="#4B5563" font-family="'Plus Jakarta Sans',sans-serif">${br(p.d)}</text>`).join('')}
    <path d="${area}" fill="#0066FF" fill-opacity=".08"/>
    <polyline points="${line}" fill="none" stroke="#0066FF" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map((p, i) => i === pts.length - 1 ? `<circle cx="${x(p.d)}" cy="${y(p.v)}" r="7" fill="#FFD700" stroke="#0A1628" stroke-width="2.5"/>` : `<circle cx="${x(p.d)}" cy="${y(p.v)}" r="5" fill="#0066FF"/>`).join('')}
  </svg>`;
}

const delta = (v, ref, un, bom) => {
  if (!Number.isFinite(v) || !Number.isFinite(ref)) return '';
  const d = v - ref; if (Math.abs(d) < 0.05) return '<span class="d q">igual</span>';
  const cl = bom === 0 ? 'q' : Math.sign(d) === bom ? 'ok' : 'bad';
  return `<span class="d ${cl}">${d > 0 ? '▲' : '▼'} ${fmt(Math.abs(d))}${un}</span>`;
};

export function render(id) {
  const p = M.paciente(id);
  if (!p) return '<p>Paciente não encontrado.</p>';
  const ps = M.pesagensDe(id);
  const u = ps.at(-1), ant = ps.at(-2), pri = ps[0];
  const ultG = [...ps].reverse().find((x) => Number.isFinite(x.bio?.gord));
  const antG = ultG ? [...ps].reverse().find((x) => x !== ultG && x.data < ultG.data && Number.isFinite(x.bio?.gord)) : null;
  const bomPeso = /ganh|massa|hipertrof/i.test(p.objetivo || '') ? 1 : -1;
  const evol = u ? `<div class="pad" style="gap:14px">
      <div class="stats">
        <div><small>Última pesagem · ${br(u.data)}</small><b>${fmt(u.peso)} kg</b>${ant ? delta(u.peso, ant.peso, ' kg', bomPeso) : ''}</div>
        ${ps.length > 1 ? `<div><small>Desde o início · ${br(pri.data)}</small><b>${u.peso - pri.peso > 0 ? '+' : u.peso - pri.peso < 0 ? '−' : ''}${fmt(Math.abs(u.peso - pri.peso))} kg</b><span class="d q">em ${difDias(pri.data, u.data)} dias</span></div>` : ''}
        ${ultG ? `<div><small>Gordura · ${br(ultG.data)}</small><b>${fmt(ultG.bio.gord)}%</b>${antG ? delta(ultG.bio.gord, antG.bio.gord, ' ponto', -1) : ''}</div>` : ''}
      </div>${grafico(ps)}</div>`
    : `<div class="pad"><span class="q">Nenhuma pesagem ainda.</span><div><a class="btn strong" href="#/pesagens/${id}">+ Nova pesagem</a></div></div>`;

  const ult3 = ps.slice(-3).reverse();
  const tabela = ult3.length ? `<div class="scroll" style="padding:0 16px 16px"><table class="t"><thead><tr><th>Data</th><th>Peso</th><th>IMC</th><th>Gordura</th><th>Músculo</th><th>Cintura</th></tr></thead><tbody>
    ${ult3.map((x, i) => `<tr style="${i === 0 ? 'font-weight:800' : ''}"><td>${br(x.data, true)}</td><td>${fmt(x.peso)} kg</td><td>${fmt(M.imc(x.peso, x.altura || p.altura))}</td><td>${Number.isFinite(x.bio?.gord) ? fmt(x.bio.gord) + '%' : '—'}</td><td>${Number.isFinite(x.bio?.mMusc) ? fmt(x.bio.mMusc) + ' kg' : '—'}</td><td>${Number.isFinite(x.circ?.cintura) ? fmt(x.circ.cintura) + ' cm' : '—'}</td></tr>`).join('')}
  </tbody></table></div>` : '';

  const passada = M.concluidas(id).at(-1);
  const g = M.pontosDe(passada);
  const dever = g.filter((x) => x.cat === DEVER);
  const estrela = g.filter((x) => x.star && x.cat !== DEVER).map((x) => x.t);
  const prox = passada ? `<div class="pad" style="gap:12px">
      <div><div class="lbl">Dever de casa</div><ul class="cola">${dever.map((x) => { const m = textoMarcas(id, x); return `<li><span class="q">○</span><span>${esc(x.t)}${m ? `<br><span class="ok" style="font-size:13px">${m}</span>` : ''}</span></li>`; }).join('') || '<li class="q">Nenhum dever de casa marcado.</li>'}</ul></div>
      <div><div class="lbl">Para puxar o gancho</div><ul class="cola">${estrela.map((t) => `<li><span class="warn">★</span>${esc(t)}</li>`).join('') || '<li class="q">Nada com ★ na consulta passada.</li>'}</ul></div>
    </div>` : `<div class="pad"><span class="q">Primeira consulta: o roteiro de anamnese aparece quando você iniciar a consulta.</span></div>`;

  const pgs = M.pagamentosDe(id).filter((x) => x.pacoteId === p.pacote?.id);
  const pagos = pgs.filter((x) => x.pagoEm).length;
  const sit = M.situacaoPagamento(p);
  const ag = M.agenda(p), feitas = ag.filter((x) => x.feita).length;
  const plano = p.pacote ? `<div class="pad" style="gap:10px">
      <div class="flex" style="justify-content:space-between"><b>${esc(p.pacote.nome)} · ${brl(p.pacote.valor)}</b><span class="${sit.c || 'q'}" style="font-size:13px;font-weight:700">${pgs.length ? (pagos === pgs.length ? 'Pago' : `${pagos} de ${pgs.length} pago${pgs.length > 1 ? 's' : ''}`) : ''}</span></div>
      <div class="meter" role="img" aria-label="${feitas} de ${ag.length} consultas feitas"><i style="width:${ag.length ? (feitas / ag.length) * 100 : 0}%"></i></div>
      <div class="flex q" style="justify-content:space-between"><span>${feitas} de ${ag.length} consultas feitas</span><span>termina em ${br(p.pacote.fim, true)}</span></div>
    </div>` : `<div class="pad"><span class="q">Sem pacote ativo.</span><div><a class="btn" href="#/financeiro/${id}">Abrir financeiro</a></div></div>`;

  const fbs = M.feedbacksDe(id).slice(0, 2);
  const feeds = `<div class="pad list">${fbs.map((f) => `<div class="flex" style="flex-wrap:nowrap;align-items:flex-start;gap:12px"><span class="q" style="min-width:42px;font-weight:700">${br(f.data)}</span><span style="white-space:pre-wrap">${esc(f.texto)}${f.semana ? `<br><span class="q">check-in do app · <a href="#/checkins/${esc(id)}">ver tudo</a></span>${conectado() && estado.pac[id] ? ` <button class="btn sm" data-a="recado" data-id="${esc(id)}">Responder</button>` : ''}` : ''}</span></div>`).join('') || '<span class="q">Nenhum feedback ainda. O check-in do app aparece aqui sozinho. As respostas do WhatsApp você cola na lista de pacientes.</span>'}</div>`;

  return `<div class="res">
    <div>${janela('Evolução do peso', evol, { dir: ps.length ? `${ps.length} pesage${ps.length === 1 ? 'm' : 'ns'} · <a href="#/pesagens/${id}">ver tudo</a>` : '' })}
      ${tabela ? janela('Últimas pesagens', tabela, { dir: `<a href="#/pesagens/${id}">+ Nova pesagem</a>` }) : ''}</div>
    <div>${janela('Para a próxima consulta', prox, { dir: passada ? `da consulta de ${br(passada.data)}` : '' })}
      ${cartao(id)}
      ${janela('Plano', plano, { dir: `<a href="#/financeiro/${id}">detalhes</a>` })}
      ${janela('Feedbacks semanais', feeds, { dir: fbs.length ? `último em ${br(fbs[0].data)}` : '' })}</div>
  </div>`;
}
export const acoes = () => acoesApp();
