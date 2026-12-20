// PDF do paciente: prévia na tela e "Imprimir / salvar PDF". Tudo sai dos dados do app.
import { S } from '../store.js';
import { esc, hoje, br, fmt, addDias } from '../util.js';
import { janela } from '../ui.js';
import { render as atualizar } from '../app.js';
import * as M from '../modelo.js';
import * as A from '../alimentos.js';

const DEVER = 'Dever de casa';
const ROTULO = { Positivo: '✓ CONFORME', Negativo: '! REQUER ATENÇÃO' };
const LETRA = 'ABCDEFGHIJ';

// Consulta que vai para o PDF: a de hoje (se já tem anotação) ou a última concluída.
function consultaBase(id) {
  const l = M.consultasDe(id);
  return l.find((c) => !c.concluida && c.notas?.trim()) || l.filter((c) => c.concluida).at(-1) || null;
}
function prescricao(id) {
  return S.db.prescricoes.filter((p) => p.pacienteId === id).sort((a, b) => a.data.localeCompare(b.data) || a.criadoEm - b.criadoEm).at(-1);
}
const nomeAlimento = (a) => {
  if (!a) return '?';
  const [p, ...r] = a.nome.split(', ');
  return r.length ? `${p} <span style="color:var(--mute)">(${esc(r.join(', ').replace(/\s*\(.*?\)\s*/g, ' ').trim())})</span>` : esc(p);
};
const un = (a) => (a?.liquido ? 'ml' : 'g');

function cabecalho(p, c) {
  const ag = M.agenda(p);
  let linha1 = '', linha2 = '', fase = 0, proxTxt = '';
  if (ag.length) {
    const feitas = ag.filter((x) => x.feita).length;
    const n = c && c.concluida && c.encontro != null ? c.encontro + 1 : Math.min(ag.length, feitas + (c && !c.concluida ? 1 : 0));
    if (n) { linha1 = `FASE ${n}/${ag.length}`; fase = n; }
    const futuras = ag.filter((x) => !x.feita);
    const prox = c && !c.concluida ? futuras[1] : futuras[0];
    if (prox) proxTxt = `${br(prox.data, true)}${prox.hora ? `, ${prox.hora.replace(':00', 'h').replace(':', 'h')}` : ''}`;
  }
  const data = c?.data || hoje();
  const nMis = c ? M.pontosDe(c).filter((x) => x.cat === DEVER).length : 0;
  return `<header class="top">
    <div class="marca"><div class="ic crt"><img src="img/tubarao-ciano.svg" alt=""></div><div class="w">SHARK SQUAD<small>DIVISÃO DE NUTRIÇÃO</small><em>PLANO ALIMENTAR · DOC. OFICIAL</em></div></div>
    <div class="who crt"><b>${esc(p.nome)}</b><span>${[linha1, br(data, true)].filter(Boolean).join(' · ')}</span>${linha2 ? `<span>${linha2}</span>` : ''}</div>
  </header><div class="pixbar"></div>
  ${ag.length ? `<div class="hud">
    <div><span class="l">FASE DO PROCESSO</span><span class="v y">${fase || '-'} / ${ag.length}</span><div class="seg">${ag.map((_, i) => `<i class="${i < fase - 1 ? 'on' : i === fase - 1 ? 'cur' : ''}"></i>`).join('')}</div></div>
    <div><span class="l">PRÓXIMO ENCONTRO</span><span class="v">${proxTxt || 'FIM DO PACOTE'}</span></div>
    <div><span class="l">DIRETRIZES</span><span class="v y">${nMis} EM VIGOR</span></div></div>` : ''}`;
}
const mini = (titulo, p, extra = '') => `<header class="mini"><img src="img/tubarao-ciano.svg" alt=""><span class="px">${titulo}</span><span class="who" style="margin-left:auto"><b>${esc(p.nome)}</b>${extra}</span></header><div class="pixbar"></div>`;

