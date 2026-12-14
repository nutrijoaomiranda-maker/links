// A tela mais importante: cola da consulta passada, os 3 indicadores e o bloco de notas.
import { S, salvar } from '../store.js';
import { esc, hoje, uid, br, fmt, idade, difDias } from '../util.js';
import { janela, toast } from '../ui.js';
import { render as atualizar } from '../app.js';
import * as M from '../modelo.js';
import { graficos } from '../graficos.js';

let organizar = false;
let graf = false; // gráficos abertos na consulta
let editando = null; // id de uma consulta passada aberta para edição
const SENTE = ['Roupas mais largas', 'Medidas', 'Disposição', 'Músculo mais firme', 'Pele'];
const DEVER = 'Dever de casa';
const OLHO = '<svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><path d="M1 6c2-3.5 4.5-5 7-5s5 1.5 7 5c-2 3.5-4.5 5-7 5S3 9.5 1 6z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="6" r="2" fill="currentColor"/></svg>';

const rascunho = (id) => M.consultasDe(id).find((c) => !c.concluida);
function atual(id, criar) {
  let c = rascunho(id);
  if (!c && criar) { c = { id: uid(), pacienteId: id, data: hoje(), notas: '', ganchos: {}, deverStatus: {}, sente: {}, concluida: false }; S.db.consultas.push(c); }
  return c;
}

// Consulta onde o bloco de notas e a organização escrevem: a passada em edição ou a de hoje.
function alvo(id, criar) {
  const e = editando && S.db.consultas.find((c) => c.id === editando && c.pacienteId === id && c.concluida);
  if (e) return e;
  editando = null; return atual(id, criar);
}

function escolher() {
  const l = M.ativos();
  return `<h1>Consulta</h1>${janela('Escolha o paciente', `<div class="pad list">${l.map((p) => `<div class="flex"><a href="#/consulta/${p.id}" style="font-weight:700;flex:1">${esc(p.nome)}</a><span class="q">${esc(M.textoProximo(p).t)}</span></div>`).join('') || 'Nenhum paciente ativo.'}</div>`)}`;
}

function cola(p, ant, c) {
  const feeds = M.feedbacksDe(p.id).filter((f) => (ant ? f.data >= ant.data : true)).flatMap((f) => f.pontos.map((t) => ({ d: f.data, t })));
  const fb = feeds.length ? `<div><h2 style="margin-bottom:6px">Dos feedbacks semanais</h2><ul class="cola">${feeds.map((x) => `<li><span class="q" style="min-width:42px">${br(x.d)}</span>${esc(x.t)}</li>`).join('')}</ul></div>` : '';
  if (!ant) return `<div><h2>Primeira consulta</h2><p style="margin:6px 0 0">${p.objetivo ? `Objetivo: <b>${esc(p.objetivo)}</b>.` : ''} ${(p.tags || []).length ? `Etiquetas: ${p.tags.map(esc).join(', ')}.` : ''}</p></div>${roteiro(p, c)}${fb}`;
  const g = Object.entries(ant.ganchos || {}).filter(([t, x]) => !x.oculto && M.ganchos(ant.notas).includes(t));
  const dever = g.filter(([, x]) => x.cat === DEVER).map(([t]) => t);
  const estrela = g.filter(([, x]) => x.star && x.cat !== DEVER).map(([t]) => t);
  const st = c?.deverStatus || {};
  const ops = [['Cumpriu', 'ok'], ['Em parte', 'warn'], ['Não', 'bad']];
  return `
    <div><h2 style="margin-bottom:8px">Dever de casa combinado</h2>
      ${dever.map((t) => `<div class="flex" style="padding:7px 0;border-bottom:1px dotted #808080"><span style="flex:1 1 220px;font-size:16px">${esc(t)}</span>
        <span class="flex" style="gap:4px">${ops.map(([n, cl], k) => `<button class="btn sm ${st[t] === k ? `on ${cl}` : ''}" data-a="dever" data-t="${esc(t)}" data-k="${k}">${n}</button>`).join('')}</span></div>`).join('') || '<div class="q">Nenhum dever de casa marcado na consulta passada.</div>'}
    </div>
    <div><h2 style="margin-bottom:6px">Para puxar o gancho</h2>
      <ul class="cola">${estrela.map((t) => `<li><span class="warn">★</span>${esc(t)}</li>`).join('') || '<li class="q">Nada com ★ na consulta passada.</li>'}</ul></div>
    ${organizadas(ant)}
    ${fb}`;
}

