// Pesagens: nova pesagem (peso, bioimpedância, circunferências, dobras) e histórico editável.
import { S, salvar } from '../store.js';
import { esc, hoje, uid, br, num, fmt } from '../util.js';
import { janela, campo, toast } from '../ui.js';
import { render as atualizar, abrirParaPaciente } from '../app.js';
import * as M from '../modelo.js';
import { graficos } from '../graficos.js';

let f = null, chave = null, abertos = { bio: true, circ: false, dobras: false };

function vazio(p) {
  const u = M.ultimaPesagem(p.id);
  return { id: null, data: hoje(), origem: 'paciente', peso: '', altura: String(u?.altura || p.altura || ''), bio: {}, circ: {}, dobras: {}, obs: '' };
}
const txt = (v) => (v == null || v === '' || Number.isNaN(v) ? '' : String(v).replace('.', ','));
function deRegistro(x) {
  const conv = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, txt(v)]));
  return { id: x.id, data: x.data, origem: x.origem, peso: txt(x.peso), altura: txt(x.altura), bio: conv(x.bio), circ: conv(x.circ), dobras: conv(x.dobras), obs: x.obs || '' };
}

// Massa de gordura, massa livre e massa muscular saem sozinhas a partir do peso e dos %, se você não preencher.
function calculados() {
  const peso = num(f.peso), ok = (v) => Number.isFinite(v);
  const g = num(f.bio.gord), mgD = num(f.bio.mGord), m = num(f.bio.musc), mmD = num(f.bio.mMusc);
  // De % para kg e de kg para %: o que você digitar manda; o outro é calculado.
  const mg = ok(peso) && ok(g) ? (peso * g) / 100 : NaN;
  const mgBase = ok(mgD) ? mgD : mg;
  return {
    mGord: mg, gord: ok(peso) && peso > 0 && ok(mgD) ? (mgD / peso) * 100 : NaN,
    mLivre: ok(peso) && ok(mgBase) ? peso - mgBase : NaN,
    mMusc: ok(peso) && ok(m) ? (peso * m) / 100 : NaN, musc: ok(peso) && peso > 0 && ok(mmD) ? (mmD / peso) * 100 : NaN
  };
}

function grupo(nome, titulo, campos, un, dica) {
  const calc = nome === 'bio' ? calculados() : {};
  return `<details class="field" ${abertos[nome] ? 'open' : ''} data-grupo="${nome}" style="padding:6px 10px"><summary style="cursor:pointer;font-weight:700">${titulo} <span class="q" style="font-weight:400">${dica}</span></summary>
    <div class="grid" style="padding:6px 0 4px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">${campos.map(([k, r, u]) => {
      const auto = calc[k] != null && Number.isFinite(calc[k]);
      return campo(`${r}${(u ?? un) ? ` (${u ?? un})` : ''}`, `<input class="field" inputmode="decimal" data-in="g" data-grupo="${nome}" data-k="${k}" value="${esc(f[nome][k] || '')}" placeholder="${auto ? fmt(calc[k]) + ' (calculado)' : ''}">`);
    }).join('')}</div></details>`;
}

export function render(id) {
  const p = M.paciente(id);
  if (!p) return `<h1>Pesagens</h1><p>Abra pela consulta de um paciente.</p>`;
  if (chave !== id) { chave = id; f = vazio(p); }
  const im = M.imc(num(f.peso), num(f.altura));
  const hist = M.pesagensDe(id).reverse();
  return `
  <div class="note pad" style="flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:space-between;padding:12px 16px;gap:10px"><span><b>Esta é a aba que você compartilha.</b> O botão abre outra janela só com os gráficos e as pesagens, sem as suas anotações.</span><button class="btn strong" data-a="mostrar">Mostrar ao paciente ↗</button></div>
  <div class="row">
    ${janela(f.id ? 'Editar pesagem' : 'Nova pesagem', `<div class="pad" id="form">
      <div class="grid">
        ${campo('Data', `<input type="date" class="field" value="${f.data}" data-in="v" data-k="data">`)}
        ${campo('Peso (kg)', `<input class="field" inputmode="decimal" value="${esc(f.peso)}" data-in="v" data-k="peso" autofocus>`)}
        ${campo('Altura (cm)', `<input class="field" inputmode="decimal" value="${esc(f.altura)}" data-in="v" data-k="altura">`)}
        <div><span class="lbl">IMC calculado</span><div class="field" style="padding:5px 8px;min-height:34px"><b id="imc">${fmt(im)}</b></div></div>
      </div>
      <div class="flex"><span>Origem:</span>${[['paciente', 'Paciente enviou'], ['consulta', 'Feita na consulta']].map(([v, n]) => `<button class="btn sm ${f.origem === v ? 'on' : ''}" data-a="origem" data-v="${v}">${n}</button>`).join('')}</div>
      ${grupo('bio', 'Bioimpedância', M.BIO, '', '· preencha só o que veio')}
      ${grupo('circ', 'Circunferências', M.CIRC, 'cm', '')}
      ${grupo('dobras', 'Dobras cutâneas', M.DOBRAS, 'mm', '')}
      ${campo('Observação', `<textarea class="field" rows="2" data-in="v" data-k="obs">${esc(f.obs)}</textarea>`)}
      <div class="flex" style="justify-content:flex-end"><button class="btn" data-a="limpar">${f.id ? 'Cancelar edição' : 'Limpar'}</button><button class="btn strong" data-a="salvar">Salvar pesagem</button></div>
    </div>`, { cls: 'grow', dir: 'preencha só o que o paciente mandou' })}
    ${janela('Evolução', graficos(id), { dir: 'todas as pesagens' })}
    ${janela('Histórico de pesagens', `<div class="field scroll" style="margin-top:3px">${hist.length ? `<table class="t"><thead><tr><th>Data</th><th>Peso</th><th>Gordura</th><th>Músculo</th><th>Origem</th><th>no PDF</th><th></th></tr></thead><tbody>
      ${hist.map((x) => `<tr ${x.id === f.id ? 'style="background:var(--sel)"' : ''}><td>${br(x.data, true)}</td><td class="num">${fmt(x.peso)} kg</td><td class="num">${x.bio?.gord != null ? fmt(x.bio.gord) + '%' : '—'}</td><td class="num">${x.bio?.mMusc != null ? fmt(x.bio.mMusc) + ' kg' : x.bio?.musc != null ? fmt(x.bio.musc) + '%' : '—'}</td>
        <td class="q">${x.origem === 'consulta' ? 'consulta' : 'enviou'}</td><td><input type="checkbox" data-ch="pdf" data-id="${x.id}" ${x.pdf !== false ? 'checked' : ''} aria-label="Mostrar no PDF"></td>
        <td><button class="btn sm" data-a="editar" data-id="${x.id}">Editar</button> <button class="btn sm" data-a="excluir" data-id="${x.id}">Excluir</button></td></tr>
        ${x.obs ? `<tr><td colspan="7" class="q" style="border-top:0;white-space:normal;padding-top:0">${esc(x.obs)}</td></tr>` : ''}`).join('')}
      </tbody></table>` : '<div class="pad">Nenhuma pesagem ainda.</div>'}</div>`, { cls: 'side', dir: 'só você vê' })}
  </div>`;
}