function missoes(c) {
  if (!c) return '';
  const gs = M.pontosDe(c).filter((x) => x.cat === DEVER).map((x) => x.t);
  if (!gs.length) return '';
  return `<section><h2><i></i>DIRETRIZES DO PERÍODO <small>até o próximo encontro · rubrique ao cumprir</small></h2>
    <ul class="card mis grampo">${gs.map((t, i) => `<li><span class="px n">D-${String(i + 1).padStart(2, '0')}</span><span class="box"></span>${esc(t)}</li>`).join('')}</ul></section>`;
}
function destaques(c) {
  if (!c) return '';
  const ps = M.pontosDe(c).filter((x) => x.eye && x.cat !== DEVER); const gs = ps.map((x) => x.t); const catDe = Object.fromEntries(ps.map((x) => [x.t, x.cat]));
  if (!gs.length) return '';
  return `<section class="comcarimbo"><div class="carimbo capa">APROVADO<small>PLANO EM VIGOR</small></div><h2><i></i>RELATÓRIO DO PERÍODO</h2><div class="dest">${gs.map((t) => { const cat = catDe[t]; const r = ROTULO[cat];
    return `<div class="${esc(cat || '')}">${r ? `<b>${r}</b>` : ''}${esc(t)}</div>`; }).join('')}</div></section>`;
}