// Roteiro da primeira consulta: clicar num tema escreve o título no bloco de notas. Fica verde quando já tem.
function roteiro(p, c) {
  const temas = (S.db.config.roteiro || []).filter((t) => p.genero === 'F' || !/menstrua/i.test(t));
  const notas = (c?.notas || '').toLowerCase();
  return `<div><h2 style="margin-bottom:4px">Roteiro de anamnese</h2><div class="q" style="font-size:13px;margin-bottom:6px">Clique num tema para ele entrar no bloco de notas. Os que você já anotou ficam marcados.</div>
    <div class="flex" style="gap:4px">${temas.map((t) => { const ja = notas.includes(t.toLowerCase() + ':'); return `<button class="btn sm ${ja ? 'on ok' : ''}" data-a="tema" data-t="${esc(t)}">${ja ? '✓ ' : ''}${esc(t)}</button>`; }).join('')}</div></div>`;
}

// Todas as anotações da consulta passada, já organizadas por categoria (sem as que ela tirou).
function organizadas(ant) {
  const gs = M.ganchos(ant.notas).filter((t) => !ant.ganchos?.[t]?.oculto);
  if (!gs.length) return '';
  const grupos = {};
  for (const t of gs) { const k = ant.ganchos?.[t]?.cat || 'Sem categoria'; (grupos[k] ||= []).push(t); }
  const ordem = [...S.db.config.categorias.filter((n) => n !== DEVER), 'Sem categoria'].filter((k) => grupos[k]);
  if (!ordem.length) return '';
  return `<details open><summary style="cursor:pointer"><h2 style="display:inline">Anotações da consulta passada</h2></summary>
      ${ordem.map((k) => `<div style="margin-top:8px"><b style="font-size:14px">${esc(k)}</b><ul class="cola">${grupos[k].map((t) => `<li><span class="q">•</span>${esc(t)}</li>`).join('')}</ul></div>`).join('')}
    </details>`;
}

