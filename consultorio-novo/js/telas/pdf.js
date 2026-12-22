// PDF do paciente: prévia na tela e "Imprimir / salvar PDF". Tudo sai dos dados do app.
import { S } from '../store.js';
import { esc, hoje, br, fmt, addDias } from '../util.js';
import { janela } from '../ui.js';
import { render as atualizar } from '../app.js';
import * as M from '../modelo.js';
import * as A from '../alimentos.js';

const DEVER = 'Dever de casa';
const ROTULO = { Positivo: 'Ponto positivo', Negativo: 'Ponto de atenção' };
const LETRA = 'ABCDEFGHIJ';

// Consulta que vai para o PDF: a de hoje (se já tem anotação) ou a última concluída.
export function consultaBase(id) {
  const l = M.consultasDe(id);
  return l.find((c) => !c.concluida && c.notas?.trim()) || l.filter((c) => c.concluida).at(-1) || null;
}
export function prescricao(id) {
  return S.db.prescricoes.filter((p) => p.pacienteId === id).sort((a, b) => a.data.localeCompare(b.data) || a.criadoEm - b.criadoEm).at(-1);
}
const nomeAlimento = (a) => {
  if (!a) return '?';
  const [p, ...r] = a.nome.split(', ');
  return r.length ? `${p} <span class="det">(${esc(r.join(', ').replace(/\s*\(.*?\)\s*/g, ' ').trim())})</span>` : esc(p);
};
const un = (a) => (a?.liquido ? 'ml' : 'g');
const LOGO = '<img class="logo" src="img/logo.svg" alt="">';
const marca = (sub) => `<div class="marca">${LOGO}<div class="nome"><b>SHARK SQUAD</b><small>${sub}</small></div></div>`;

function cabecalho(p, c) {
  const ag = M.agenda(p);
  let n = 0, proxTxt = '';
  if (ag.length) {
    const feitas = ag.filter((x) => x.feita).length;
    n = c && c.concluida && c.encontro != null ? c.encontro + 1 : Math.min(ag.length, feitas + (c && !c.concluida ? 1 : 0));
    const futuras = ag.filter((x) => !x.feita);
    const prox = c && !c.concluida ? futuras[1] : futuras[0];
    if (prox) proxTxt = `${br(prox.data, true)}${prox.hora ? ` · ${prox.hora.replace(':00', 'h').replace(':', 'h')}` : ''}`;
  }
  const data = c?.data || hoje();
  const nMetas = c ? M.pontosDe(c).filter((x) => x.cat === DEVER).length : 0;
  return `<header class="top">${marca('Nutrição · Plano alimentar')}
    <div class="quem"><b>${esc(p.nome)}</b><span>${[n ? `Consulta ${n} de ${ag.length}` : '', br(data, true)].filter(Boolean).join(' · ')}</span></div>
  </header>
  ${ag.length ? `<div class="resumo">
    <div class="kpi"><span class="l">Consulta</span><b>${n || '–'} <small>de ${ag.length}</small></b><div class="trilha">${ag.map((_, i) => `<i class="${i < n - 1 ? 'on' : i === n - 1 ? 'cur' : ''}"></i>`).join('')}</div></div>
    <div class="kpi prox"><span class="l">Próximo encontro</span><b>${proxTxt || 'Fim do pacote'}</b></div>
    <div class="kpi"><span class="l">Metas do período</span><b>${nMetas}</b></div></div>` : ''}`;
}
const mini = (titulo, p, extra = '') => `<header class="mini">${LOGO}<b>${titulo}</b><span class="quem"><b>${esc(p.nome)}</b>${extra}</span></header>`;