function evolucao(p) {
  const ps = M.pesagensDe(p.id).filter((x) => x.pdf !== false);
  if (!ps.length) return '';
  const ganhar = /ganh|massa|hipertrof/i.test(p.objetivo || '');
  const ini = ps[0], ult = ps.at(-1);
  const musc = (x) => x.bio?.mMusc ?? x.bio?.musc;
  const muscUn = ult.bio?.mMusc != null ? 'kg' : '%';
  const stat = (rot, v, u, v0, bom, uDelta) => {
    if (!Number.isFinite(v)) return '';
    let d = '';
    if (ps.length > 1 && Number.isFinite(v0) && Math.abs(v - v0) >= 0.05) { const dv = v - v0; d = `<em class="${Math.sign(dv) === bom ? 'bom' : bom ? 'ruim' : 'neutro'}">${dv > 0 ? '▲' : '▼'} ${fmt(Math.abs(dv))} ${uDelta}</em>`; }
    return `<div class="card stat"><span class="px">${rot}</span><b>${fmt(v)} <small>${u}</small></b>${d}</div>`;
  };
  const stats = [stat('PESO', ult.peso, 'kg', ini.peso, ganhar ? 1 : -1, 'kg'), stat('GORDURA', ult.bio?.gord, '%', ini.bio?.gord, -1, ult.bio?.gord != null && ini.bio?.gord != null ? 'pontos' : ''), stat('MASSA MUSCULAR', musc(ult), muscUn, musc(ini), 1, muscUn === 'kg' ? 'kg' : 'pontos')].filter(Boolean);
  // gráfico do peso em degraus (pixel)
  const pts = ps.slice(-8); let graf = '';
  if (pts.length > 1) {
    const vs = pts.map((x) => x.peso); let lo = Math.floor(Math.min(...vs) - 0.5), hi = Math.ceil(Math.max(...vs) + 0.5); if (hi - lo < 2) hi = lo + 2;
    const X = (i) => 70 + i * (480 / (pts.length - 1)), Y = (v) => 20 + ((hi - v) / (hi - lo)) * 120;
    const passos = Math.min(4, hi - lo), marcas = Array.from({ length: passos + 1 }, (_, k) => lo + ((hi - lo) * k) / passos);
    let d = `M${X(0)} ${Y(vs[0])}`; for (let i = 1; i < vs.length; i++) d += ` H${X(i)} V${Y(vs[i])}`;
    graf = `<div class="tela"><svg viewBox="0 0 600 170" width="100%" shape-rendering="crispEdges" font-family="RFCrt" aria-label="Evolução do peso">
      <g stroke="#D5DCE8">${marcas.map((v) => `<line x1="40" x2="590" y1="${Y(v)}" y2="${Y(v)}"/>`).join('')}</g>
      <g font-size="8" fill="#5A6478" text-anchor="end">${marcas.map((v) => `<text x="34" y="${Y(v) + 4}">${fmt(v, Number.isInteger(v) ? 0 : 1)}</text>`).join('')}</g>
      <path d="${d}" fill="none" stroke="#00CFFF" stroke-width="6"/>
      ${pts.map((x, i) => { const last = i === pts.length - 1, s = last ? 18 : 16; return `<rect x="${X(i) - s / 2}" y="${Y(x.peso) - s / 2}" width="${s}" height="${s}" fill="${last ? '#FFD700' : '#0066FF'}" stroke="#0A1628" stroke-width="2"/>`; }).join('')}
      <g font-size="9" fill="#0A1628">${pts.map((x, i) => `<text x="${X(i) + 13}" y="${Y(x.peso) - 10}">${fmt(x.peso)}</text>`).join('')}</g>
      <g font-size="7" fill="#5A6478" text-anchor="middle">${pts.map((x, i) => `<text x="${X(i)}" y="166">${br(x.data)}</text>`).join('')}</g></svg></div>`;
  }
  const u3 = ps.slice(-3);
  const linhas = [['Peso', (x) => x.peso, ' kg'], ['Gordura corporal', (x) => x.bio?.gord, '%'], ['Massa muscular', (x) => x.bio?.mMusc, ' kg'], ['Massa muscular', (x) => (x.bio?.mMusc == null ? x.bio?.musc : null), '%'], ['Água corporal', (x) => x.bio?.agua, '%'], ['Cintura', (x) => x.circ?.cintura, ' cm'], ['Quadril', (x) => x.circ?.quadril, ' cm']]
    .filter(([, f]) => u3.some((x) => Number.isFinite(f(x))));
  const tabela = `<table class="mt"><tr><th></th>${u3.map((x, i) => `<th>${br(x.data)}${i === u3.length - 1 && x.data === hoje() ? ' · HOJE' : ''}</th>`).join('')}</tr>
    ${linhas.map(([n, f, u]) => `<tr><td>${n}</td>${u3.map((x, i) => `<td class="${i === u3.length - 1 ? 'now' : ''}">${Number.isFinite(f(x)) ? fmt(f(x)) + u : '—'}</td>`).join('')}</tr>`).join('')}</table>`;
  return `<section><h2><i></i>REGISTRO DE EVOLUÇÃO <small>${ps.length > 1 ? `desde ${br(ini.data)}` : br(ini.data)}</small></h2>
    ${stats.length ? `<div class="stats">${stats.join('')}</div>` : ''}
    <div class="card chart grampo" style="margin-top:5mm">${graf}${tabela}</div></section>`;
}

