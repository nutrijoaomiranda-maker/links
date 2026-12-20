// Aba Financeiro do paciente: pacote, parcelas pagas e pendentes, cobrança e renovação.
import { S, salvar } from '../store.js';
import { esc, br, brl, hoje, telLink } from '../util.js';
import { janela, toast } from '../ui.js';
import { render as atualizar } from '../app.js';
import * as M from '../modelo.js';

const formaTxt = (f) => (f === 'cartao' ? 'Cartão' : f === 'pix' ? 'Pix' : f || '—');

export function render(id) {
  const p = M.paciente(id);
  if (!p) return '<p>Paciente não encontrado.</p>';
  const h = hoje();
  const pgs = M.pagamentosDe(id).sort((a, b) => (b.vencimento || '').localeCompare(a.vencimento || ''));
  const sit = (x) => x.pagoEm ? ['ok', `pago ${br(x.pagoEm)}`] : x.vencimento < h ? ['bad', `atrasado desde ${br(x.vencimento)}`] : ['warn', `vence ${br(x.vencimento)}`];
  const total = (l) => l.reduce((t, x) => t + x.valor, 0);
  const pago = total(pgs.filter((x) => x.pagoEm)), falta = total(pgs.filter((x) => !x.pagoEm));
  const pk = p.pacote;
  const pacote = pk ? `<div class="pad list">
      <div class="flex" style="justify-content:space-between"><span class="q">Plano</span><b>${esc(pk.nome)} · ${brl(pk.valor)}</b></div>
      <div class="flex" style="justify-content:space-between"><span class="q">Período</span><span>${br(pk.inicio, true)} a ${br(pk.fim, true)}</span></div>
      <div class="flex" style="justify-content:space-between"><span class="q">Pagamento</span><span>${formaTxt(pk.forma)}${pk.parcelas > 1 ? ` em ${pk.parcelas}x` : ''}</span></div>
      <div class="flex" style="justify-content:space-between"><span class="q">Consultas</span><span>${M.consultaXdeN(p)}</span></div>
      <div><a class="btn" href="#/cadastro/${id}">Renovar ou fechar novo pacote</a></div></div>`
    : `<div class="pad"><span class="q">Sem pacote.</span><div><a class="btn strong" href="#/cadastro/${id}">Fechar um pacote</a></div></div>`;
  const lista = pgs.length ? `<div class="pad list">${pgs.map((x) => { const [c, t] = sit(x); return `<div class="flex">
      <span style="flex:1 1 220px"><b>${esc(x.descricao)}</b> · ${formaTxt(x.forma)}<br><span class="${c}" style="font-size:13px">${t}</span></span>
      <b class="num">${brl(x.valor)}</b>
      ${x.pagoEm ? `<button class="btn sm" data-a="desfazer" data-id="${x.id}">Desfazer</button>` : `${p.tel ? `<button class="btn sm" data-a="cobrar" data-id="${x.id}">Cobrar no WhatsApp ↗</button>` : ''}<button class="btn sm strong" data-a="pago" data-id="${x.id}">Marcar como pago</button>`}</div>`; }).join('')}</div>`
    : '<div class="pad q">Nenhum pagamento registrado.</div>';
  return `
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr))">
    <div class="field kpi"><span class="h">Já pago</span><b class="num">${brl(pago)}</b></div>
    <div class="field kpi"><span class="h">Falta receber</span><b class="num ${falta && pgs.some((x) => !x.pagoEm && x.vencimento < h) ? 'bad' : ''}">${brl(falta)}</b></div>
  </div>
  <div class="res"><div>${janela('Pagamentos', lista, { dir: 'o geral de todos os pacientes fica em Financeiro, no menu' })}</div><div>${janela('Pacote atual', pacote)}</div></div>`;
}

export function acoes(id) {
  const pag = (el) => S.db.pagamentos.find((x) => x.id === el.dataset.id);
  return {
    pago: (el) => { const x = pag(el); x.pagoEm = hoje(); salvar(); atualizar(id); toast(`${brl(x.valor)} marcado como pago.`); },
    desfazer: (el) => { pag(el).pagoEm = null; salvar(); atualizar(id); },
    cobrar: (el) => { const x = pag(el); const p = M.paciente(x.pacienteId); window.open(telLink(p.tel, M.msg(S.db.config.msgCobranca, p, { descricao: x.descricao, valor: brl(x.valor) })), '_blank'); }
  };
}