function metas(c) {
  if (!c) return '';
  const gs = M.pontosDe(c).filter((x) => x.cat === DEVER).map((x) => x.t);
  if (!gs.length) return '';
  return `<section><h2>Suas metas até o próximo encontro <small>marque quando cumprir</small></h2>
    <ul class="card metas">${gs.map((t, i) => `<li><span class="n">${i + 1}</span><span class="txt">${esc(t)}</span><span class="box"></span></li>`).join('')}</ul></section>`;
}
function destaques(c) {
  if (!c) return '';
  const ps = M.pontosDe(c).filter((x) => x.eye && x.cat !== DEVER);
  if (!ps.length) return '';
  return `<section><h2>Destaques da consulta</h2><div class="dest">${ps.map((x) => { const r = ROTULO[x.cat];
    return `<div class="${esc(x.cat || '')}">${r ? `<b>${r}</b>` : ''}${esc(x.t)}</div>`; }).join('')}</div></section>`;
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
    if (ps.length > 1 && Number.isFinite(v0) && Math.abs(v - v0) >= 0.05) { const dv = v - v0; d = `<em class="${Math.sign(dv) === bom ? 'bom' : bom ? 'ruim' : 'neutro'}">${dv > 0 ? '▲' : '▼'} ${fmt(Math.abs(dv))} ${uDelta} desde o início</em>`; }
    return `<div class="kpi"><span class="l">${rot}</span><b>${fmt(v)} <small>${u}</small></b>${d}</div>`;
  };
  const stats = [stat('Peso', ult.peso, 'kg', ini.peso, ganhar ? 1 : -1, 'kg'), stat('Gordura corporal', ult.bio?.gord, '%', ini.bio?.gord, -1, ult.bio?.gord != null && ini.bio?.gord != null ? 'pontos' : ''), stat('Massa muscular', musc(ult), muscUn, musc(ini), 1, muscUn === 'kg' ? 'kg' : 'pontos')].filter(Boolean);
  // gráfico do peso: linha com área clara, ponto atual em amarelo
  const pts = ps.slice(-8); let graf = '';
  if (pts.length > 1) {
    const vs = pts.map((x) => x.peso); let lo = Math.floor(Math.min(...vs) - 0.5), hi = Math.ceil(Math.max(...vs) + 0.5); if (hi - lo < 2) hi = lo + 2;
    const X = (i) => 70 + i * (480 / (pts.length - 1)), Y = (v) => 22 + ((hi - v) / (hi - lo)) * 92;
    const passos = Math.min(4, hi - lo), marcas = Array.from({ length: passos + 1 }, (_, k) => lo + ((hi - lo) * k) / passos);
    const linha = vs.map((v, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(v)}`).join(' ');
    graf = `<svg viewBox="0 0 600 138" width="100%" font-family="PDFTexto, sans-serif" role="img" aria-label="Evolução do peso">
      <g stroke="#E3E7EE">${marcas.map((v) => `<line x1="44" x2="590" y1="${Y(v)}" y2="${Y(v)}"/>`).join('')}</g>
      <g font-size="9" fill="#4B5563" text-anchor="end">${marcas.map((v) => `<text x="36" y="${Y(v) + 3}">${fmt(v, Number.isInteger(v) ? 0 : 1)}</text>`).join('')}</g>
      <path d="${linha} L${X(vs.length - 1)} 114 L${X(0)} 114 Z" fill="#E8F0FF"/>
      <path d="${linha}" fill="none" stroke="#0066FF" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
      ${pts.map((x, i) => { const last = i === pts.length - 1; return `<circle cx="${X(i)}" cy="${Y(x.peso)}" r="${last ? 7 : 5}" fill="${last ? '#FFD700' : '#fff'}" stroke="${last ? '#0A1628' : '#0066FF'}" stroke-width="2.5"/>`; }).join('')}
      <g font-size="10" font-weight="700" fill="#0A1628" text-anchor="middle">${pts.map((x, i) => `<text x="${X(i)}" y="${Y(x.peso) - 12}">${fmt(x.peso)}</text>`).join('')}</g>
      <g font-size="9" fill="#4B5563" text-anchor="middle">${pts.map((x, i) => `<text x="${X(i)}" y="132">${br(x.data)}</text>`).join('')}</g></svg>`;
  }
  const u3 = ps.slice(-3);
  const linhas = [['Peso', (x) => x.peso, ' kg'], ['Gordura corporal', (x) => x.bio?.gord, '%'], ['Massa muscular', (x) => x.bio?.mMusc, ' kg'], ['Massa muscular', (x) => (x.bio?.mMusc == null ? x.bio?.musc : null), '%'], ['Água corporal', (x) => x.bio?.agua, '%'], ['Cintura', (x) => x.circ?.cintura, ' cm'], ['Quadril', (x) => x.circ?.quadril, ' cm']]
    .filter(([, f]) => u3.some((x) => Number.isFinite(f(x))));
  const tabela = `<table class="mt"><tr><th></th>${u3.map((x, i) => `<th class="${i === u3.length - 1 ? 'now' : ''}">${br(x.data)}${i === u3.length - 1 && x.data === hoje() ? ' · hoje' : ''}</th>`).join('')}</tr>
    ${linhas.map(([n, f, u]) => `<tr><td>${n}</td>${u3.map((x, i) => `<td class="${i === u3.length - 1 ? 'now' : ''}">${Number.isFinite(f(x)) ? fmt(f(x)) + u : '—'}</td>`).join('')}</tr>`).join('')}</table>`;
  return `<section><h2>Sua evolução <small>${ps.length > 1 ? `desde ${br(ini.data)}` : br(ini.data)}</small></h2>
    ${stats.length ? `<div class="stats">${stats.join('')}</div>` : ''}
    ${graf ? `<div class="card chart">${graf}</div>` : ''}<div class="card tab">${tabela}</div></section>`;
}

// Vegetais A e B: botão na refeição ou observação que fala deles.
export const temVeg = (r) => r.vegAB || /grupos?\s*a\b|\ba\s+e\s+b\b/i.test(r.obs || '');
function listaVeg() {
  const c = S.db.config;
  return `<section class="card bloco"><h2>Vegetais à vontade <small>baixíssimas calorias: use sem pesar</small></h2>
    <div class="vg"><div><b>Grupo A</b><span>${esc(c.vegA || '')}</span></div><div><b>Grupo B</b><span>${esc(c.vegB || '')}</span></div></div></section>`;
}
function plano(p, v, pr, varios) {
  if (!pr || !pr.refeicoes.length) return '';
  const refs = [...pr.refeicoes].sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'));
  const item = (it) => { const a = A.alimento(it.ref); const g = Math.round(it.qtd * it.medida.g);
    return `<div class="it"><span><b>${esc(A.qtdTexto(it.qtd, it.medida))}</b> ${it.medida.g === 1 ? 'de ' : '· '}${nomeAlimento(a)}</span>${it.medida.g <= 1 ? '' : `<span class="g">${g} ${un(a)}</span>`}</div>
      ${(it.subs || []).map((s) => { const sa = A.alimento(s.ref); return `<div class="sub">ou <b>${esc(A.qtdTexto(s.qtd, s.medida))}</b> · ${nomeAlimento(sa)}${s.medida.g <= 1 ? '' : ` (${Math.round(s.qtd * s.medida.g)} ${un(sa)})`}</div>`; }).join('')}`; };
  const veg = refs.some(temVeg);
  const meals = refs.map((r) => { const ops = r.opcoes.filter((o) => o.itens.length); if (!ops.length && !r.obs) return '';
    return `<section class="card meal"><div class="hd">${r.hora ? `<span class="hora">${esc(r.hora)}</span>` : ''}<b>${esc(r.nome)}</b>${ops.length > 1 ? `<small>escolha 1 das ${ops.length} opções</small>` : ''}</div>
      ${ops.length ? `<div class="opts" style="--n:${Math.min(ops.length, 3)}">${ops.map((o, k) => `<div class="opt">${ops.length > 1 ? `<div class="ol">Opção ${LETRA[k] || k + 1}</div>` : ''}${o.itens.map(item).join('')}</div>`).join('')}</div>` : ''}
      ${r.vegAB ? '<div class="obs veg">Vegetais dos grupos A e B à vontade (lista no fim do plano).</div>' : ''}
      ${r.obs?.trim() ? `<div class="obs">${esc(r.obs.trim())}</div>` : ''}</section>`; }).join('');
  return `<div class="pg">${mini('Plano alimentar', p, ` · a partir de ${br(v.data, true)}`)}
    <div class="corpo">${varios ? `<h2 class="plnome">${esc(pr.nome)}</h2>` : ''}<div class="meals">${meals}</div>
    ${veg ? listaVeg() : ''}
    ${pr.obsGeral?.trim() ? `<section class="card bloco"><h2>Orientações gerais</h2><div class="txt">${esc(pr.obsGeral.trim())}</div></section>` : ''}</div></div>`;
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
  return `<div class="pg">${mini('Registro da semana', p, ' · semana de ____/____')}
    <div class="corpo">
      <p class="lead">Marque cada refeição feita conforme o plano. Não precisa ser perfeito: o objetivo é enxergar a sua semana.</p>
      <div class="card"><table class="ck"><tr><th>Refeição</th>${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => `<th>${d}</th>`).join('')}</tr>
        ${refs.map((r) => `<tr><td><small>${esc(r.hora || '')}</small>${esc(r.nome)}</td>${caixas}</tr>`).join('')}
        <tr class="meta"><td><small>Meta</small>Água</td>${caixas}</tr><tr class="meta"><td><small>Meta</small>Treino</td>${caixas}</tr></table></div>
      ${c.nutriNome ? `<div class="card sig">${LOGO}<div><span class="l">Seu nutricionista</span><b>${esc(c.nutriNome)}</b><span>${['Nutricionista', c.nutriCrn && `CRN ${esc(c.nutriCrn)}`, c.nutriSite && esc(c.nutriSite)].filter(Boolean).join(' · ')}</span></div><div class="linha-ass">assinatura</div></div>` : ''}
    </div></div>`;
}

export function documento(id) {
  const p = M.paciente(id); const c = consultaBase(id); const v = prescricao(id); const pls = M.planosDe(v).filter((x) => x.refeicoes.length);
  const capa = [metas(c), destaques(c), evolucao(p)].filter(Boolean).join('');
  const cf = S.db.config;
  return `<article class="doc">
    <div class="rodape"><span><b>SHARK SQUAD</b> · Nutrição</span><span>${[cf.nutriNome && esc(cf.nutriNome), cf.nutriCrn && `CRN ${esc(cf.nutriCrn)}`, cf.nutriSite && esc(cf.nutriSite)].filter(Boolean).join(' · ')}</span></div>
    <div class="pg">${cabecalho(p, c)}<div class="corpo">${capa || '<p class="vazio">Sem metas, destaques ou pesagens marcadas para o PDF ainda.</p>'}</div></div>
    ${pls.map((x) => plano(p, v, x, pls.length > 1)).join('')}${checklist(p, pls)}</article>`;
}

export function render(id) {
  const p = id && M.paciente(id);
  if (!p) return `<h1>PDF do paciente</h1>${janela('Escolha o paciente', `<div class="pad list">${M.ativos().map((x) => `<div><a href="#/pdf/${x.id}" style="font-weight:700">${esc(x.nome)}</a></div>`).join('') || 'Nenhum paciente ativo.'}</div>`)}`;
  if (!A.pronto()) { A.carregar().then(() => atualizar()); return '<p>Carregando…</p>'; }
  const c = consultaBase(id);
  document.title = `Plano alimentar - ${p.nome} - ${br(c?.data || hoje(), true).replaceAll('/', '-')}`;
  return `<div class="flex naoimprime"><h2 style="margin:0">PDF do paciente</h2><span class="sp"></span>
      <button class="btn strong" data-a="imprimir">Imprimir / salvar PDF</button></div>
    <div class="note pad naoimprime" style="font-size:14px"><span>Na janela que abrir, em <b>Destino</b>, escolha <b>Salvar como PDF</b> e clique em <b>Salvar</b>. Em “Mais definições”, deixe <b>Gráficos de plano de fundo</b> marcado.
      O PDF usa: a consulta ${c ? `de ${br(c.data)}` : '(nenhuma ainda)'} (dever de casa = metas, olho = destaques), as pesagens marcadas “no PDF” e a prescrição mais recente.</span></div>
    ${documento(id)}`;
}

export function acoes() {
  return { imprimir: () => window.print() };
}
window.addEventListener('afterprint', () => { document.title = 'Consultório'; });
window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/pdf')) document.title = 'Consultório'; });