// Atualiza IMC e os campos calculados sem redesenhar a tela (para não perder o cursor).
function calc() {
  const el = document.getElementById('imc'); if (el) el.textContent = fmt(M.imc(num(f.peso), num(f.altura)));
  const c = calculados();
  for (const k of ['mGord', 'mLivre', 'mMusc', 'gord', 'musc']) { const i = document.querySelector(`[data-grupo=bio][data-k=${k}]`); if (i) i.placeholder = Number.isFinite(c[k]) ? fmt(c[k]) + ' (calculado)' : ''; }
}

export function acoes(id) {
  const re = () => atualizar(id);
  const guardarAbertos = () => document.querySelectorAll('details[data-grupo]').forEach((d) => (abertos[d.dataset.grupo] = d.open));
  return {
    mostrar: () => abrirParaPaciente(id),
    v: (el) => { f[el.dataset.k] = el.value; calc(); },
    g: (el) => { f[el.dataset.grupo][el.dataset.k] = el.value; calc(); },
    re: () => { guardarAbertos(); re(); },
    origem: (el) => { guardarAbertos(); f.origem = el.dataset.v; re(); },
    limpar: () => { chave = null; re(); },
    editar: (el) => { guardarAbertos(); f = deRegistro(S.db.pesagens.find((x) => x.id === el.dataset.id)); abertos = { bio: true, circ: Object.keys(f.circ).length > 0, dobras: Object.keys(f.dobras).length > 0 }; re(); window.scrollTo(0, 0); },
    excluir: (el) => {
      const x = S.db.pesagens.find((y) => y.id === el.dataset.id);
      if (!confirm(`Excluir a pesagem de ${br(x.data, true)} (${fmt(x.peso)} kg)?`)) return;
      S.db.pesagens = S.db.pesagens.filter((y) => y !== x); if (f.id === x.id) chave = null; salvar(); re();
    },
    pdf: (el) => { S.db.pesagens.find((x) => x.id === el.dataset.id).pdf = el.checked; salvar(); },
    salvar: () => {
      const peso = num(f.peso);
      if (!(peso > 0)) return toast('Falta o peso.');
      const nums = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, num(v)]).filter(([, v]) => Number.isFinite(v)));
      const bio = nums(f.bio); const c = calculados();
      if (bio.mGord == null && Number.isFinite(c.mGord)) bio.mGord = Math.round(c.mGord * 10) / 10;
      if (bio.mLivre == null && Number.isFinite(c.mLivre)) bio.mLivre = Math.round(c.mLivre * 10) / 10;
      if (bio.mMusc == null && Number.isFinite(c.mMusc)) bio.mMusc = Math.round(c.mMusc * 10) / 10;
      if (bio.gord == null && Number.isFinite(c.gord)) bio.gord = Math.round(c.gord * 10) / 10;
      if (bio.musc == null && Number.isFinite(c.musc)) bio.musc = Math.round(c.musc * 10) / 10;
      const reg = { pacienteId: id, data: f.data || hoje(), origem: f.origem, peso, altura: num(f.altura) || null, bio, circ: nums(f.circ), dobras: nums(f.dobras), obs: f.obs.trim() };
      if (f.id) Object.assign(S.db.pesagens.find((x) => x.id === f.id), reg);
      else S.db.pesagens.push({ id: uid(), pdf: true, ...reg });
      const p = M.paciente(id); if (reg.altura) p.altura = reg.altura;
      guardarAbertos(); chave = null; salvar(); re(); toast('Pesagem salva.');
    }
  };
}
