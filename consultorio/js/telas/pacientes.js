// Tela inicial: pacientes ativos, pedir feedback da semana e resgate.
import { S, salvar } from '../store.js';
import { esc, hoje, br, segundaDaSemana, telLink, uid } from '../util.js';
import { janela, modal, toast } from '../ui.js';
import { render as atualizar } from '../app.js';
import * as M from '../modelo.js';
import { checkinDe } from '../appPaciente.js';
import { garantir, janelaRecado } from './acesso.js';

let filtro = 0;
const semanaAtual = () => segundaDaSemana(hoje());
const envio = (id) => (S.db.feedbackEnvios[semanaAtual()] ||= {})[id] ||= {};


export function render() {
  garantir();
  const lista = M.ativos();
  const linhas = lista.map((p) => {
    const prox = M.textoProximo(p), pg = M.situacaoPagamento(p), fb = M.textoFeedback(p);
    const semFb = !M.feedbacksDe(p.id).some((f) => f.data >= semanaAtual()) && !envio(p.id).respondeu && !checkinDe(p.id, semanaAtual());
    return { p, prox, pg, fb, semana: prox.semana, semFb };
  });
  const abas = [['Todos ativos', () => true], ['Retorno esta semana', (r) => r.semana], ['Sem feedback', (r) => r.semFb]];
  const vis = linhas.filter(abas[filtro][1]);
  const env = S.db.feedbackEnvios[semanaAtual()] || {};
  const nEnv = lista.filter((p) => env[p.id]?.enviado).length, nResp = lista.filter((p) => env[p.id]?.respondeu || checkinDe(p.id, semanaAtual())).length;
  const resg = M.paraResgatar();

  return `
  <div class="flex" style="gap:8px">
    <h1 style="margin-right:12px">${lista.length} paciente${lista.length === 1 ? '' : 's'} ativo${lista.length === 1 ? '' : 's'}</h1>
    <input class="field" id="busca" placeholder="Buscar pelo nome" aria-label="Buscar paciente" data-in="buscar" style="flex:1 1 200px;max-width:320px">
    <span class="sp"></span>
    <a class="btn strong" href="#/cadastro">+ Novo paciente</a>
  </div>
  <div class="row">
    <section class="win grow" style="flex-basis:640px">
      <div class="flex" style="gap:3px;padding:4px 4px 0">${abas.map(([t, f], i) => `<button class="btn ${filtro === i ? 'on' : ''}" data-a="filtro" data-i="${i}">${t} (${linhas.filter(f).length})</button>`).join('')}</div>
      <div class="field scroll" style="margin-top:4px">
        ${lista.length ? `<table class="t"><thead><tr><th>Paciente</th><th>Consulta</th><th>Próxima consulta</th><th>Pacote</th><th>Pagamento</th><th>Último feedback</th></tr></thead><tbody>
        ${vis.map((r) => `<tr data-nome="${esc(r.p.nome.toLowerCase())}">
          <td><a href="#/resumo/${r.p.id}" style="font-weight:700">${esc(r.p.nome)}</a></td>
          <td>${M.consultaXdeN(r.p)}</td>
          <td><a href="#/cadastro/${r.p.id}" title="Marcar dia e hora" style="text-decoration:none;color:inherit;${r.prox.i ? 'font-style:italic;color:#404040' : r.semana ? 'font-weight:700;color:var(--navy)' : ''}">${esc(r.prox.t)}</a></td>
          <td>${esc(r.p.pacote?.nome || '—')}</td>
          <td class="${r.pg.c}">${esc(r.pg.t)}</td>
          <td class="${r.fb.c}">${esc(r.fb.t)}</td></tr>`).join('')}
        </tbody></table>` : `<div class="pad" style="padding:18px"><b>Nenhum paciente ainda.</b> Clique em “+ Novo paciente” para cadastrar o primeiro.</div>`}
      </div>
      <p class="q" style="margin:6px 4px 2px">Clique no nome para abrir a consulta. Em itálico: ainda sem horário marcado (mostra a janela de retorno). Clique na data para marcar dia e hora ou editar o cadastro.</p>
    </section>
    <div class="side">
      ${janela('Pedir feedback', `<div class="pad" style="gap:4px">
        <div style="font-size:14px">${nEnv} de ${lista.length} enviados · ${nResp} responderam</div>
        ${lista.map((p) => { const e = env[p.id] || {}; return `<div class="field flex" style="padding:4px 6px 4px 10px">
          <span style="flex:1 1 90px">${esc(p.nome)}</span>
          <button class="btn sm ${e.enviado ? 'on ok' : ''}" data-a="whats" data-id="${p.id}">${e.enviado ? 'Enviado' : 'WhatsApp ↗'}</button>
          ${checkinDe(p.id, semanaAtual()) ? `<button class="btn sm on ok" data-a="recado" data-id="${p.id}" title="Ver o check-in e responder">Fez check-in</button>` : ''}<button class="btn sm ${e.respondeu ? 'on' : ''}" data-a="colar" data-id="${p.id}" style="${e.respondeu ? 'color:var(--navy)' : ''}">${e.respondeu ? 'Respondeu' : 'Colar resposta'}</button></div>`; }).join('') || '<div class="q">Sem pacientes ativos.</div>'}
        <p class="q" style="margin:4px 2px 0">“WhatsApp” abre o WhatsApp Web numa aba nova, já com a sua mensagem (dá para mudar o texto em “Configurações”). Clicar de novo em “Enviado” desfaz. “Colar resposta”: você cola o que o paciente mandou e marca os pontos que vão para a cola da consulta.</p>
      </div>`, { dir: `semana de ${br(semanaAtual())}` })}
      ${janela('Para resgatar', `<div class="pad note" style="margin-top:3px;gap:0">
        ${resg.map(({ p, motivo }) => `<div class="flex" style="padding:5px 2px;border-bottom:1px dotted #808080">
          <span style="flex:1 1 140px"><b>${esc(p.nome)}</b><br><span class="q">${esc(motivo)}</span></span>
          <button class="btn" data-a="resgatar" data-id="${p.id}">Mensagem ↗</button>
          <button class="btn sm" data-a="ignorar" data-id="${p.id}" title="Tirar da lista">✓ Feito</button></div>`).join('') || '<div class="q">Ninguém sumido. 🎉</div>'}
      </div>`, { dir: `sem retorno há ${S.db.config.resgateDias}+ dias` })}
    </div>
  </div>`;
}

