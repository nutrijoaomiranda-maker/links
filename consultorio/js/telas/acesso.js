// Tela "App do paciente": entrar com a sua conta, gerar convites e enviar o que cada paciente vê.
import { esc, br, fmt } from '../util.js';
import { janela, modal, toast, campo } from '../ui.js';
import { render as atualizar } from '../app.js';
import { AREA_TESTE } from '../store.js';
import * as M from '../modelo.js';
import * as A from '../alimentos.js';
import * as P from '../appPaciente.js';

const dataHora = (s) => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
// Só redesenha onde ninguém está escrevendo.
const naTela = () => (/^#\/(acesso|resumo|checkins)/.test(location.hash) || (/^(#\/(pacientes)?)?$/.test(location.hash) && !document.getElementById('busca')?.value)) && !modal.aberto;

// Busca as novidades (no máximo a cada 10 minutos) e redesenha quando chegar.
export function garantir() {
  if (!P.conectado() || (P.estado.pronto && Date.now() - P.estado.em < 600000) || P.estado.buscando || P.estado.erro) return;
  Promise.all([A.carregar(), P.buscar()]).then(() => { if (naTela()) atualizar(); });
}

const botoes = (id) => {
  const s = P.situacao(id), x = P.estado.pac[id];
  const mudou = A.pronto() && P.mudouDesdeEnvio(id);
  return `<button class="btn ${s.tem && !x?.convite && !x?.entrou ? 'strong' : s.tem ? '' : 'strong'}" data-a="convite" data-id="${esc(id)}">${x?.entrou || x?.convite ? 'Gerar outro convite' : 'Gerar convite'}</button>
    <button class="btn ${s.tem && mudou ? 'strong' : ''}" data-a="enviar" data-id="${esc(id)}">Enviar para o app</button>`;
};
const linhaEnvio = (id) => { const e = P.estado.pac[id]?.enviado; return e ? `Enviado em ${dataHora(e)}${A.pronto() && P.mudouDesdeEnvio(id) ? ' · <b class="warn">mudou depois disso</b>' : ''}` : 'Nada enviado ainda'; };

// Cartão que aparece no Resumo do paciente.
export function cartao(id) {
  if (!P.configurado()) return '';
  garantir();
  let corpo;
  if (!P.conectado()) corpo = '<span class="q">Entre com a sua conta para gerar convites.</span><div><a class="btn" href="#/acesso">Entrar</a></div>';
  else if (P.estado.erro) corpo = `<span class="bad">${esc(P.estado.erro)}</span><div><button class="btn" data-a="buscar">Tentar de novo</button></div>`;
  else if (!P.estado.pronto) corpo = '<span class="q">Buscando…</span>';
  else { const s = P.situacao(id); corpo = `<div><b class="${s.c}">${s.t}</b><br><span class="q">${linhaEnvio(id)}</span></div><div class="flex">${botoes(id)}${s.tem && P.estado.temCheckin ? `<button class="btn" data-a="recado" data-id="${esc(id)}">Mandar recado</button>` : ''}${s.tem ? `<button class="btn" data-a="apagar" data-id="${esc(id)}">Apagar da internet</button>` : ''}</div>`; }
  return janela('App do paciente', `<div class="pad">${corpo}</div>`);
}

export function render() {
  if (!P.configurado()) return `<h1>App do paciente</h1>${janela('Ainda não configurado', '<div class="pad q">Falta ligar o banco de dados na internet.</div>')}`;
  if (!P.conectado()) return `<h1>App do paciente</h1>${janela('Entre com a sua conta de nutricionista', `<form class="pad" id="entrar" style="max-width:420px">
      ${campo('E-mail', '<input class="field" name="email" type="email" autocomplete="username" required>')}${campo('Senha', '<input class="field" name="senha" type="password" autocomplete="current-password" required>')}
      <span class="bad" role="alert" id="erro"></span><div><button class="btn strong">Entrar</button></div>
      <span class="q">É o usuário que você criou no Supabase. Este computador continua conectado depois.</span></form>`)}`;
  garantir();
  const e = P.estado;
  const lista = M.ativos();
  const teste = AREA_TESTE ? '<div class="note pad"><b>Versão de teste, com pacientes inventados.</b> Os números de WhatsApp são de mentira: no convite, use “Copiar mensagem” e mande para você mesmo.</div>' : '';
  return `${teste}<div class="flex"><h1>App do paciente</h1><span class="sp"></span><button class="btn" data-a="buscar">Buscar novidades</button><button class="btn" data-a="sair">Sair da conta</button></div>
    ${e.erro ? `<div class="note pad"><b class="bad">${esc(e.erro)}</b></div>` : ''}
    ${janela('Acesso dos pacientes', e.pronto ? `<div class="pad list">${lista.map((p) => { const s = P.situacao(p.id); return `<div class="flex" style="gap:10px;padding:10px 2px"><span style="flex:1 1 260px"><a href="#/resumo/${esc(p.id)}" style="font-weight:700">${esc(p.nome)}</a><br><span class="${s.c}" style="font-size:13px">${s.t}</span> <span class="q">· ${linhaEnvio(p.id)}</span></span><span class="flex">${botoes(p.id)}</span></div>`; }).join('') || '<span class="q">Nenhum paciente ativo.</span>'}</div>` : `<div class="pad q">${e.erro ? 'Sem dados para mostrar.' : 'Buscando…'}</div>`, { dir: 'pacientes ativos' })}
    <p class="q" style="margin:0">Só vai para a internet o que você enviar: dever de casa, próximo encontro, seus recados e, se você deixar marcado, plano e pesagens. O número do WhatsApp e o primeiro nome também vão, porque são o login. Suas anotações, a anamnese e os pagamentos ficam só na sua pasta.</p>`;
}

export function depois(view) {
  const f = view.querySelector('#entrar'); if (!f) return;
  f.onsubmit = async (ev) => {
    ev.preventDefault(); const erro = f.querySelector('#erro'), b = f.querySelector('button'); erro.textContent = ''; b.disabled = true;
    try {
      await P.N.entrar(f.email.value.trim(), f.senha.value);
      if (!(await P.N.funcao('eh_nutri'))) { await P.N.sair(); throw new Error('Esta conta não é a do nutricionista.'); }
      Object.assign(P.estado, { pronto: false, erro: '' }); atualizar();
    } catch (x) { erro.textContent = x.codigo === 'invalid_credentials' ? 'E-mail ou senha não conferem.' : x.message; b.disabled = false; }
  };
}

function janelaConvite(id) {
  const p = M.paciente(id), s = P.situacao(id); let c = null, indo = false, erro = '';
  const gerar = async () => { indo = true; erro = ''; modal.render(); try { c = await P.convidar(id); } catch (e) { erro = e.message; } indo = false; if (modal.aberto) modal.render(); };
  modal.abrir(`Convite de ${esc(M.primeiroNome(p))}`, () => c ? `
      <div style="background:var(--marinho);color:#FFD700;border-radius:12px;padding:16px;text-align:center;font:800 32px var(--ui);letter-spacing:3px">${c.codigo}<div style="font:500 13px var(--ui);letter-spacing:0;color:#B8C4D6">Vale uma vez, até ${dataHora(c.vence)}</div></div>
      <div class="note pad" style="white-space:pre-wrap;padding:12px 14px;overflow-wrap:anywhere">${esc(c.texto)}</div>
      <span class="q">O código só aparece agora. Se perder, gere outro.${P.estado.pac[id]?.enviado ? '' : ' <b>Depois do convite, clique em “Enviar para o app”</b>, senão o paciente entra e não vê nada.'}</span>
      <div class="flex" style="justify-content:flex-end"><button class="btn" data-a="copiar">Copiar mensagem</button><a class="btn strong" href="${esc(c.zap)}" target="_blank" rel="noopener">Abrir no WhatsApp ↗</a></div>`
    : `${s.c === 'ok' ? '<p style="margin:0">Este paciente já usa o app. O convite novo serve para quem <b>esqueceu a senha</b>: a senha atual continua valendo até ele usar o código novo.</p>' : '<p style="margin:0">O app cria um código que vale uma vez, por 7 dias. O login do paciente será o WhatsApp do cadastro.</p>'}
      <div>WhatsApp: <b>${esc(p.tel || 'sem número')}</b></div>${erro ? `<b class="bad" role="alert">${esc(erro)}</b>` : ''}
      <div class="flex" style="justify-content:flex-end"><button class="btn" data-a="fechar">Cancelar</button><button class="btn strong" data-a="gerar" ${indo ? 'disabled' : ''}>${indo ? 'Gerando…' : 'Gerar convite'}</button></div>`,
  { gerar, fechar: () => { modal.fechar(); atualizar(); }, copiar: async () => { try { await navigator.clipboard.writeText(c.texto); toast('Mensagem copiada.'); } catch { toast('Não consegui copiar. Selecione o texto.'); } } });
}

async function janelaEnvio(id) {
  await A.carregar();
  const p = M.paciente(id); let indo = false, erro = '';
  modal.abrir(`O que ${esc(M.primeiroNome(p))} vai ver`, () => {
    const d = P.montar(id), op = P.opcoes(id);
    const caixa = (k, t) => `<label class="flex"><input type="checkbox" data-ch="op" data-k="${k}" ${op[k] ? 'checked' : ''}> <b>${t}</b></label>`;
    return `<div><b>Dever de casa</b>${d.dever.length ? `<ul style="margin:4px 0 0;padding-left:20px">${d.dever.map((x) => `<li>${esc(x.t)}</li>`).join('')}</ul>` : '<br><span class="q">Nenhum. Marque pontos como “Dever de casa” na consulta.</span>'}</div>
      <div><b>Próximo encontro</b><br>${d.proximo ? `${br(d.proximo.data, true)}${d.proximo.hora ? ` às ${esc(d.proximo.hora)}` : ''}` : '<span class="q">Sem data futura marcada.</span>'}</div>
      <div>${caixa('plano', 'Plano alimentar')}${op.plano ? `<div class="q">${d.planos.length ? d.planos.map((x) => `${esc(x.nome)}: ${x.refeicoes.map((r) => esc(r.nome)).join(', ')}`).join('<br>') : 'Sem prescrição ainda.'}</div>` : ''}</div>
      <div>${caixa('pesagens', 'Pesagens marcadas “no PDF”')}${op.pesagens ? `<div class="q">${d.pesagens.map((x) => `${br(x.data)}: ${fmt(x.peso)} kg`).join(' · ') || 'Nenhuma.'}</div>` : ''}</div>
      ${erro ? `<b class="bad" role="alert">${esc(erro)}</b>` : ''}
      <div class="flex" style="justify-content:flex-end"><button class="btn" data-a="fechar">Cancelar</button><button class="btn strong" data-a="mandar" ${indo ? 'disabled' : ''}>${indo ? 'Enviando…' : 'Enviar para o app'}</button></div>`;
  }, {
    op: (el) => { P.mudarOpcao(id, el.dataset.k, el.checked); modal.render(); },
    mandar: async () => { indo = true; erro = ''; modal.render(); try { await P.enviar(id); modal.fechar(); atualizar(); toast(`Enviado para o app de ${M.primeiroNome(p)}.`); } catch (e) { erro = e.message; indo = false; if (modal.aberto) modal.render(); } }
  });
}

// Recado para o paciente, com o último check-in e as marcas da semana à vista.
const PRONTAS = ['Mandou bem nesta semana! Continua assim. 💙', 'Semana difícil acontece. O importante é voltar na próxima refeição.', 'Vi o seu check-in. Vamos ajustar isso na próxima consulta.'];
export function janelaRecado(id) {
  const p = M.paciente(id), ck = M.feedbacksDe(id).find((f) => f.semana), ms = P.marcasDaSemana(id); let txt = '', lista = null, erro = '', indo = false;
  modal.abrir(`Recado para ${esc(M.primeiroNome(p))}`, () => `
    ${ck ? `<div class="note pad" style="gap:4px"><b>Check-in de ${br(ck.data)}</b>${ck.pontos.map((t) => `<span style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(t)}</span>`).join('')}</div>` : ''}
    ${ms.length ? `<div><b>Marcou nos últimos 7 dias</b><br><span class="q">${ms.map((x) => `${esc(x.t)}: ${x.n} ${x.n === 1 ? 'dia' : 'dias'}`).join(' · ')}</span></div>` : ''}
    ${campo('Seu recado', `<textarea class="field" rows="4" maxlength="600" data-in="txt" id="recado">${esc(txt)}</textarea>`)}
    <div class="flex">${PRONTAS.map((t, i) => `<button class="btn sm" data-a="pronta" data-i="${i}" style="text-align:left;white-space:normal">${esc(t)}</button>`).join('')}</div>
    ${erro ? `<b class="bad" role="alert">${esc(erro)}</b>` : ''}
    <div class="flex" style="justify-content:flex-end"><button class="btn" data-a="fechar">Cancelar</button><button class="btn strong" data-a="mandar" ${indo ? 'disabled' : ''}>${indo ? 'Enviando…' : 'Enviar recado'}</button></div>
    ${lista?.length ? `<b>Últimos recados</b><div class="list">${lista.map((r) => `<div class="flex" style="flex-wrap:nowrap;align-items:flex-start"><span style="flex:1;white-space:pre-wrap;overflow-wrap:anywhere">${esc(r.texto)}<br><span class="${r.lido_em ? 'ok' : 'q'}" style="font-size:13px">${dataHora(r.criado_em)} · ${r.lido_em ? `lido em ${dataHora(r.lido_em)}` : 'ainda não leu'}</span></span><button class="btn sm" data-a="tirar" data-r="${r.id}">Apagar</button></div>`).join('')}</div>` : ''}`,
  {
    txt: (el) => { txt = el.value; },
    pronta: (el) => { txt = PRONTAS[el.dataset.i]; modal.render(); document.getElementById('recado').focus(); },
    mandar: async () => { if (!txt.trim()) { erro = 'Escreva o recado antes de enviar.'; modal.render(); return; } indo = true; erro = ''; modal.render(); try { await P.mandarRecado(id, txt.trim()); modal.fechar(); toast('Recado enviado para o app.'); } catch (e) { indo = false; erro = e.status === 409 ? 'Este paciente ainda não tem acesso ao app.' : e.message; if (modal.aberto) modal.render(); } },
    tirar: async (el) => { try { await P.apagarRecado(el.dataset.r); lista = lista.filter((r) => r.id !== el.dataset.r); if (modal.aberto) modal.render(); } catch (e) { toast(e.message); } }
  });
  const minha = modal.aberto;
  P.lerRecados(id).then((l) => { lista = l; if (l.length && modal.aberto === minha) { const f = document.activeElement?.id === 'recado'; modal.render(); if (f) document.getElementById('recado').focus(); } }, () => {});
}

export function acoes() {
  return {
    recado: (el) => janelaRecado(el.dataset.id),
    convite: (el) => janelaConvite(el.dataset.id),
    enviar: (el) => janelaEnvio(el.dataset.id),
    buscar: async () => { P.estado.erro = ''; await Promise.all([A.carregar(), P.buscar()]); if (naTela()) atualizar(); if (!P.estado.erro) toast('Novidades buscadas.'); },
    sair: async () => { await P.N.sair(); Object.assign(P.estado, { pac: {}, pronto: false, erro: '' }); atualizar(); },
    apagar: async (el) => {
      const p = M.paciente(el.dataset.id);
      if (!confirm(`Apagar ${p.nome} da internet? O login, o que foi enviado e as marcas somem do app do paciente. A ficha aqui no seu computador continua.`)) return;
      try { await P.apagarDaInternet(p.id); atualizar(); toast('Apagado da internet.'); } catch (e) { toast(e.message); }
    }
  };
}
