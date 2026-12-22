// Tela para mostrar ao paciente: só pesagens, bioimpedância, medidas e gráficos. Abre numa aba à parte,
// sem menu e sem anotações. Nada aqui altera os dados.
import { esc, br, fmt, hoje } from '../util.js';
import * as M from '../modelo.js';
import { graficos } from '../graficos.js';

const ganhar = (p) => /ganh|massa|hipertrof/i.test(p.objetivo || '');

// Completa massas que não foram digitadas (mesma regra da tela de pesagem).
function bioDe(x) {
  const b = { ...(x.bio || {}) }, peso = x.peso, ok = Number.isFinite;
  if (!ok(b.mGord) && ok(peso) && ok(b.gord)) b.mGord = (peso * b.gord) / 100;
  if (!ok(b.gord) && ok(peso) && peso > 0 && ok(b.mGord)) b.gord = (b.mGord / peso) * 100;
  if (!ok(b.mMusc) && ok(peso) && ok(b.musc)) b.mMusc = (peso * b.musc) / 100;
  if (!ok(b.musc) && ok(peso) && peso > 0 && ok(b.mMusc)) b.musc = (b.mMusc / peso) * 100;
  if (!ok(b.mLivre) && ok(peso) && ok(b.mGord)) b.mLivre = peso - b.mGord;
  return b;
}

// 1 = subir é bom, -1 = descer é bom, 0 = neutro.
function sentido(p, grupo, k) {
  const g = ganhar(p);
  if (k === 'peso' || k === 'imc') return g ? 1 : -1;
  if (grupo === 'bio') return { gord: -1, mGord: -1, musc: 1, mMusc: 1, mLivre: 1, visc: -1, agua: 1, idadeMet: -1 }[k] || 0;
  if (grupo === 'circ') return ['cintura', 'abdomen', 'quadril'].includes(k) ? -1 : g ? 1 : 0;
  if (grupo === 'dobras') return -1;
  return 0;
}
const seta = (d, bom, un, casas = 1) => {
  if (!Number.isFinite(d) || Math.abs(d) < 0.05) return '<span class="neutro">= igual</span>';
  const cls = bom === 0 ? 'neutro' : Math.sign(d) === bom ? 'bom' : 'ruim';
  return `<span class="${cls}">${d > 0 ? '▲' : '▼'} ${fmt(Math.abs(d), casas)}${un ? ' ' + un : ''}</span>`;
};

function kpi(rot, serie, un, bom, unDelta, classe) {
  const pts = serie.filter((x) => Number.isFinite(x.v));
  if (!pts.length) return '';
  const ult = pts.at(-1), pri = pts[0], ant = pts.at(-2), cl = classe ? classe(ult) : '';
  return `<div class="field kpi"><span class="h">${rot}</span><b class="num">${fmt(ult.v)}<small> ${un}</small></b>
    ${cl ? `<span class="classe">${cl}</span>` : ''}
    ${pts.length > 1 ? `<span class="q">${seta(ult.v - pri.v, bom, unDelta)} desde ${br(pri.d)}</span>` : `<span class="q">${br(ult.d)}</span>`}
    ${ant && ant !== pri ? `<span class="q">${seta(ult.v - ant.v, bom, unDelta)} desde a anterior</span>` : ''}</div>`;
}

function tabela(titulo, un, linhas, cols, p, grupo) {
  const vis = linhas.filter(([, , f]) => cols.some((x) => Number.isFinite(f(x))));
  if (!vis.length) return '';
  const n = cols.length;
  return `<section class="win"><div class="bar"><span>${titulo}</span>${un ? `<small>${un}</small>` : ''}</div>
    <div class="scroll"><table class="t ind mostra"><thead><tr><th></th>${cols.map((x, i) => `<th class="${i === n - 1 ? 'now' : ''}">${br(x.data, true)}${x.data === hoje() ? ' · hoje' : ''}</th>`).join('')}${n > 1 ? '<th>Evolução total</th>' : ''}</tr></thead>
    <tbody>${vis.map(([k, rot, f, u]) => {
      const vs = cols.map(f); const com = vs.filter(Number.isFinite);
      const d = com.length > 1 ? com.at(-1) - com[0] : NaN;
      return `<tr><td>${esc(rot)}</td>${vs.map((v, i) => `<td class="${i === n - 1 ? 'now' : ''}">${Number.isFinite(v) ? fmt(v) + (u ? ` <small>${u}</small>` : '') : '—'}</td>`).join('')}${n > 1 ? `<td class="tot">${com.length > 1 ? seta(d, sentido(p, grupo, k), u) : '—'}</td>` : ''}</tr>`;
    }).join('')}</tbody></table></div></section>`;
}

