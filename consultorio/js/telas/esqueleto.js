// Esqueleto do planejamento: refeições, opções e alimentos escritos soltos (sem quantidade), feito na anamnese.
// Fica no paciente. Na Prescrição aparece ao lado, para consulta, e pode virar as refeições.
import { salvar } from '../store.js';
import { esc, uid } from '../util.js';
import { janela, toast } from '../ui.js';
import * as M from '../modelo.js';

let aba = {}; // paciente -> id do planejamento aberto no esqueleto

const novoPlano = (nome) => ({ id: uid(), nome, refs: [] });
const novaRef = (hora = '', nome = '') => ({ id: uid(), hora, nome, ops: [''] });
export const temEsqueleto = (p) => !!p.esqueleto?.planos?.length;
const planoAberto = (p, pref) => { const l = p.esqueleto?.planos || []; return l.find((x) => x.id === (pref ?? aba[p.id])) || l[0]; };

export function esqueleto(p) {
  if (!p.esqueleto) p.esqueleto = { planos: [novoPlano('Plano 1')] };
  const pl = planoAberto(p);
  const inp = (a, v, ph, st, extra = '') => `<input class="field" data-in="${a}" ${extra} value="${esc(v)}" placeholder="${ph}" style="${st};min-height:30px;font-size:15px;padding:3px 6px">`;
  return janela('Esqueleto do planejamento', `<div class="pad" style="padding:6px 4px;gap:6px">
    <div class="flex" style="gap:3px">${p.esqueleto.planos.map((x) => `<button class="btn sm ${x === pl ? 'strong on' : ''}" data-a="esqAba" data-p="${x.id}">${esc(x.nome)}</button>`).join('')}<button class="btn sm" data-a="esqNovoPlano">+ Planejamento</button></div>
    <div class="flex" style="flex-wrap:nowrap"><span class="q" style="font-size:13px">Nome:</span>${inp('esqNome', pl.nome, 'ex.: Dia de treino', 'flex:1', `data-p="${pl.id}"`)}${p.esqueleto.planos.length > 1 ? `<button class="btn sm" data-a="esqApagarPlano" data-p="${pl.id}">Apagar este</button>` : ''}</div>
    ${pl.refs.map((r) => `<div class="field" style="padding:6px 8px;display:flex;flex-direction:column;gap:4px">
      <div class="flex" style="flex-wrap:nowrap;gap:4px">${inp('esqHora', r.hora, 'hora', 'width:70px', `data-p="${pl.id}" data-r="${r.id}"`)}${inp('esqRef', r.nome, 'refeição', 'flex:1;font-weight:700', `data-p="${pl.id}" data-r="${r.id}"`)}<button class="btn x" data-a="esqTirarRef" data-p="${pl.id}" data-r="${r.id}" aria-label="Apagar refeição">x</button></div>
      ${r.ops.map((o, k) => `<div class="flex" style="flex-wrap:nowrap;gap:4px"><span class="q" style="font-size:12px;width:52px">Opção ${k + 1}</span>${inp('esqOp', o, 'ex.: pão francês, ovo, café com leite', 'flex:1', `data-p="${pl.id}" data-r="${r.id}" data-k="${k}"`)}${r.ops.length > 1 ? `<button class="btn x" data-a="esqTirarOp" data-p="${pl.id}" data-r="${r.id}" data-k="${k}" aria-label="Apagar opção">x</button>` : ''}</div>`).join('')}
      <span><button class="btn sm" data-a="esqNovaOp" data-p="${pl.id}" data-r="${r.id}">+ Opção</button></span></div>`).join('')}
    <div class="flex" style="gap:3px"><button class="btn sm strong" data-a="esqNovaRef" data-p="${pl.id}">+ Refeição</button>${pl.refs.length ? '' : ['Café da manhã', 'Lanche da manhã', 'Almoço', 'Lanche da tarde', 'Jantar', 'Ceia'].map((n) => `<button class="btn sm" data-a="esqSug" data-p="${pl.id}" data-n="${n}">${n}</button>`).join('')}</div>
    <div class="flex" style="justify-content:space-between;border-top:1px dotted #808080;padding-top:6px"><span class="q" style="font-size:12px">Salvo sozinho. Aparece ao lado na Prescrição.</span><button class="btn sm" data-a="esqApagar">Apagar esqueleto</button></div>
  </div>`, { dir: 'sem quantidades', cls: 'side' }).replace('class="win side"', 'class="win side" style="flex:1 1 440px"');
}

