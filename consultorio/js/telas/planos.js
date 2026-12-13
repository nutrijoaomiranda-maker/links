// Aba financeira: o que entrou, o que falta receber, cobranças e os seus planos.
import { S, salvar } from '../store.js';
import { esc, hoje, addDias, br, brl, num, telLink } from '../util.js';
import { janela, toast } from '../ui.js';
import { render as atualizar } from '../app.js';
import * as M from '../modelo.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesDe = (d) => d.slice(0, 7);
const mesAnt = (m, n = 1) => { let [y, mm] = m.split('-').map(Number); mm -= n; while (mm < 1) { mm += 12; y--; } return `${y}-${String(mm).padStart(2, '0')}`; };
const nomeMes = (m, curto) => { const n = MESES[+m.slice(5) - 1]; return curto ? n.slice(0, 3) : n; };
const formaTxt = (f) => (f === 'cartao' ? 'Cartão' : f === 'pix' ? 'Pix' : f || '—');

export function render() {
  const pg = S.db.pagamentos, h = hoje(), mes = mesDe(h);
  const nome = (x) => M.paciente(x.pacienteId)?.nome || '(paciente apagado)';
  const recebido = (m) => pg.filter((x) => x.pagoEm && mesDe(x.pagoEm) === m).reduce((t, x) => t + x.valor, 0);
  const rMes = recebido(mes), rAnt = recebido(mesAnt(mes));
  const pend = pg.filter((x) => !x.pagoEm && (x.vencimento <= h || /parcela 1\/|^[^·]*$/.test(x.descricao)))
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const aReceber = pg.filter((x) => !x.pagoEm && x.vencimento > h && x.vencimento <= addDias(h, 30) && !pend.includes(x));
  const pendTotal = pend.reduce((t, x) => t + x.valor, 0);
  const novos = pend.filter((x) => x.criadoEm === h).length;
  const ativos = M.ativos().filter((p) => p.pacote && M.proximo(p));
  const terminam = ativos.filter((p) => p.pacote.fim <= addDias(h, 30)).length;
  const entradas = pg.filter((x) => (x.pagoEm ? mesDe(x.pagoEm) : mesDe(x.vencimento)) === mes).sort((a, b) => (a.pagoEm || a.vencimento).localeCompare(b.pagoEm || b.vencimento));
  const meses = Array.from({ length: 6 }, (_, i) => mesAnt(mes, 5 - i)).map((m) => ({ m, v: recebido(m) }));
  const max = Math.max(1, ...meses.map((x) => x.v));
  const sit = (x) => x.pagoEm ? ['ok', `pago ${br(x.pagoEm)}`] : x.vencimento < h ? ['bad', `atrasado desde ${br(x.vencimento)}`] : x.criadoEm === h ? ['warn', 'cadastrado hoje · aguardando pagamento'] : ['warn', `vence ${br(x.vencimento)}`];

  return `
  <div class="flex"><h1>Planos e pagamentos</h1><span class="q">${nomeMes(mes)} de ${mes.slice(0, 4)}</span></div>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr))">
    <div class="field kpi"><span class="h">Recebido em ${nomeMes(mes)}</span><b class="num">${brl(rMes)}</b><span class="q">${rAnt || rMes ? `${rMes >= rAnt ? '▲' : '▼'} ${brl(Math.abs(rMes - rAnt))} ${rMes >= rAnt ? 'sobre' : 'abaixo de'} ${nomeMes(mesAnt(mes))}` : 'nada ainda'}</span></div>
    <div class="field kpi"><span class="h">A receber em 30 dias</span><b class="num">${brl(aReceber.reduce((t, x) => t + x.valor, 0))}</b><span class="q">${aReceber.length} parcela${aReceber.length === 1 ? '' : 's'}</span></div>
    <div class="field kpi"><span class="h">Pendente ou atrasado</span><b class="num ${pendTotal ? 'bad' : ''}">${brl(pendTotal)}</b><span class="q">${new Set(pend.map((x) => x.pacienteId)).size} paciente(s)${novos ? `, ${novos} cadastrado(s) hoje` : ''}</span></div>
    <div class="field kpi"><span class="h">Pacotes ativos</span><b class="num">${ativos.length}</b><span class="q">${terminam} termina${terminam === 1 ? '' : 'm'} nos próximos 30 dias</span></div>
  </div>
  <div class="row">
    <div class="grow">
      ${janela('Pagamentos pendentes', `<div class="pad list">${pend.map((x) => { const [c, t] = sit(x); const p = M.paciente(x.pacienteId); return `<div class="flex">
        <span style="flex:1 1 220px"><b>${esc(nome(x))}</b> · ${esc(x.descricao)} · ${formaTxt(x.forma)}<br><span class="${c}" style="font-size:13px">${t}</span></span>
        <b class="num">${brl(x.valor)}</b>
        ${p?.tel ? `<button class="btn sm" data-a="cobrar" data-id="${x.id}">Cobrar no WhatsApp ↗</button>` : ''}
        <button class="btn sm strong" data-a="pago" data-id="${x.id}">Marcar como pago</button></div>`; }).join('') || '<div class="q">Nada pendente. 🎉</div>'}</div>`, { dir: 'todo cadastro novo entra aqui até ser pago' })}
      ${janela(`Entradas de ${nomeMes(mes)}`, `<div class="field scroll" style="margin-top:3px">${entradas.length ? `<table class="t"><thead><tr><th>Data</th><th>Paciente</th><th>Plano</th><th>Forma</th><th style="text-align:right">Valor</th><th>Situação</th><th></th></tr></thead><tbody>
        ${entradas.map((x) => { const [c, t] = sit(x); return `<tr><td>${br(x.pagoEm || x.vencimento)}</td><td>${esc(nome(x))}</td><td>${esc(x.descricao)}</td><td>${formaTxt(x.forma)}</td><td class="num" style="text-align:right">${brl(x.valor)}</td><td class="${c}" style="white-space:normal">${t}</td>
          <td>${x.pagoEm ? `<button class="btn sm" data-a="desfazer" data-id="${x.id}" title="Voltar para pendente">Desfazer</button>` : `<button class="btn sm" data-a="pago" data-id="${x.id}">Pago</button>`}</td></tr>`; }).join('')}
      </tbody></table>` : '<div class="pad">Nenhuma entrada neste mês.</div>'}</div>`, { dir: 'recebido e previsto' })}
    </div>
    <div class="side">
      ${janela('Recebido por mês', `<div class="field pad" style="margin-top:3px"><div style="display:flex;align-items:flex-end;gap:8px;height:150px;padding-top:18px">
        ${meses.map(({ m, v }) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:2px"><span class="num" style="font-size:11px">${v ? brl(Math.round(v)).replace('R$', '').trim() : ''}</span>
          <div style="width:100%;height:${(v / max) * 100}%;min-height:${v ? 2 : 0}px;background:${m === mes ? 'var(--navy)' : 'repeating-linear-gradient(0deg,var(--navy) 0 6px,#fff 6px 8px)'};border:1px solid #000"></div></div>`).join('')}
        </div><div style="display:flex;gap:8px">${meses.map(({ m }) => `<span class="q" style="flex:1;text-align:center">${nomeMes(m, true)}</span>`).join('')}</div></div>`, { dir: 'últimos 6 meses' })}
      ${janela('Meus planos', `<div class="pad list">${S.db.config.planos.map((p, i) => `<div class="flex"><span style="flex:1"><b>${esc(p.nome)}</b><br><span class="q">${p.meses} meses · ${p.encontros} consultas online · ${brl(Math.round(p.valor / p.meses))}/mês</span></span>
        <label class="flex" style="gap:4px">R$ <input class="field" data-ch="preco" data-i="${i}" value="${p.valor}" inputmode="decimal" style="width:90px" aria-label="Preço do ${esc(p.nome)}"></label></div>`).join('')}
        <div><b>Personalizado</b><br><span class="q">duração, encontros e valor livres, definidos no cadastro</span></div>
        <div class="q">Todos com suporte contínuo. Pagamento: Pix à vista ou cartão, parcelado em quantas vezes precisar. Mudar o preço aqui vale para os próximos cadastros.</div></div>`, { dir: 'todos online, com suporte contínuo' })}
    </div>
  </div>`;
}

export function acoes() {
  const pag = (el) => S.db.pagamentos.find((x) => x.id === el.dataset.id);
  return {
    pago: (el) => { const x = pag(el); x.pagoEm = hoje(); salvar(); atualizar(); toast(`${brl(x.valor)} marcado como pago.`); },
    desfazer: (el) => { pag(el).pagoEm = null; salvar(); atualizar(); },
    cobrar: (el) => { const x = pag(el); const p = M.paciente(x.pacienteId); window.open(telLink(p.tel, M.msg(S.db.config.msgCobranca, p, { descricao: x.descricao, valor: brl(x.valor) })), '_blank'); },
    preco: (el) => { const v = num(el.value); if (!(v > 0)) return toast('Valor inválido.'); S.db.config.planos[+el.dataset.i].valor = v; salvar(); toast('Preço atualizado. Vale para os próximos cadastros.'); }
  };
}
