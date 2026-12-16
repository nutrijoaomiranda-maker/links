// Prescrição montada na consulta: refeições, opções, alimentos em medida caseira + gramas, substituições e cálculo ao vivo.
import { S, salvar } from '../store.js';
import { esc, hoje, uid, br, num, fmt } from '../util.js';
import { janela, campo, modal, toast } from '../ui.js';
import { render as atualizar } from '../app.js';
import * as M from '../modelo.js';
import * as A from '../alimentos.js';
import { painelEsqueleto, criarRefeicoes, verAba, temEsqueleto } from './esqueleto.js';

let versaoSel = {}; // paciente -> id da prescrição aberta
let planoSel = {}; // paciente -> id do planejamento aberto
const abertasSubs = new Set();
const SUGESTOES = [['07:00', 'Café da manhã'], ['10:00', 'Lanche da manhã'], ['12:30', 'Almoço'], ['16:00', 'Lanche da tarde'], ['17:30', 'Pré-treino'], ['20:00', 'Jantar'], ['22:00', 'Ceia']];

const prescricoesDe = (id) => S.db.prescricoes.filter((p) => p.pacienteId === id).sort((a, b) => a.data.localeCompare(b.data) || a.criadoEm - b.criadoEm);
function versao(id) {
  const l = prescricoesDe(id);
  return l.find((p) => p.id === versaoSel[id]) || l.at(-1);
}
// Planejamento aberto (dia sem treino, dia de treino…) dentro da versão aberta.
function atual(id) {
  const v = versao(id); if (!v) return null;
  const pl = M.planosDe(v);
  return pl.find((x) => x.id === planoSel[id]) || pl[0];
}
const novosIds = (pl) => { pl.refeicoes.forEach((r) => { r.id = uid(); r.opcoes.forEach((o) => o.itens.forEach((it) => (it.id = uid()))); }); return pl; };
function criar(id, copiar) {
  if (copiar) M.planosDe(copiar);
  const p = copiar ? JSON.parse(JSON.stringify(copiar)) : { planos: [{ id: uid(), nome: 'Plano principal', metaKcal: 0, obsGeral: '', refeicoes: [] }] };
  Object.assign(p, { id: uid(), pacienteId: id, data: hoje(), criadoEm: Date.now() });
  S.db.prescricoes.push(p); versaoSel[id] = p.id; if (!copiar) planoSel[id] = p.planos[0].id; salvar(); return p;
}
const ordenar = (pr) => pr.refeicoes.sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'));
const opcao = (r) => r.opcoes[Math.min(r.opAtiva || 0, r.opcoes.length - 1)];
const gramas = (it) => it.qtd * it.medida.g;
const qtdCampo = (it) => String(it.medida.g === 1 ? Math.round(it.qtd) : Math.round(it.qtd * 100) / 100).replace('.', ',');
const soma = (itens) => itens.reduce((t, it) => { const n = A.nutri(it.ref, gramas(it)); for (const k in n) t[k] += n[k]; return t; }, { kcal: 0, prot: 0, carb: 0, lip: 0, fibra: 0 });
const f0 = (n) => fmt(n, 0);

function item(r, it, ix) {
  const a = A.alimento(it.ref); const n = A.nutri(it.ref, gramas(it)); const ms = A.medidasDe(it.ref);
  const subsAberto = abertasSubs.has(it.id); const livre = it.medida.g === 0;
  return `<div style="border-bottom:1px dotted #808080;padding:6px 0">
    <div class="flex" style="gap:6px 10px">
      <span style="flex:1 1 170px;font-weight:700">${esc(a?.nome || '(alimento apagado)')}${it.ref.startsWith('meu:') && a ? ` <button class="btn sm" data-a="editarAlim" data-ref="${it.ref}" title="Editar este alimento de Meus alimentos" style="font-weight:400">Editar</button>` : ''}</span>
      <span class="flex" style="gap:6px 10px;flex:0 1 auto;justify-content:flex-end"><span class="flex" style="gap:4px;flex-wrap:nowrap">${livre ? '' : `<button class="btn sm" data-a="qtd" data-r="${r.id}" data-i="${ix}" data-d="-1" aria-label="Diminuir">−</button>
        <input class="field num" data-ch="qtdDig" data-r="${r.id}" data-i="${ix}" value="${qtdCampo(it)}" inputmode="decimal" aria-label="Quantidade" style="width:64px;min-height:30px;font-size:14px;padding:2px 6px;text-align:right" onfocus="this.select()">`}
        <select class="field" data-ch="medida" data-r="${r.id}" data-i="${ix}" style="width:auto;min-height:30px;font-size:14px;padding:2px 4px" aria-label="Unidade: gramas ou medida caseira">
          ${ms.map((m) => `<option value="${esc(m.nome)}" ${m.nome === it.medida.nome ? 'selected' : ''}>${esc(m.nome)}${m.g > 1 ? ` (${fmt(m.g, 0)} ${a?.liquido ? 'ml' : 'g'})` : ''}</option>`).join('')}
          <option value="__nova">+ nova medida…</option></select>
        ${livre ? '' : `<button class="btn sm" data-a="qtd" data-r="${r.id}" data-i="${ix}" data-d="1" aria-label="Aumentar">+</button>`}</span>
      <span class="num q" style="min-width:54px;text-align:right">${livre ? '' : `${f0(gramas(it))} ${a?.liquido ? 'ml' : 'g'}`}</span>
      <span class="num" style="min-width:66px;text-align:right">${f0(n.kcal)} kcal</span>
      <span class="num q" style="min-width:130px">P ${f0(n.prot)} · C ${f0(n.carb)} · G ${f0(n.lip)}</span>
      <button class="btn sm ${subsAberto ? 'on' : ''}" data-a="verSubs" data-id="${it.id}">Trocas${it.subs?.length ? ` (${it.subs.length})` : ''}</button>
      <button class="btn sm" data-a="tirar" data-r="${r.id}" data-i="${ix}" aria-label="Tirar alimento" title="Tirar">✕</button></span>
    </div>
    ${subsAberto ? `<div class="note" style="margin:6px 0 2px 14px;padding:6px 10px;display:flex;flex-direction:column;gap:2px">
      <span class="q">Trocas de ${esc(a?.nome || '')} (${f0(n.kcal)} kcal):</span>
      ${(it.subs || []).map((s, k) => { const sa = A.alimento(s.ref); const sn = A.nutri(s.ref, s.qtd * s.medida.g); return `<span class="flex" style="gap:6px">• <b>${esc(sa?.nome || '?')}</b>: ${esc(A.qtdTexto(s.qtd, s.medida))} <span class="q">(${f0(s.qtd * s.medida.g)} g · ${f0(sn.kcal)} kcal)</span><button class="btn x" data-a="tirarSub" data-r="${r.id}" data-i="${ix}" data-k="${k}" aria-label="Tirar troca">x</button></span>`; }).join('')}
      <span><button class="btn sm" data-a="novaSub" data-r="${r.id}" data-i="${ix}" style="margin-top:4px">+ Adicionar substituição</button></span></div>` : ''}
  </div>`;
}