function indicadores(p, ant, c) {
  const ps = M.pesagensDe(p.id), ult = ps.slice(-3);
  const ganhar = /ganh|massa|hipertrof/i.test(p.objetivo || '');
  const linhas = [
    ['Peso', (x) => x.peso, 'kg', ganhar ? 1 : -1],
    ['IMC', (x) => M.imc(x.peso, x.altura || p.altura), '', 0],
    ['Gordura', (x) => x.bio?.gord, '%', -1],
    ['Músculo', (x) => x.bio?.mMusc ?? x.bio?.musc, null, 1],
    ['Água', (x) => x.bio?.agua, '%', 1],
    ['Visceral', (x) => x.bio?.visc, '', -1],
    ['Cintura', (x) => x.circ?.cintura, 'cm', -1]
  ].filter(([, f]) => ult.some((x) => Number.isFinite(f(x))));
  const un = (n, x, u) => (u === null ? (x.bio?.mMusc != null ? 'kg' : '%') : u);
  const tab = ult.length ? `<div class="field scroll"><table class="ind" style="border-collapse:collapse;width:100%">
    <thead><tr class="q"><th></th>${ult.map((x, i) => `<th class="${i === ult.length - 1 ? 'now' : ''}" style="font-weight:${i === ult.length - 1 ? 700 : 400}">${x.data === hoje() ? 'Hoje ' : ''}${br(x.data)}</th>`).join('')}</tr></thead>
    <tbody>${linhas.map(([n, f, u, bom]) => `<tr style="border-top:1px dotted #808080"><td class="h" style="font-size:14px">${n}</td>${ult.map((x, i) => {
      const v = f(x), uu = un(n, x, u), last = i === ult.length - 1;
      let d = '';
      const antes = last ? ps.slice(0, -1).reverse().find((y) => Number.isFinite(f(y))) : null;
      if (antes && Number.isFinite(v)) {
        const dv = v - f(antes);
        if (Math.abs(dv) >= 0.05) d = ` <span style="font-size:13px" class="${bom === 0 ? 'q' : Math.sign(dv) === bom ? 'ok' : 'bad'}">${dv > 0 ? '▲' : '▼'}${fmt(Math.abs(dv))}</span>`;
      }
      return `<td class="${last ? 'now' : ''}">${Number.isFinite(v) ? fmt(v) + (uu ? (uu === '%' ? '%' : ' ' + uu) : '') : '—'}${d}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`
    : '<div class="field pad">Nenhuma pesagem ainda.</div>';
  const s = c?.sente || {};
  const sinal = { 1: ['▲', 'ok'], 0: ['=', 'q'], '-1': ['▼', 'bad'] };
  const entre = ant ? ps.filter((x) => x.data > ant.data) : [];
  const fbs = ant ? M.feedbacksDe(p.id).filter((f) => f.data >= ant.data) : [];
  return `
    <div class="flex" style="justify-content:flex-end;padding:8px 8px 0"><a class="btn strong" href="#/pesagens/${p.id}">+ Nova pesagem</a></div>
    <div class="pad" style="padding:10px 8px">${tab}
      <div class="field" style="padding:8px 12px"><div class="h" style="font-size:14px">O que ${p.genero === 'M' ? 'ele' : 'ela'} vê e sente <span class="q" style="font-weight:400">· clique para marcar ▲ = ▼</span></div>
        <div class="grid" style="gap:2px 10px;grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">${SENTE.map((n) => { const v = s[n]; const [ic, cl] = v == null ? ['·', 'q'] : sinal[v]; return `<button class="btn sm" data-a="sente" data-n="${esc(n)}" style="justify-content:space-between">${n} <b class="${cl}">${ic}</b></button>`; }).join('')}</div></div>
      ${ant ? `<details class="field" style="padding:8px 12px"><summary style="cursor:pointer;font-weight:700">Entre as consultas: ${entre.length} pesage${entre.length === 1 ? 'm' : 'ns'}, ${fbs.length} feedback${fbs.length === 1 ? '' : 's'}</summary>
        <div style="font-size:14px;padding-top:6px">${entre.map((x) => `${br(x.data)} ${fmt(x.peso)} kg`).join(' · ') || 'Sem pesagens no período.'}
        ${fbs.map((f) => `<div style="margin-top:8px;white-space:pre-wrap"><b>${br(f.data)}</b> ${esc(f.texto)}</div>`).join('')}</div></details>` : ''}
    </div>`;
}

function organizador(c) {
  const cats = S.db.config.categorias;
  const todos = M.ganchos(c?.notas);
  const gs = todos.filter((t) => !c.ganchos[t]?.oculto);
  const fora = todos.filter((t) => c.ganchos[t]?.oculto);
  return janela('Organizar anotações', `<div class="pad" style="padding:8px 6px">
    ${gs.map((t) => { const x = c.ganchos[t] || {}; return `<div class="flex"><div class="field" style="flex:1 1 300px;padding:6px 10px;font-size:15px">${esc(t)}</div>
      <span class="flex" style="gap:3px">${cats.map((n) => `<button class="btn sm ${x.cat === n ? 'on' : ''}" data-a="cat" data-t="${esc(t)}" data-n="${esc(n)}">${esc(n)}</button>`).join('')}
      <button class="btn sm ${x.star ? 'on warn' : ''}" data-a="star" data-t="${esc(t)}" title="Levar para a cola da próxima consulta" aria-label="Levar para a cola da próxima consulta" style="width:34px">★</button>
      <button class="btn sm ${x.eye ? 'on' : ''}" data-a="eye" data-t="${esc(t)}" title="Mostrar no PDF do paciente" aria-label="Mostrar no PDF do paciente" style="width:34px;${x.eye ? 'color:var(--navy)' : 'color:#808080'}">${OLHO}</button>
      <button class="btn sm" data-a="tirar" data-t="${esc(t)}" title="Tirar da organização (o texto continua no bloco de notas)" aria-label="Tirar da organização" style="width:34px">✕</button></span></div>`; }).join('') || '<div class="q">Escreva no bloco de notas e os ganchos aparecem aqui.</div>'}
    ${fora.length ? `<details style="padding-top:6px"><summary class="q" style="cursor:pointer">Tirados da organização (${fora.length})</summary>${fora.map((t) => `<div class="flex" style="padding:3px 0"><span class="q" style="flex:1 1 300px;text-decoration:line-through">${esc(t)}</span><button class="btn sm" data-a="voltar" data-t="${esc(t)}">Voltar</button></div>`).join('')}</details>` : ''}
    <div class="flex" style="justify-content:space-between;padding-top:8px;border-top:1px dotted #808080">
      <span class="flex"><label for="novacat" style="font-size:14px">Nova opção:</label><input id="novacat" class="field" placeholder="ex.: Treino" style="width:180px"><button class="btn strong" data-a="novaCat">+ Adicionar</button></span>
    </div></div>`, { dir: '★ cola da próxima · olho = vai para o PDF · ✕ tira da organização · o resto fica só para você' });
}

export function render(id) {
  const p = id && M.paciente(id);
  if (!p) return escolher();
  const ant = M.concluidas(id).at(-1), c = atual(id, false), ed = editando ? alvo(id, false) : null, nb = ed || c;
  const ult = ant ? difDias(ant.data, hoje()) : null;
  const n = M.ganchos(nb?.notas).length;
  const anteriores = M.concluidas(id).reverse();
  const i = idade(p.nasc);
  return `
  <div class="field flex" style="padding:10px 14px;gap:6px 28px;align-items:baseline">
    <h1>${esc(p.nome)}${i != null ? `, ${i}` : ''}</h1>
    <span><b>Consulta ${M.consultaXdeN(p)}</b></span><span>${esc(p.pacote ? 'Pacote ' + p.pacote.nome.toLowerCase() : 'Sem pacote')}</span>
    ${ult != null ? `<span>Última consulta há ${ult} dia${ult === 1 ? '' : 's'}</span>` : ''}${p.objetivo ? `<span>Objetivo: ${esc(p.objetivo)}</span>` : ''}
    <span class="sp"></span><a class="btn sm" href="#/cadastro/${p.id}">Cadastro</a>
  </div>
  <div class="row" style="align-items:stretch">
    ${janela('Cola da consulta passada', `<div class="note pad" style="margin-top:3px;padding:14px 16px 16px;gap:14px;flex:1">${cola(p, ant, c)}</div>`, { dir: ant ? br(ant.data) : '', cls: 'grow' })}
    ${janela('Os 3 indicadores', indicadores(p, ant, c), { dir: '3 últimas pesagens', cls: 'side' }).replace('class="win side"', 'class="win side" style="flex:1 1 460px"')}
  </div>
  ${M.pesagensDe(p.id).length > 1 ? `<details class="win" ${graf ? 'open' : ''} data-a="graf"><summary class="bar" style="cursor:pointer">Gráficos de evolução</summary>${graficos(p.id)}</details>` : ''}
  ${ed ? `<div class="field flex" style="padding:8px 14px;background:#ffffe1;justify-content:space-between"><b>Editando a consulta de ${br(ed.data, true)}</b>
    <span class="flex"><span style="font-size:14px">Data:</span><input type="date" id="dataEd" aria-label="Data da consulta" style="width:auto" class="field" data-ch="dataEd" value="${ed.data}"><button class="btn strong" data-a="fimEdicao">Terminar edição ✓</button></span></div>` : ''}
  ${janela(ed ? `Bloco de notas — consulta de ${br(ed.data)}` : 'Bloco de notas — consulta de hoje', `
    <textarea class="field" id="notas" data-in="notas" aria-label="Anotações da consulta" style="margin-top:3px;min-height:240px;padding:12px 14px;font:17px/1.6 Tahoma,Verdana,sans-serif" placeholder="Escreva solto. Separe os ganchos com travessão ( — ) ou Enter.">${esc(nb?.notas || '')}</textarea>
    <div class="flex" style="justify-content:space-between;padding:8px 4px 4px"><span class="q" id="contagem">Salvo automaticamente · ${n} gancho${n === 1 ? '' : 's'}</span>
    <span class="flex"><button class="btn strong" data-a="organizar">${organizar ? 'Fechar organização' : 'Organizar anotações'}</button></span></div>`, { dir: 'escreva solto, separe os ganchos com travessão ou Enter' })}
  ${organizar ? organizador(nb) : ''}
  ${ed ? '' : `<div class="flex" style="justify-content:flex-end"><a class="btn" href="#/prescricao/${p.id}">Ir para a prescrição ▸</a><button class="btn strong" data-a="concluir" ${c?.notas?.trim() ? '' : 'disabled'} title="Fecha a consulta de hoje: vira a cola da próxima">Concluir consulta ✓</button></div>`}
  ${anteriores.length ? `<details class="win"><summary class="bar" style="cursor:pointer">Consultas anteriores (${anteriores.length})</summary><div class="pad list">${anteriores.map((a) => `<div><div class="flex" style="justify-content:space-between"><b>${br(a.data, true)}</b><button class="btn sm" data-a="editar" data-c="${a.id}" ${a.id === editando ? 'disabled' : ''}>${a.id === editando ? 'Em edição' : 'Editar'}</button></div><div style="white-space:pre-wrap">${esc(a.notas)}</div></div>`).join('')}</div></details>` : ''}`;
}

export function acoes(id) {
  const re = () => atualizar(id);
  const g = (t) => { const c = alvo(id, true); return ((c.ganchos ||= {})[t] ||= {}); };
  return {
    notas: (el) => {
      const c = alvo(id, true); c.notas = el.value; salvar();
      const n = M.ganchos(c.notas).length; document.getElementById('contagem').textContent = `Salvo automaticamente · ${n} gancho${n === 1 ? '' : 's'}`;
      const b = document.querySelector('[data-a="concluir"]'); if (b) b.disabled = !c.notas.trim();
    },
    organizar: () => { organizar = !organizar; re(); },
    tema: (el) => {
      const c = alvo(id, true); const t = el.dataset.t + ': ';
      if (!c.notas.toLowerCase().includes(t.toLowerCase())) c.notas = (c.notas.trim() ? c.notas.replace(/\s+$/, '') + '\n' : '') + t;
      salvar(); re();
      const n = document.getElementById('notas'); if (n) { n.focus(); const i = n.value.toLowerCase().indexOf(t.toLowerCase()) + t.length; n.setSelectionRange(i, i); }
    },
    graf: (el, e) => { if (e.target.closest('summary')) { e.preventDefault(); graf = !graf; re(); } },
    editar: (el) => { editando = el.dataset.c; organizar = true; re(); window.scrollTo(0, document.getElementById('notas')?.getBoundingClientRect().top + window.scrollY - 120); toast('Editando a consulta passada. Tudo salva sozinho.'); },
    fimEdicao: () => { editando = null; organizar = false; re(); window.scrollTo(0, 0); toast('Consulta passada atualizada.'); },
    dataEd: (el) => { const c = alvo(id, false); if (c && el.value) { c.data = el.value; salvar(); re(); } },
    cat: (el) => { const x = g(el.dataset.t); x.cat = x.cat === el.dataset.n ? null : el.dataset.n; salvar(); re(); },
    star: (el) => { const x = g(el.dataset.t); x.star = !x.star; salvar(); re(); },
    eye: (el) => { const x = g(el.dataset.t); x.eye = !x.eye; salvar(); re(); },
    tirar: (el) => { const x = g(el.dataset.t); x.oculto = true; salvar(); re(); toast('Tirado da organização. O texto continua no bloco de notas.'); },
    voltar: (el) => { const x = g(el.dataset.t); x.oculto = false; salvar(); re(); },
    novaCat: () => { const v = document.getElementById('novacat').value.trim(); if (v && !S.db.config.categorias.includes(v)) { S.db.config.categorias.push(v); salvar(); } re(); },
    dever: (el) => { const c = atual(id, true); const k = +el.dataset.k; c.deverStatus[el.dataset.t] = c.deverStatus[el.dataset.t] === k ? undefined : k; salvar(); re(); },
    sente: (el) => { const c = atual(id, true); const ord = [undefined, 1, 0, -1]; const v = c.sente[el.dataset.n]; c.sente[el.dataset.n] = ord[(ord.indexOf(v) + 1) % 4]; salvar(); re(); },
    concluir: () => {
      const c = atual(id, false); if (!c) return;
      const gs = M.ganchos(c.notas);
      if (!gs.some((t) => !c.ganchos[t]?.oculto && (c.ganchos[t]?.cat === DEVER || c.ganchos[t]?.star)) && !confirm('Nenhum gancho com ★ nem dever de casa. A cola da próxima consulta vai ficar vazia. Concluir mesmo assim?')) return;
      c.concluida = true; c.data = hoje();
      const p = M.paciente(id); const x = M.proximo(p);
      if (x) { p.pacote.agenda[x.i].feita = true; c.encontro = x.i; }
      organizar = false; salvar(); re(); window.scrollTo(0, 0);
      toast('Consulta concluída. Ela vira a cola da próxima.');
    }
  };
}