function colarResposta(id) {
  const p = M.paciente(id);
  let txt = '', marcados = new Set();
  const frases = () => txt.split(/\n|(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
  modal.abrir(`Feedback de ${esc(p.nome)} · semana de ${br(semanaAtual())}`, () => `
    <label class="strong" for="resp"><b>1. Cole a resposta do WhatsApp</b></label>
    <textarea class="field" id="resp" data-in="txt" rows="5" autofocus>${esc(txt)}</textarea>
    <div><b>2. Marque os pontos importantes</b></div>
    <div id="pts" class="flex" style="flex-direction:column;align-items:stretch;gap:6px">${pts()}</div>
    <p class="q" style="margin:0">O texto inteiro fica guardado. Só os pontos marcados aparecem na cola da próxima consulta, em “Dos feedbacks semanais”.</p>
    <div class="flex" style="justify-content:flex-end"><button class="btn" data-a="fechar">Cancelar</button><button class="btn strong" data-a="salvar">Salvar feedback</button></div>`,
  {
    txt: (el) => { txt = el.value; marcados = new Set(); document.getElementById('pts').innerHTML = pts(); },
    tog: (el) => { const k = +el.dataset.k; marcados.has(k) ? marcados.delete(k) : marcados.add(k); document.getElementById('pts').innerHTML = pts(); },
    salvar: () => {
      if (!txt.trim()) return toast('Cole a resposta antes de salvar.');
      const f = frases();
      S.db.feedbacks.push({ id: uid(), pacienteId: id, data: hoje(), texto: txt.trim(), pontos: [...marcados].sort((a, b) => a - b).map((k) => f[k]) });
      envio(id).respondeu = true; envio(id).enviado = true;
      salvar(); modal.fechar(); atualizar(); toast('Feedback guardado.');
    }
  });
  function pts() {
    const f = frases();
    if (!f.length) return '<div class="q">As frases aparecem aqui depois que você colar.</div>';
    return f.map((t, k) => `<div class="flex"><div class="field" style="flex:1 1 260px;padding:5px 8px;font-size:15px">${esc(t)}</div>
      <button class="btn ${marcados.has(k) ? 'on warn' : ''}" data-a="tog" data-k="${k}" style="${marcados.has(k) ? '' : 'color:#808080'}">${marcados.has(k) ? '★ vai para a consulta' : '☆ levar'}</button></div>`).join('');
  }
}

export function acoes() {
  return {
    filtro: (el) => { filtro = +el.dataset.i; atualizar(); },
    buscar: (el) => { const q = el.value.trim().toLowerCase(); document.querySelectorAll('tr[data-nome]').forEach((tr) => tr.classList.toggle('hide', !!q && !tr.dataset.nome.includes(q))); },
    whats: (el) => {
      const id = el.dataset.id, e = envio(id), p = M.paciente(id);
      if (e.enviado) { e.enviado = false; } else { window.open(telLink(p.tel, M.msg(S.db.config.msgFeedback, p)), '_blank'); e.enviado = true; }
      salvar(); atualizar();
    },
    recado: (el) => janelaRecado(el.dataset.id),
    colar: (el) => colarResposta(el.dataset.id),
    resgatar: (el) => { const p = M.paciente(el.dataset.id); window.open(telLink(p.tel, M.msg(S.db.config.msgResgate, p)), '_blank'); },
    ignorar: (el) => { const p = M.paciente(el.dataset.id); p.resgateIgnorado = hoje(); salvar(); atualizar(); toast(`${p.nome} saiu da lista de resgate.`); }
  };
}