function refeicao(r) {
  const op = opcao(r); const t = soma(op.itens);
  const favs = S.db.config.favoritos.map((ref) => A.alimento(ref)).filter(Boolean);
  return `<section class="win ref" id="ref-${r.id}">
    <div class="bar"><span><i class="hora">${esc(r.hora || '--:--')}</i>${esc(r.nome)}</span><small class="flex" style="gap:10px"><span>P ${f0(t.prot)} g</span><span>C ${f0(t.carb)} g</span><span>G ${f0(t.lip)} g</span><b>${f0(t.kcal)} kcal</b></small></div>
    <div class="flex" style="gap:3px;padding:6px 4px 0">
      ${r.opcoes.map((_, k) => `<button class="btn sm ${k === (r.opAtiva || 0) ? 'on' : ''}" data-a="op" data-r="${r.id}" data-k="${k}">Opção ${k + 1}</button>`).join('')}
      <button class="btn sm" data-a="novaOp" data-r="${r.id}">+ Opção</button>
      ${r.opcoes.length > 1 ? `<button class="btn sm" data-a="tirarOp" data-r="${r.id}" title="Apagar a opção aberta">Apagar opção ${(r.opAtiva || 0) + 1}</button>` : ''}
      <span class="sp"></span>
      <button class="btn sm ${r.vegAB ? 'on' : ''}" data-a="vegAB" data-r="${r.id}" title="Vegetais dos grupos A e B à vontade nesta refeição. O PDF mostra a lista.">${r.vegAB ? '✓ ' : ''}Vegetais A e B à vontade</button>
      <button class="btn sm" data-a="copiarRef" data-r="${r.id}" title="Copiar os alimentos de uma refeição deste ou de outro planejamento">Copiar de…</button>
      <button class="btn sm" data-a="editarRef" data-r="${r.id}">Editar</button>
      <button class="btn sm" data-a="recolher" data-r="${r.id}">${r.fechada ? 'Abrir' : 'Recolher'}</button>
    </div>
    ${r.fechada ? '' : `<div class="field" style="margin-top:4px;padding:4px 8px 8px;display:flex;flex-direction:column">
      ${op.itens.map((it, ix) => item(r, it, ix)).join('') || '<div class="q" style="padding:6px 0">Nenhum alimento nesta opção ainda.</div>'}
      <div class="flex" style="padding-top:8px;position:relative">
        <input class="field" data-in="busca" data-r="${r.id}" placeholder="+ Alimento: buscar na TACO ou em Meus alimentos" aria-label="Buscar alimento" style="flex:1 1 280px" autocomplete="off">
        <button class="btn sm" data-a="novoAlimento" data-r="${r.id}">+ Novo alimento</button>
        ${favs.length ? `<span class="q">Favoritos:</span>${favs.map((a) => `<button class="btn sm" data-a="addAlim" data-r="${r.id}" data-ref="${a.ref}" title="${esc(a.nome)}">${esc(curto(a.nome))}</button>`).join('')}` : ''}
      </div>
      <div class="list" id="res-${r.id}"></div>
      <textarea class="field" rows="1" data-in="obsRef" data-r="${r.id}" placeholder="Observação desta refeição" style="margin-top:6px;font-size:15px;padding:5px 8px" aria-label="Observação da refeição">${esc(r.obs || '')}</textarea>
    </div>`}
  </section>`;
}
const curto = (n) => n.split(',')[0].slice(0, 18);

function resultados(rid, q) {
  const l = A.buscar(q); const fav = new Set(S.db.config.favoritos);
  if (!q.trim()) return '';
  return l.map((a) => `<div class="flex" style="gap:6px"><button class="btn sm" data-a="addAlim" data-r="${rid}" data-ref="${a.ref}" style="flex:1;justify-content:flex-start;white-space:normal;text-align:left">${esc(a.nome)} <span class="q">${a.fonte} · ${f0(a.kcal)} kcal/100 g</span></button>
    ${a.ref.startsWith('meu:') ? `<button class="btn sm" data-a="editarAlim" data-ref="${a.ref}" title="Editar alimento">Editar</button>` : ''}<button class="btn sm ${fav.has(a.ref) ? 'warn' : ''}" data-a="fav" data-ref="${a.ref}" data-r="${rid}" title="Favorito" aria-label="Favorito">${fav.has(a.ref) ? '★' : '☆'}</button></div>`).join('') || '<div class="q">Nada encontrado. Use “+ Novo alimento”.</div>';
}