// Vegetais A e B: botão na refeição ou observação que fala deles.
const temVeg = (r) => r.vegAB || /grupos?\s*a\b|\ba\s+e\s+b\b/i.test(r.obs || '');
function listaVeg() {
  const c = S.db.config;
  return `<div class="card vegs"><h2 style="margin-bottom:2mm"><i></i>ANEXO A · VEGETAIS DE LIVRE ACESSO <small>baixíssimas calorias: use sem pesar</small></h2>
    <div class="vg"><div><b>Grupo A</b><span>${esc(c.vegA || '')}</span></div><div><b>Grupo B</b><span>${esc(c.vegB || '')}</span></div></div></div>`;
}
function plano(p, v, pr, varios) {
  if (!pr || !pr.refeicoes.length) return '';
  const refs = [...pr.refeicoes].sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'));
  const item = (it) => { const a = A.alimento(it.ref); const g = Math.round(it.qtd * it.medida.g);
    return `<div class="it"><span><b>${esc(A.qtdTexto(it.qtd, it.medida))}</b> ${it.medida.g === 1 ? 'de ' : '· '}${nomeAlimento(a)}</span>${it.medida.g <= 1 ? '' : `<span class="g">${g} ${un(a)}</span>`}</div>
      ${(it.subs || []).map((s) => { const sa = A.alimento(s.ref); return `<div class="sub">variante: <b>${esc(A.qtdTexto(s.qtd, s.medida))}</b> · ${nomeAlimento(sa)}${s.medida.g <= 1 ? '' : ` (${Math.round(s.qtd * s.medida.g)} ${un(sa)})`}</div>`; }).join('')}`; };
  const veg = refs.some(temVeg);
  let evt = 0;
  const meals = refs.map((r) => { const ops = r.opcoes.filter((o) => o.itens.length); if (!ops.length && !r.obs) return '';
    return `<section class="card meal"><div class="hd"><span class="px">${esc(r.hora || '')}</span><b>${esc(r.nome)}</b>${ops.length > 1 ? '<small>escolha 1 variante</small>' : ''}<span class="reg">EVT ${String(++evt).padStart(2, '0')}</span></div>
      ${ops.length ? `<div class="opts" style="--n:${Math.min(ops.length, 3)}">${ops.map((o, k) => `<div class="opt">${ops.length > 1 ? `<div class="ol">VARIANTE APROVADA ${LETRA[k] || k + 1}</div>` : ''}${o.itens.map(item).join('')}</div>`).join('')}</div>` : ''}
      ${r.vegAB ? '<div class="obs veg">Vegetais dos grupos A e B à vontade (lista no Anexo A).</div>' : ''}
      ${r.obs?.trim() ? `<div class="obs">${esc(r.obs.trim())}</div>` : ''}</section>`; }).join('');
  return `<div class="pg">${mini('LINHA DO TEMPO ALIMENTAR', p, ` · a partir de ${br(v.data, true)}`)}
    <div class="corpo">${varios ? `<h2 class="plnome"><i></i>${esc(pr.nome.toUpperCase())}</h2>` : ''}<div class="meals">${meals}</div>
    ${veg ? listaVeg() : ''}
    ${pr.obsGeral?.trim() ? `<div class="card" style="padding:3.5mm 4mm"><h2 style="margin-bottom:2mm"><i></i>DISPOSIÇÕES GERAIS</h2><div style="font-size:9.5pt;white-space:pre-wrap">${esc(pr.obsGeral.trim())}</div></div>` : ''}</div></div>`;
}

function checklist(p, pls) {
  // Uma linha por refeição; se há vários planejamentos, junta as refeições de mesmo nome.
  const vistos = new Map();
  for (const pr of pls) for (const r of pr.refeicoes) if (r.opcoes.some((o) => o.itens.length)) {
    const k = r.nome.trim().toLowerCase(); const x = vistos.get(k);
    if (!x) vistos.set(k, { nome: r.nome, hora: r.hora });
    else if (r.hora && (!x.hora || r.hora < x.hora)) x.hora = r.hora;
  }
  const refs = [...vistos.values()].sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'));
  const caixas = '<td><span class="box"></span></td>'.repeat(7);
  const c = S.db.config;
  return `<div class="pg">${mini('REGISTRO SEMANAL', p, ' · semana de ____/____')}
    <div class="corpo">
      <p class="lead">Registre cada refeição feita conforme o plano. Não precisa ser perfeito: o objetivo é enxergar a sua semana.</p>
      <div class="card grampo"><table class="ck"><tr><th>REFEIÇÃO</th>${['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'].map((d) => `<th>${d}</th>`).join('')}</tr>
        ${refs.map((r) => `<tr><td><small>${esc(r.hora || '')}</small>${esc(r.nome)}</td>${caixas}</tr>`).join('')}
        <tr class="meta"><td><small>META</small>Água</td>${caixas}</tr><tr class="meta"><td><small>META</small>Treino</td>${caixas}</tr></table></div>
      ${c.nutriNome ? `<div class="card sig"><div><span class="px" style="font-size:6.5pt;color:var(--mute)">NUTRICIONISTA</span><b>${esc(c.nutriNome)}</b><span style="font-size:9pt;color:var(--mute)">${['Nutricionista', c.nutriCrn && `CRN ${esc(c.nutriCrn)}`, c.nutriSite && esc(c.nutriSite)].filter(Boolean).join(' · ')}</span><div class="linha-ass">assinatura do nutricionista responsável</div></div><div class="carimbo ass">REVISADO<small>PELO NUTRICIONISTA</small></div></div>` : ''}
      <div class="gameover"><span>FIM DO DOCUMENTO · <span class="blink">PROCESSO EM ANDAMENTO</span></span><span>KEEP MOVING.</span></div>
    </div></div>`;
}