export function render(id) {
  const p = id && M.paciente(id);
  if (!p) return '<h1>Paciente não encontrado</h1><p>Volte para a aba do consultório e abra de novo.</p>';
  document.title = `Evolução · ${p.nome}`;
  const ps = M.pesagensDe(id);
  const alt = (x) => x.altura || p.altura;
  const cab = `<div class="vit-cab"><div><span class="lbl">Registro de evolução</span><h1>${esc(p.nome)}</h1></div>
    <div class="vit-info">${ps.length ? `<span>Acompanhamento desde <b>${br(ps[0].data, true)}</b></span><span><b>${ps.length}</b> pesage${ps.length === 1 ? 'm' : 'ns'}</span>` : ''}${p.pacote ? `<span>Consulta <b>${M.consultaXdeN(p)}</b></span>` : ''}${p.objetivo ? `<span>Objetivo: <b>${esc(p.objetivo)}</b></span>` : ''}</div>
    <button class="btn sm naoimprime" data-a="atualizar" title="Puxa as pesagens novas da aba do consultório">⟳ Atualizar</button></div>`;
  if (!ps.length) return cab + '<div class="note pad">Ainda não há pesagens.</div>';

  const serie = (f) => ps.map((x) => ({ d: x.data, v: f(x) }));
  const bom = ganhar(p) ? 1 : -1;
  const kpis = [kpi('Peso', serie((x) => x.peso), 'kg', bom, 'kg'), kpi('IMC', serie((x) => M.imc(x.peso, alt(x))), '', bom, '', (x) => M.classeImc(x.v, p, x.d)),
    kpi('Gordura corporal', serie((x) => bioDe(x).gord), '%', -1, 'pontos'), kpi('Massa muscular', serie((x) => bioDe(x).mMusc), 'kg', 1, 'kg')].filter(Boolean);

  // Colunas: a primeira pesagem e as 4 mais recentes.
  const cols = ps.length <= 5 ? ps : [ps[0], ...ps.slice(-4)];
  const base = [['peso', 'Peso', (x) => x.peso, 'kg'], ['imc', 'IMC', (x) => M.imc(x.peso, alt(x)), '']];
  const bio = M.BIO.map(([k, r, u]) => [k, r, (x) => bioDe(x)[k], u]);
  const circ = M.CIRC.map(([k, r]) => [k, r, (x) => x.circ?.[k], '']);
  const dob = M.DOBRAS.map(([k, r]) => [k, r, (x) => x.dobras?.[k], '']);
  return `${cab}
    ${kpis.length ? `<div class="vit-kpis">${kpis.join('')}</div>` : ''}
    ${ps.length > 1 ? `<section class="win"><div class="bar"><span>Gráficos de evolução</span><small>todas as pesagens</small></div>${graficos(id)}</section>` : ''}
    ${tabela('Peso e balança', ps.length > 5 ? 'primeira pesagem e as 4 mais recentes' : '', [...base, ...bio], cols, p, 'bio')}
    ${tabela('Circunferências', 'em cm', circ, cols, p, 'circ')}
    ${tabela('Dobras cutâneas', 'em mm', dob, cols, p, 'dobras')}
    <div class="q" style="text-align:center">▲ ▼ verde: mudou na direção do seu objetivo · laranja: pede atenção</div>`;
}

export function acoes(id) {
  return { atualizar: () => window.dispatchEvent(new Event('consultorio:atualizar-vitrine')) };
}