const totalDia = (pr) => pr.refeicoes.reduce((t, r) => { const s = soma(opcao(r).itens); for (const k in s) t[k] += s[k]; return t; }, { kcal: 0, prot: 0, carb: 0, lip: 0, fibra: 0 });

function energia(tot, meta) {
  const resto = meta - tot.kcal;
  if (!meta) return '<div class="q">Coloque a meta para ver quanto falta.</div>';
  return `<div class="meter"><i style="width:${Math.min(100, (tot.kcal / meta) * 100)}%"></i></div>
    <div style="font-size:13px;margin-top:4px" class="${Math.abs(resto) <= meta * 0.05 ? 'ok' : resto < 0 ? 'bad' : ''}">${resto >= 0 ? `faltam ${f0(resto)} kcal` : `passou ${f0(-resto)} kcal`}</div>`;
}

function blocoTmb(p) {
  const t = M.tmb(p); const [pri, ...outras] = t.formulas;
  if (!pri) return `<div class="q" style="border-top:1px dotted #808080;margin-top:6px;padding-top:5px;font-size:13px">TMB: falta ${t.falta.join(', ')} (cadastro ou pesagem).</div>`;
  return `<div style="border-top:1px dotted #808080;margin-top:6px;padding-top:5px;font-size:14px">
    <div class="flex" style="justify-content:space-between"><span><b>TMB ${f0(pri[1])} kcal</b></span><span class="q" style="font-size:12px">${esc(pri[0])}</span></div>
    ${outras.map(([n, v]) => `<div class="flex q" style="justify-content:space-between;font-size:12px"><span>${f0(v)} kcal</span><span>${esc(n)}</span></div>`).join('')}
    <div class="q" style="font-size:12px">Pela última pesagem${t.falta.length ? ` · falta ${t.falta.join(', ')}` : ''}.</div></div>`;
}
function painel(p, pr) {
  const tot = totalDia(pr);
  const peso = M.ultimaPesagem(p.id)?.peso;
  const meta = pr.metaKcal || 0;
  const kc = { prot: tot.prot * 4, carb: tot.carb * 4, lip: tot.lip * 9 }; const kt = kc.prot + kc.carb + kc.lip || 1;
  const mac = [['Proteína', 'prot', 'var(--navy)'], ['Carboidrato', 'carb', 'var(--blue)'], ['Gordura', 'lip', '#806000']];
  return janela(`Cálculo do dia · ${esc(pr.nome || '')}`, `<div class="pad" style="padding:10px 8px;gap:10px">
    <div class="field" style="padding:10px 12px">
      <div class="flex" style="justify-content:space-between"><span class="h">Energia</span><label class="q flex" style="gap:4px">meta <input class="field" data-in="meta" value="${meta || ''}" inputmode="numeric" style="width:80px;min-height:28px;font-size:14px;padding:2px 6px" aria-label="Meta de kcal"> kcal</label></div>
      <div class="grande" style="font-size:30px;font-weight:700;line-height:1.2">${f0(tot.kcal)} kcal</div>
      <div id="energia">${energia(tot, meta)}</div>
      ${blocoTmb(p)}
    </div>
    <div class="field" style="padding:10px 12px;display:flex;flex-direction:column;gap:8px">
      ${mac.map(([n, k, c]) => { const pct = (kc[k] / kt) * 100; return `<div><div class="flex" style="justify-content:space-between"><span class="h">${n}</span><span class="num"><b>${f0(tot[k])} g</b> · ${f0(pct)}%</span></div>
        <div class="meter m-${k}" style="height:10px"><i style="width:${pct}%;background:${c}"></i></div><div class="q">${peso ? `${fmt(tot[k] / peso, 2)} g/kg (peso ${fmt(peso)} kg)` : 'sem peso para g/kg'}</div></div>`; }).join('')}
      <div class="q">Fibras: ${f0(tot.fibra)} g</div>
    </div>
    <div class="field" style="padding:8px 12px"><div class="h" style="margin-bottom:4px">Por refeição</div>
      ${pr.refeicoes.map((r) => { const s = soma(opcao(r).itens); return `<div class="flex" style="justify-content:space-between;font-size:14px;border-top:1px dotted #808080;padding:3px 0"><span>${esc(r.nome)}</span><span class="num">${f0(s.kcal)} kcal · P ${f0(s.prot)} g</span></div>`; }).join('') || '<div class="q">Sem refeições.</div>'}
    </div>
    <span class="q">Conta a opção aberta de cada refeição. Valores da TACO e dos seus alimentos.</span>
  </div>`, { dir: 'opções abertas', cls: 'terminal' });
}