export function acoesEsqueleto(id, re) {
  const p = () => M.paciente(id);
  const pl = (el) => p().esqueleto.planos.find((x) => x.id === el.dataset.p);
  const rf = (el) => pl(el).refs.find((x) => x.id === el.dataset.r);
  const foco = (sel) => setTimeout(() => document.querySelector(sel)?.focus(), 0);
  return {
    esqAba: (el) => { aba[id] = el.dataset.p; re(); },
    esqNovoPlano: () => { const e = p().esqueleto; const n = novoPlano(`Plano ${e.planos.length + 1}`); e.planos.push(n); aba[id] = n.id; salvar(); re(); foco(`[data-in="esqNome"][data-p="${n.id}"]`); },
    esqApagarPlano: (el) => { const e = p().esqueleto; if (!confirm(`Apagar o esqueleto "${pl(el).nome}"?`)) return; e.planos = e.planos.filter((x) => x.id !== el.dataset.p); salvar(); re(); },
    esqNome: (el) => { pl(el).nome = el.value; salvar(); },
    esqHora: (el) => { rf(el).hora = el.value; salvar(); },
    esqRef: (el) => { rf(el).nome = el.value; salvar(); },
    esqOp: (el) => { rf(el).ops[+el.dataset.k] = el.value; salvar(); },
    esqNovaRef: (el) => { const r = novaRef(); pl(el).refs.push(r); salvar(); re(); foco(`[data-in="esqHora"][data-r="${r.id}"]`); },
    esqSug: (el) => { const r = novaRef('', el.dataset.n); pl(el).refs.push(r); salvar(); re(); },
    esqTirarRef: (el) => { const x = pl(el); x.refs = x.refs.filter((r) => r.id !== el.dataset.r); salvar(); re(); },
    esqNovaOp: (el) => { const r = rf(el); r.ops.push(''); salvar(); re(); foco(`[data-in="esqOp"][data-r="${r.id}"][data-k="${r.ops.length - 1}"]`); },
    esqTirarOp: (el) => { rf(el).ops.splice(+el.dataset.k, 1); salvar(); re(); },
    esqApagar: () => { if (!confirm('Apagar o esqueleto inteiro deste paciente? Não dá para desfazer.')) return; delete p().esqueleto; salvar(); re(); toast('Esqueleto apagado.'); }
  };
}

// Na Prescrição: só leitura, ao lado. Abre no planejamento de mesmo nome, se houver.
export function painelEsqueleto(p, nomePlano) {
  if (!temEsqueleto(p)) return '';
  const l = p.esqueleto.planos;
  const k = `${p.id}|${nomePlano || ''}`; // na Prescrição, a escolha vale para cada planejamento
  const pref = verPresc[k] && l.some((x) => x.id === verPresc[k]) ? verPresc[k] : (l.find((x) => x.nome.trim().toLowerCase() === (nomePlano || '').trim().toLowerCase()) || l[0]).id;
  const pl = planoAberto(p, pref);
  const ord = [...pl.refs].sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'));
  return janela('Esqueleto', `<div class="pad" style="padding:6px 6px;gap:6px">
    ${l.length > 1 ? `<div class="flex" style="gap:3px">${l.map((x) => `<button class="btn sm ${x === pl ? 'strong on' : ''}" data-a="esqVer" data-p="${x.id}">${esc(x.nome)}</button>`).join('')}</div>` : `<b>${esc(pl.nome)}</b>`}
    <div class="field" style="padding:6px 10px;max-height:46vh;overflow:auto;font-size:14px">
      ${ord.map((r) => `<div style="padding:4px 0;border-bottom:1px dotted #808080"><b>${esc(r.hora || '')} ${esc(r.nome || 'Refeição')}</b>
        ${r.ops.filter((o) => o.trim()).map((o, k, a) => `<div>${a.length > 1 ? `<span class="q">Opção ${k + 1}:</span> ` : ''}${esc(o)}</div>`).join('') || '<div class="q">sem alimentos</div>'}</div>`).join('') || '<span class="q">Sem refeições.</span>'}
    </div>
    <div class="flex" style="gap:4px"><button class="btn sm" data-a="esqCriar" data-p="${pl.id}" title="Cria no planejamento aberto as refeições que ainda não existem, com horário e o número de opções">Criar refeições daqui</button><a class="btn sm" href="#/consulta/${p.id}">Editar na Consulta</a></div>
  </div>`, { dir: 'da anamnese' });
}

// Cria, no planejamento da prescrição, as refeições do esqueleto que ainda não existem (por nome).
export function criarRefeicoes(p, idPlano, plano) {
  const e = p.esqueleto.planos.find((x) => x.id === idPlano); if (!e) return 0;
  let n = 0;
  for (const r of e.refs) {
    const nome = (r.nome || '').trim() || 'Refeição';
    if (plano.refeicoes.some((x) => x.nome.trim().toLowerCase() === nome.toLowerCase())) continue;
    const ops = Math.max(1, r.ops.filter((o) => o.trim()).length);
    plano.refeicoes.push({ id: uid(), hora: r.hora || '', nome, obs: '', opcoes: Array.from({ length: ops }, () => ({ itens: [] })), opAtiva: 0 });
    n++;
  }
  return n;
}
const verPresc = {};
export const verAba = (pid, nomePlano, idPlano) => { verPresc[`${pid}|${nomePlano || ''}`] = idPlano; };