export function documento(id) {
  const p = M.paciente(id); const c = consultaBase(id); const v = prescricao(id); const pls = M.planosDe(v).filter((x) => x.refeicoes.length);
  const capa = [missoes(c), destaques(c), evolucao(p)].filter(Boolean).join('');
  const data = c?.data || hoje();
  const proc = `SS-${data.slice(0, 4)}-${String([...p.id].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) % 9000, 7) + 1000)}`;
  const protocolo = `<div class="protocolo"><div><span>Nº DO PROCESSO</span><b>${proc}</b></div><div><span>EMISSÃO</span><b>${br(data, true)}</b></div><div><span>CLASSIFICAÇÃO</span><b>PESSOAL</b></div><div><span>SITUAÇÃO</span><b>EM VIGOR</b></div></div>`;
  return `<article class="doc">
    <div class="rodape"><span>FORMULÁRIO SS-NUT/07 · ARQUIVAR COM O PROCESSO</span><span>${proc}</span></div>
    <div class="pg">${cabecalho(p, c)}<div class="corpo">${protocolo}${capa || '<p class="vazio">Sem missões, destaques ou pesagens marcadas para o PDF ainda.</p>'}</div></div>
    ${pls.map((x) => plano(p, v, x, pls.length > 1)).join('')}${checklist(p, pls)}</article>`;
}

export function render(id) {
  const p = id && M.paciente(id);
  if (!p) return `<h1>PDF do paciente</h1>${janela('Escolha o paciente', `<div class="pad list">${M.ativos().map((x) => `<div><a href="#/pdf/${x.id}" style="font-weight:700">${esc(x.nome)}</a></div>`).join('') || 'Nenhum paciente ativo.'}</div>`)}`;
  if (!A.pronto()) { A.carregar().then(() => atualizar()); return '<p>Carregando…</p>'; }
  const c = consultaBase(id);
  document.title = `Plano alimentar - ${p.nome} - ${br(c?.data || hoje(), true).replaceAll('/', '-')}`;
  return `<div class="flex naoimprime"><h1>PDF — ${esc(p.nome)}</h1><span class="sp"></span>
      <a class="btn" href="#/consulta/${id}">◂ Consulta</a><a class="btn" href="#/prescricao/${id}">◂ Prescrição</a>
      <button class="btn strong" data-a="imprimir">Imprimir / salvar PDF</button></div>
    <div class="note pad naoimprime" style="font-size:14px"><span>Na janela que abrir, em <b>Destino</b>, escolha <b>Salvar como PDF</b> e clique em <b>Salvar</b>. Em “Mais definições”, deixe <b>Gráficos de plano de fundo</b> marcado.
      O PDF usa: a consulta ${c ? `de ${br(c.data)}` : '(nenhuma ainda)'} (dever de casa = diretrizes, olho = relatório do período), as pesagens marcadas “no PDF” e a prescrição mais recente.</span></div>
    ${documento(id)}`;
}

export function acoes() {
  return { imprimir: () => window.print() };
}
window.addEventListener('afterprint', () => { document.title = 'Consultório'; });
window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/pdf')) document.title = 'Consultório'; });