export function render(id) {
  const p = id && M.paciente(id);
  if (!p) return `<h1>Prescrição</h1>${janela('Escolha o paciente', `<div class="pad list">${M.ativos().map((x) => `<div><a href="#/prescricao/${x.id}" style="font-weight:700">${esc(x.nome)}</a></div>`).join('') || 'Nenhum paciente ativo.'}</div>`)}`;
  if (!A.pronto()) { A.carregar().then(() => atualizar(id)).catch((e) => toast('Não consegui carregar a tabela de alimentos: ' + e.message)); return '<p>Carregando a tabela de alimentos…</p>'; }
  const vers = prescricoesDe(id); const v = versao(id); const pr = atual(id);
  if (!pr) return `<div class="flex"><h1>Prescrição — ${esc(p.nome)}</h1></div>
    ${janela('Nenhuma prescrição ainda', `<div class="pad"><p style="margin:0">Monte o plano junto com ${esc(M.primeiroNome(p))} na consulta.</p><div class="flex">${temEsqueleto(p) ? `<button class="btn strong" data-a="comecarEsq">Começar a partir do esqueleto (${p.esqueleto.planos.length} planejamento${p.esqueleto.planos.length > 1 ? 's' : ''})</button><button class="btn" data-a="comecar">Começar em branco</button>` : '<button class="btn strong" data-a="comecar">Começar prescrição</button>'}</div></div>`)}
    ${temEsqueleto(p) ? painelEsqueleto(p, '').replace('data-a="esqCriar"', 'data-a="esqCriar" disabled') : ''}`;
  ordenar(pr);
  return `
  <div class="flex"><h1>Prescrição — ${esc(p.nome)}</h1><span class="sp"></span>
    ${vers.length > 1 ? `<label class="flex" style="gap:4px">Versão <select class="field" data-ch="versao" style="width:auto">${vers.map((x, k) => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${k + 1} · ${br(x.data, true)}</option>`).join('')}</select></label>` : `<span class="q">criada em ${br(v.data, true)}</span>`}
    <button class="btn" data-a="novaVersao" title="Copia esta prescrição (com todos os planejamentos) para uma nova, com a data de hoje. A anterior fica guardada.">Nova versão (copiar esta)</button></div>
  <div class="flex" style="gap:4px;align-items:center" role="tablist" aria-label="Planejamentos">
    <span class="q" style="margin-right:4px">Planejamentos:</span>
    ${M.planosDe(v).map((x) => `<button class="btn ${x.id === pr.id ? 'strong on' : ''}" role="tab" aria-selected="${x.id === pr.id}" data-a="plano" data-p="${x.id}">${esc(x.nome)}</button>`).join('')}
    <button class="btn" data-a="novoPlano" title="Ex.: dia sem treino, dia de musculação, dia de corrida">+ Novo planejamento</button>
    <span class="sp"></span><button class="btn sm" data-a="renomearPlano">Renomear</button>${M.planosDe(v).length > 1 ? '<button class="btn sm" data-a="apagarPlano">Apagar este</button>' : ''}
  </div>
  <div class="row">
    <div class="grow" style="gap:10px;flex-basis:600px">
      <div class="linha-tempo" style="display:flex;flex-direction:column;gap:12px">${pr.refeicoes.map(refeicao).join('')}</div>
      <button class="btn strong" data-a="novaRef" style="align-self:flex-start">+ Refeição</button>
      ${janela('Observações gerais', `<textarea class="field" data-in="obsGeral" rows="3" style="margin-top:3px" placeholder="Água, suplementos, orientações gerais…" aria-label="Observações gerais">${esc(pr.obsGeral || '')}</textarea>`)}
    </div>
    <aside class="side" style="display:flex;flex-direction:column;gap:10px">${painelEsqueleto(p, pr.nome)}<div style="position:sticky;top:12px">${painel(p, pr)}</div></aside>
  </div>`;
}

// ---------- janelas ----------
function dlgPlano(id, v, pl) {
  const pls = M.planosDe(v);
  const d = { nome: pl?.nome || '', copiar: pl ? '' : (planoSel[id] && pls.some((x) => x.id === planoSel[id]) ? planoSel[id] : pls[0]?.id || '') };
  modal.abrir(pl ? 'Renomear planejamento' : 'Novo planejamento', () => `
    ${campo('Nome', `<input class="field" data-in="v" data-k="nome" value="${esc(d.nome)}" placeholder="ex.: Dia de musculação" autofocus>`)}
    ${pl ? '' : `<div><span class="lbl">Sugestões</span><div class="flex" style="gap:3px">${['Dia sem treino', 'Dia de musculação', 'Dia de corrida', 'Dia de treino', 'Fim de semana'].map((n) => `<button class="btn sm" data-a="sug" data-n="${n}">${n}</button>`).join('')}</div></div>
    <label><span class="lbl">Começar</span><select class="field" data-ch="v" data-k="copiar">${pls.map((x) => `<option value="${x.id}" ${d.copiar === x.id ? 'selected' : ''}>copiando ${esc(x.nome)}</option>`).join('')}<option value="" ${d.copiar === '' ? 'selected' : ''}>em branco</option></select></label>`}
    <div class="flex" style="justify-content:flex-end"><button class="btn" data-a="fechar">Cancelar</button><button class="btn strong" data-a="ok">${pl ? 'Salvar' : 'Criar planejamento'}</button></div>`,
  {
    v: (el) => { d[el.dataset.k] = el.value; },
    sug: (el) => { d.nome = el.dataset.n; modal.render(); },
    ok: () => {
      const nome = d.nome.trim(); if (!nome) return toast('Falta o nome do planejamento.');
      if (pl) pl.nome = nome;
      else {
        const base = pls.find((x) => x.id === d.copiar);
        const novo = base ? novosIds(JSON.parse(JSON.stringify(base))) : { metaKcal: 0, obsGeral: '', refeicoes: [] };
        Object.assign(novo, { id: uid(), nome });
        pls.push(novo); planoSel[id] = novo.id;
      }
      salvar(); modal.fechar(); atualizar();
    }
  });
}

// Refeições que dá para copiar: as deste planejamento e as dos outros planejamentos da mesma versão.
function copiaveis(id, pr, sem) {
  const pls = M.planosDe(versao(id)); const outros = pls.filter((x) => x !== pr);
  const op = (pl, x) => `<option value="${x.id}">${pls.length > 1 ? `${esc(pl.nome)} › ` : ''}${esc(x.hora ? x.hora + ' ' : '')}${esc(x.nome)}</option>`;
  const grupo = (pl) => pl.refeicoes.filter((x) => x !== sem).map((x) => op(pl, x)).join('');
  return [pr, ...outros].map((pl) => { const g = grupo(pl); return g ? `<optgroup label="${esc(pl.nome)}${pl === pr ? ' (este)' : ''}">${g}</optgroup>` : ''; }).join('');
}
const acharRef = (id, rid) => { for (const pl of M.planosDe(versao(id))) { const x = pl.refeicoes.find((y) => y.id === rid); if (x) return x; } return null; };
const clonar = (base) => { const c = JSON.parse(JSON.stringify(base)); c.opcoes.forEach((o) => o.itens.forEach((it) => (it.id = uid()))); return c; };
function dlgRefeicao(id, pr, r, focoCopia) {
  const d = { hora: r?.hora || '', nome: r?.nome || '', copiar: '' };
  const lista = copiaveis(id, pr, r);
  modal.abrir(r ? 'Editar refeição' : 'Nova refeição', () => `
    <div class="grid">${campo('Horário', `<input type="time" class="field" data-in="v" data-k="hora" value="${esc(d.hora)}" autofocus>`)}${campo('Nome', `<input class="field" data-in="v" data-k="nome" value="${esc(d.nome)}" placeholder="ex.: Lanche da tarde">`)}</div>
    ${r ? '' : `<div><span class="lbl">Sugestões</span><div class="flex" style="gap:3px">${SUGESTOES.filter(([, n]) => !pr.refeicoes.some((x) => x.nome === n)).map(([h, n]) => `<button class="btn sm" data-a="sug" data-h="${h}" data-n="${esc(n)}">${n}</button>`).join('')}</div></div>
    <label><span class="lbl">Começar</span><select class="field" data-ch="v" data-k="copiar"><option value="">em branco</option>${lista.replace(`value="${d.copiar}"`, `value="${d.copiar}" selected`)}</select><span class="q" style="font-size:13px">Dá para copiar de qualquer planejamento: alimentos, quantidades, trocas e observação.</span></label>`}
    ${r && lista ? `<label><span class="lbl">Copiar o conteúdo de outra refeição</span><select class="field" data-ch="v" data-k="copiar" ${focoCopia ? 'autofocus' : ''}><option value="">não copiar (manter como está)</option>${lista.replace(`value="${d.copiar}"`, `value="${d.copiar}" selected`)}</select><span class="q" style="font-size:13px">Troca as opções, alimentos, quantidades e observação desta refeição por uma cópia da escolhida. O horário e o nome continuam os daqui.</span></label>` : ''}
    <div class="flex" style="justify-content:space-between">${r ? '<button class="btn" data-a="apagar">Apagar refeição</button>' : '<span></span>'}<span class="flex"><button class="btn" data-a="fechar">Cancelar</button><button class="btn strong" data-a="ok">${r ? 'Salvar' : 'Criar refeição'}</button></span></div>`,
  {
    v: (el) => { d[el.dataset.k] = el.value; },
    sug: (el) => { d.hora = el.dataset.h; d.nome = el.dataset.n; modal.render(); },
    apagar: () => { if (!confirm(`Apagar a refeição ${r.nome}?`)) return; pr.refeicoes = pr.refeicoes.filter((x) => x !== r); salvar(); modal.fechar(); atualizar(); },
    ok: () => {
      if (!d.nome.trim()) return toast('Falta o nome da refeição.');
      const base = d.copiar ? acharRef(id, d.copiar) : null;
      if (r) {
        if (base && r.opcoes.some((o) => o.itens.length) && !confirm(`Trocar o conteúdo de ${r.nome} pela cópia de ${base.nome}?`)) return;
        Object.assign(r, { hora: d.hora, nome: d.nome.trim() });
        if (base) { const c = clonar(base); Object.assign(r, { opcoes: c.opcoes, opAtiva: 0, obs: c.obs || '', vegAB: !!c.vegAB }); }
      } else {
        const nova = base ? clonar(base) : { obs: '', opcoes: [{ itens: [] }], opAtiva: 0 };
        pr.refeicoes.push(Object.assign(nova, { id: uid(), hora: d.hora, nome: d.nome.trim(), fechada: false }));
      }
      salvar(); modal.fechar(); atualizar();
    }
  });
}

function dlgSubstituicao(it) {
  const a = A.alimento(it.ref); const kcal = A.nutri(it.ref, gramas(it)).kcal;
  let q = '', sel = null;
  modal.abrir(`Substituição para ${esc(a?.nome || '')}`, () => {
    const cands = A.buscar(q, 8);
    const sn = sel && A.nutri(sel.ref, sel.qtd * sel.medida.g);
    return `<label for="sq"><b>Buscar alimento</b></label>
      <input id="sq" class="field" data-in="q" value="${esc(q)}" placeholder="ex.: tapioca, aveia, torrada" autofocus autocomplete="off">
      <div class="field list" style="padding:4px">${cands.map((c) => `<button class="btn sm" data-a="pick" data-ref="${c.ref}" style="justify-content:flex-start;white-space:normal;text-align:left;width:100%;${sel?.ref === c.ref ? 'background:var(--sel);font-weight:700' : ''}">${esc(c.nome)} <span class="q">${c.fonte}</span></button>`).join('') || '<span class="q">Digite para buscar.</span>'}</div>
      ${sel ? `<div class="note flex" style="padding:8px 10px"><span style="flex:1 1 200px">Equivalente: <b>${esc(A.qtdTexto(sel.qtd, sel.medida))}</b> <span class="q">(${f0(sel.qtd * sel.medida.g)} g · ${f0(sn.kcal)} kcal, a original tem ${f0(kcal)})</span></span>
        <button class="btn sm" data-a="mm" data-d="-1" aria-label="Diminuir">−</button><button class="btn sm" data-a="mm" data-d="1" aria-label="Aumentar">+</button></div>` : ''}
      <div class="flex" style="justify-content:flex-end"><button class="btn" data-a="fechar">Cancelar</button><button class="btn strong" data-a="ok" ${sel ? '' : 'disabled'}>Adicionar substituição</button></div>`;
  }, {
    q: (el) => { q = el.value; const pos = el.selectionStart; modal.render(); const n = document.getElementById('sq'); n.focus(); n.setSelectionRange(pos, pos); },
    pick: (el) => { sel = { ref: el.dataset.ref, ...A.equivalente(kcal, el.dataset.ref) }; modal.render(); },
    mm: (el) => { sel.qtd = Math.max(A.passo(sel.medida), sel.qtd + +el.dataset.d * A.passo(sel.medida)); modal.render(); },
    ok: () => { (it.subs ||= []).push({ ref: sel.ref, medida: sel.medida, qtd: sel.qtd }); abertasSubs.add(it.id); salvar(); modal.fechar(); atualizar(); }
  });
}

// Onde um alimento próprio é usado: prescrições (itens e trocas). Devolve os nomes dos pacientes.
function usosDe(ref) {
  const nomes = new Set();
  for (const v of S.db.prescricoes) for (const pl of M.planosDe(v)) for (const r of pl.refeicoes) for (const o of r.opcoes) for (const it of o.itens)
    if (it.ref === ref || (it.subs || []).some((x) => x.ref === ref)) nomes.add(M.paciente(v.pacienteId)?.nome || '?');
  return [...nomes];
}
const r1 = (v) => (v ? String(Math.round(v * 10) / 10).replace('.', ',') : '');
// Cadastrar (sem "atual") ou editar (com "atual") um alimento de Meus alimentos.
export function dlgAlimento(aoCriar, atual) {
  const rot = atual?.rotulo;
  const d = atual
    ? { nome: atual.nome, porcao: rot ? r1(rot.porcao) : '100', liquido: !!atual.liquido, mNome: atual.medidas?.[0]?.[0] || '', mG: r1(atual.medidas?.[0]?.[1]),
      ...Object.fromEntries(['kcal', 'carb', 'prot', 'lip', 'fibra'].map((k) => [k, rot ? r1(rot[k]) : r1(atual[k])])) }
    : { nome: '', porcao: '100', kcal: '', carb: '', prot: '', lip: '', fibra: '', mNome: '', mG: '', liquido: false };
  const prev = () => { const p = num(d.porcao), k = num(d.kcal); return p > 0 && k >= 0 ? `${fmt((k / p) * 100, 0)} kcal em 100 ${d.liquido ? 'ml' : 'g'}` : '—'; };
  const c = (k, r, ex = '') => campo(r, `<input class="field" data-in="v" data-k="${k}" value="${esc(d[k])}" ${ex}>`);
  modal.abrir(atual ? 'Editar alimento · Meus alimentos' : 'Novo alimento · Meus alimentos', () => `<div class="row">
    <div class="grid" style="flex:999 1 340px;grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">
      ${c('nome', 'Nome *', 'autofocus placeholder="ex.: Whey Growth baunilha"')}
      <div><span class="lbl">Tipo</span><div class="flex" style="gap:3px"><button class="btn sm ${d.liquido ? '' : 'on'}" data-a="tipo" data-v="0">Sólido (g)</button><button class="btn sm ${d.liquido ? 'on' : ''}" data-a="tipo" data-v="1">Líquido (ml)</button></div></div>
      ${c('porcao', `Porção do rótulo (${d.liquido ? 'ml' : 'g'}) *`, 'inputmode="decimal"')}${c('kcal', 'Calorias (kcal) *', 'inputmode="decimal"')}
      ${c('carb', 'Carboidratos (g)', 'inputmode="decimal"')}${c('prot', 'Proteínas (g)', 'inputmode="decimal"')}${c('lip', 'Gorduras totais (g)', 'inputmode="decimal"')}${c('fibra', 'Fibras (g)', 'inputmode="decimal"')}
      ${c('mNome', 'Medida caseira', 'placeholder="ex.: scoop"')}${c('mG', `A medida tem quantos ${d.liquido ? 'ml' : 'g'}?`, 'inputmode="decimal" placeholder="ex.: 30"')}
    </div>
    <div class="note pad" style="flex:1 1 200px;font-size:14px"><b class="h">Do rótulo para cá</b>
      <span>Copie os valores da tabela nutricional da embalagem, para a porção indicada nela.</span>
      <span>Medida caseira: por exemplo 1 scoop = 30 g.</span>
      <span>Se preferir, mande a foto do rótulo para o Claude cadastrar.</span>
      <span style="border-top:1px dotted #808080;padding-top:6px">Prévia: <b id="prev">${prev()}</b></span></div></div>
    <div class="flex" style="justify-content:space-between">${atual ? '<button class="btn" data-a="apagar">Apagar alimento</button>' : '<span></span>'}<span class="flex"><button class="btn" data-a="fechar">Cancelar</button><button class="btn strong" data-a="ok">${atual ? 'Salvar alterações' : 'Cadastrar alimento'}</button></span></div>`,
  {
    v: (el) => { d[el.dataset.k] = el.value; document.getElementById('prev').textContent = prev(); },
    tipo: (el) => { d.liquido = el.dataset.v === '1'; modal.render(); },
    ok: () => {
      const p = num(d.porcao), k = num(d.kcal);
      if (!d.nome.trim() || !(p > 0) || !(k >= 0)) return toast('Preencha nome, porção e calorias.');
      const por100 = (v) => (Number.isFinite(num(v)) ? Math.round((num(v) / p) * 1000) / 10 : 0);
      const rotulo = { porcao: p, ...Object.fromEntries(['kcal', 'carb', 'prot', 'lip', 'fibra'].map((k) => [k, Number.isFinite(num(d[k])) ? num(d[k]) : 0])) };
      const med = num(d.mG) > 0 && d.mNome.trim() ? [d.mNome.trim(), num(d.mG)] : null;
      const dados = { nome: d.nome.trim(), liquido: d.liquido, kcal: por100(d.kcal), carb: por100(d.carb), prot: por100(d.prot), lip: por100(d.lip), fibra: por100(d.fibra), rotulo };
      if (atual) {
        const antiga = atual.medidas?.[0];
        Object.assign(atual, dados);
        atual.medidas = med ? [med, ...(atual.medidas || []).slice(1).filter(([n]) => n !== med[0])] : (atual.medidas || []).slice(1);
        // Itens já prescritos com a medida antiga passam a usar a nova.
        if (antiga) for (const v of S.db.prescricoes) for (const pl of M.planosDe(v)) for (const r of pl.refeicoes) for (const o of r.opcoes) for (const it of o.itens)
          for (const x of [it, ...(it.subs || [])]) if (x.ref === atual.ref && x.medida?.nome === antiga[0]) x.medida = med ? { nome: med[0], g: med[1] } : { nome: d.liquido ? 'ml' : 'g', g: 1 };
        salvar(); modal.fechar(); toast(`${atual.nome} atualizado.`); atualizar(); return;
      }
      const a = { ref: 'meu:' + uid(), grupo: 'Meus alimentos', ...dados, medidas: med ? [med] : [] };
      S.db.meusAlimentos.push(a); salvar(); modal.fechar(); toast(`${a.nome} entrou em Meus alimentos.`); aoCriar?.(a);
    },
    apagar: () => {
      const u = usosDe(atual.ref);
      if (u.length) return toast(`Não dá para apagar: está na prescrição de ${u.join(', ')}. Tire de lá primeiro.`);
      if (!confirm(`Apagar ${atual.nome} de Meus alimentos?`)) return;
      S.db.meusAlimentos = S.db.meusAlimentos.filter((x) => x !== atual); S.db.config.favoritos = S.db.config.favoritos.filter((x) => x !== atual.ref);
      salvar(); modal.fechar(); toast('Alimento apagado.'); atualizar();
    }
  });
}

function dlgMedida(ref, aoCriar) {
  const a = A.alimento(ref); const d = { nome: '', g: '' };
  modal.abrir(`Nova medida para ${esc(a.nome)}`, () => `<div class="grid">${campo('Nome da medida', `<input class="field" data-in="v" data-k="nome" placeholder="ex.: colher de servir" autofocus>`)}${campo(`Quantos ${a.liquido ? 'ml' : 'g'}?`, `<input class="field" data-in="v" data-k="g" inputmode="decimal">`)}</div>
    <div class="q">Fica guardada para esse alimento em todas as prescrições.</div>
    <div class="flex" style="justify-content:flex-end"><button class="btn" data-a="fechar">Cancelar</button><button class="btn strong" data-a="ok">Salvar medida</button></div>`, {
    v: (el) => { d[el.dataset.k] = el.value; },
    ok: () => { if (!d.nome.trim() || !(num(d.g) > 0)) return toast('Preencha nome e gramas.'); (S.db.minhasMedidas[ref] ||= []).unshift([d.nome.trim(), num(d.g)]); salvar(); modal.fechar(); aoCriar({ nome: d.nome.trim(), g: num(d.g) }); }
  });
}

export function acoes(id) {
  const re = () => atualizar(id);
  const pr = () => atual(id);
  const ref = (el) => pr().refeicoes.find((r) => r.id === el.dataset.r);
  const it = (el) => opcao(ref(el)).itens[+el.dataset.i];
  const addItem = (r, aref) => {
    const m = A.medidasDe(aref)[0];
    opcao(r).itens.push({ id: uid(), ref: aref, medida: m, qtd: m.g === 1 ? 100 : 1, subs: [] });
    salvar(); re();
    setTimeout(() => document.querySelector(`[data-in="busca"][data-r="${r.id}"]`)?.focus(), 0);
  };
  return {
    comecarEsq: () => {
      const p = M.paciente(id); const v = criar(id);
      v.planos = p.esqueleto.planos.map((e) => { const pl = { id: uid(), nome: e.nome.trim() || 'Plano', metaKcal: 0, obsGeral: '', refeicoes: [] }; criarRefeicoes(p, e.id, pl); return pl; });
      planoSel[id] = v.planos[0].id; salvar(); re(); toast('Prescrição criada com os planejamentos e refeições do esqueleto.');
    },
    comecar: () => { const p = criar(id).planos[0]; p.refeicoes = SUGESTOES.filter(([, n]) => ['Café da manhã', 'Almoço', 'Lanche da tarde', 'Jantar'].includes(n)).map(([h, n]) => ({ id: uid(), hora: h, nome: n, obs: '', opcoes: [{ itens: [] }], opAtiva: 0 })); salvar(); re(); },
    novaVersao: () => { criar(id, versao(id)); re(); toast('Nova versão criada. A anterior ficou guardada.'); },
    versao: (el) => { versaoSel[id] = el.value; re(); },
    esqVer: (el) => { verAba(id, pr()?.nome, el.dataset.p); re(); },
    esqCriar: (el) => { const n = criarRefeicoes(M.paciente(id), el.dataset.p, pr()); salvar(); re(); toast(n ? `${n} refeição(ões) criada(s) no planejamento "${pr().nome}". Agora é só pôr os alimentos e as quantidades.` : 'Essas refeições já existem neste planejamento.'); },
    plano: (el) => { planoSel[id] = el.dataset.p; re(); },
    novoPlano: () => dlgPlano(id, versao(id)),
    renomearPlano: () => dlgPlano(id, versao(id), pr()),
    apagarPlano: () => { const v = versao(id), x = pr(); if (M.planosDe(v).length < 2 || !confirm(`Apagar o planejamento "${x.nome}"? As refeições dele somem desta versão.`)) return; v.planos = v.planos.filter((y) => y !== x); planoSel[id] = v.planos[0].id; salvar(); re(); },
    meta: (el) => { pr().metaKcal = num(el.value) || 0; salvar(); document.getElementById('energia').innerHTML = energia(totalDia(pr()), pr().metaKcal); },
    obsGeral: (el) => { pr().obsGeral = el.value; salvar(); },
    obsRef: (el) => { ref(el).obs = el.value; salvar(); },
    novaRef: () => dlgRefeicao(id, pr()),
    editarRef: (el) => dlgRefeicao(id, pr(), ref(el)),
    copiarRef: (el) => dlgRefeicao(id, pr(), ref(el), true),
    recolher: (el) => { const r = ref(el); r.fechada = !r.fechada; salvar(); re(); },
    op: (el) => { ref(el).opAtiva = +el.dataset.k; salvar(); re(); },
    novaOp: (el) => { const r = ref(el); r.opcoes.push({ itens: [] }); r.opAtiva = r.opcoes.length - 1; salvar(); re(); },
    tirarOp: (el) => { const r = ref(el); const k = r.opAtiva || 0; if (!confirm(`Apagar a opção ${k + 1} de ${r.nome}?`)) return; r.opcoes.splice(k, 1); r.opAtiva = 0; salvar(); re(); },
    busca: (el) => { document.getElementById('res-' + el.dataset.r).innerHTML = resultados(el.dataset.r, el.value); },
    addAlim: (el) => addItem(ref(el), el.dataset.ref),
    fav: (el) => { const f = S.db.config.favoritos; const i = f.indexOf(el.dataset.ref); i < 0 ? f.push(el.dataset.ref) : f.splice(i, 1); salvar(); const q = document.querySelector(`[data-in="busca"][data-r="${el.dataset.r}"]`)?.value || ''; re(); const n = document.querySelector(`[data-in="busca"][data-r="${el.dataset.r}"]`); if (n) { n.value = q; n.focus(); document.getElementById('res-' + el.dataset.r).innerHTML = resultados(el.dataset.r, q); } },
    editarAlim: (el) => { const a = S.db.meusAlimentos.find((x) => x.ref === el.dataset.ref); if (a) dlgAlimento(null, a); },
    novoAlimento: (el) => { const r = ref(el); dlgAlimento((a) => addItem(r, a.ref)); },
    qtd: (el) => { const x = it(el); x.qtd = Math.max(A.passo(x.medida), Math.round((x.qtd + +el.dataset.d * A.passo(x.medida)) * 100) / 100); salvar(); re(); },
    medida: (el) => {
      const x = it(el);
      const trocar = (m) => {
        const g = gramas(x); x.medida = m;
        x.qtd = m.g === 0 ? 1 : !(g > 0) ? (m.g === 1 ? 100 : 1) : m.g === 1 ? Math.round(g) : Math.max(0.5, Math.round((g / m.g) * 2) / 2);
        salvar(); re();
      };
      if (el.value === '__nova') { el.value = x.medida.nome; return dlgMedida(x.ref, trocar); }
      trocar(A.medidasDe(x.ref).find((m) => m.nome === el.value));
    },
    qtdDig: (el) => { const x = it(el); const v = num(el.value); if (v > 0) { x.qtd = x.medida.g === 1 ? Math.round(v) : Math.round(v * 100) / 100; salvar(); } re(); },
    vegAB: (el) => { const r = ref(el); r.vegAB = !r.vegAB; salvar(); re(); },
    tirar: (el) => { opcao(ref(el)).itens.splice(+el.dataset.i, 1); salvar(); re(); },
    verSubs: (el) => { abertasSubs.has(el.dataset.id) ? abertasSubs.delete(el.dataset.id) : abertasSubs.add(el.dataset.id); re(); },
    novaSub: (el) => dlgSubstituicao(it(el)),
    tirarSub: (el) => { it(el).subs.splice(+el.dataset.k, 1); salvar(); re(); }
  };
}
