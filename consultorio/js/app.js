// Liga tudo: escolhe a tela pelo endereço (#/consulta/ID), desenha o menu e mostra se está salvo.
import { S, iniciar, escolherPasta, reconectar, abrirTeste, temPasta, aoMudarStatus } from './store.js';
import { ligar, modal, toast } from './ui.js';
import { esc } from './util.js';
import { exemplo } from './exemplo.js';
import * as pacientes from './telas/pacientes.js';
import * as cadastro from './telas/cadastro.js';
import * as consulta from './telas/consulta.js';
import * as pesagens from './telas/pesagens.js';
import * as prescricao from './telas/prescricao.js';
import * as planos from './telas/planos.js';
import * as config from './telas/config.js';
import * as pdf from './telas/pdf.js';
import * as agenda from './telas/agenda.js';
import * as mostrar from './telas/mostrar.js';

const telas = { pacientes, agenda, cadastro, consulta, pesagens, prescricao, planos, config, pdf, mostrar };
const view = document.getElementById('view');
const nav = document.getElementById('nav');
let atual = null, ultimaTela = '';

export const ir = (h) => { if (location.hash === h) render(); else location.hash = h; };
const rota = () => { const [, nome = 'pacientes', id = ''] = location.hash.split('/'); return { nome: telas[nome] ? nome : 'pacientes', id: decodeURIComponent(id) }; };
export const pacienteDaRota = () => rota().id;

// Ícones do menu lateral (traço simples, herdam a cor do texto).
const ICONES = {
  pacientes: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 1 0 0-6M22 21c0-3-2-5-4-5.5"/>',
  agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  consulta: '<path d="M4 4h16v12H8l-4 4z"/>',
  prescricao: '<path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7"/>',
  planos: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>',
  pdf: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  pasta: '<path d="M3 7h6l2 2h10v10H3z"/>'
};

function menu(nome, id) {
  const comPaciente = (t) => (id && ['consulta', 'pesagens', 'prescricao', 'cadastro', 'pdf'].includes(nome) ? `#/${t}/${id}` : `#/${t}`);
  const b = (href, t, on, ic) => `<a class="btn ${on ? 'on' : ''}" href="${href}" ${on ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[ic]}</svg>${t}</a>`;
  const itens = [
    b('#/pacientes', 'Pacientes', nome === 'pacientes' || nome === 'cadastro', 'pacientes'),
    b('#/agenda', 'Agenda', nome === 'agenda', 'agenda'),
    b(comPaciente('consulta'), 'Consulta', nome === 'consulta' || nome === 'pesagens', 'consulta'),
    b(comPaciente('prescricao'), 'Prescrição', nome === 'prescricao', 'prescricao'),
    b('#/planos', 'Planos e pagamentos', nome === 'planos', 'planos')
  ];
  if (['consulta', 'prescricao', 'pesagens', 'pdf'].includes(nome)) itens.push(b(comPaciente('pdf'), 'PDF do paciente', nome === 'pdf', 'pdf'));
  itens.push('<span class="sp"></span>', b('#/config', 'Pasta e backup', nome === 'config', 'pasta'));
  nav.innerHTML = itens.join('');
}

export function render() {
  if (!S.db) return;
  const { nome, id } = rota();
  atual = telas[nome];
  document.body.classList.toggle('vitrine', nome === 'mostrar');
  if (nome === 'mostrar') nav.innerHTML = ''; else menu(nome, id);
  const y = nome === ultimaTela ? window.scrollY : 0;
  view.innerHTML = atual.render(id);
  ligar(view, atual.acoes(id));
  atual.depois?.(view, id);
  ultimaTela = nome;
  window.scrollTo(0, y);
}
window.addEventListener('hashchange', () => { modal.fechar(); atual = null; render(); });

aoMudarStatus(() => {
  const st = document.getElementById('status');
  if (!S.db) return;
  const onde = S.modo === 'pasta' ? `pasta “${esc(S.pasta)}”` : '<b>modo teste</b>: só neste navegador';
  const estado = S.erro ? `<b>${esc(S.erro)}</b>` : S.pendente ? 'salvando…' : S.salvoEm ? `salvo às ${S.salvoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'tudo salvo';
  st.innerHTML = `${onde} · ${estado}`;
});

// Tela de boas-vindas: escolher a pasta de dados.
function boasVindas(situacao) {
  nav.innerHTML = '';
  const suporte = temPasta();
  view.innerHTML = `
  <div class="row"><section class="win grow"><div class="bar"><span>Bem-vinda ao seu consultório</span></div><div class="pad" style="padding:16px 18px;gap:12px">
    <h1>Onde guardar os dados?</h1>
    <p style="margin:0">Os dados dos pacientes ficam <b>só no seu computador</b>, num arquivo <code>dados.json</code> dentro de uma pasta que você escolhe. Nada vai para a internet.</p>
    <p style="margin:0"><b>Dica:</b> crie uma pasta chamada <i>Consultório</i> dentro do <b>Google Drive</b> ou do <b>OneDrive</b> no seu computador. Assim você ganha backup na nuvem de graça. O app também guarda uma cópia por dia na subpasta <code>backups</code> (as últimas 30).</p>
    ${situacao === 'permissao' ? `<div class="note pad"><b>Sua pasta “${esc(S.pasta)}” já está escolhida.</b> O navegador só pede um clique para liberar o acesso de novo.<div><button class="btn strong" data-a="reconectar">Abrir minha pasta</button></div></div>` : ''}
    ${suporte ? `<div class="flex"><button class="btn strong" data-a="escolher">${situacao === 'permissao' ? 'Escolher outra pasta' : 'Escolher pasta'}</button></div>`
      : '<div class="note pad"><b>Este navegador não consegue usar uma pasta do computador.</b> Abra este endereço no <b>Google Chrome</b> ou no <b>Microsoft Edge</b>.</div>'}
    <hr style="width:100%">
    <div class="q">Só quer dar uma olhada antes?</div>
    <div class="flex"><button class="btn" data-a="exemplo">Ver com pacientes de exemplo</button><button class="btn" data-a="teste">Testar vazio, sem pasta</button></div>
    <div class="q">No modo teste os dados ficam só neste navegador. Não use para pacientes de verdade.</div>
  </div></section></div>`;
  ligar(view, {
    escolher: async () => { try { await escolherPasta(); render(); toast('Pasta pronta. Tudo vai ser salvo nela.'); } catch (e) { if (e.name !== 'AbortError') toast('Não consegui abrir: ' + e.message); } },
    reconectar: async () => { try { await reconectar(); render(); } catch (e) { toast('Não consegui abrir a pasta: ' + e.message); } },
    exemplo: () => { abrirTeste(exemplo()); render(); },
    teste: () => { abrirTeste(); render(); }
  });
}

// A aba "mostrar ao paciente" lê os dados da aba do consultório que a abriu (só leitura, nada é salvo).
window.__consultorio = S;
const daAbaPrincipal = () => { try { const o = window.opener?.__consultorio; if (o?.db) { S.db = JSON.parse(JSON.stringify(o.db)); S.modo = 'vitrine'; return true; } } catch { /* aba fechada */ } return false; };
export const abrirParaPaciente = (id) => window.open(`${location.pathname}#/mostrar/${encodeURIComponent(id)}`, '_blank');
if (location.hash.startsWith('#/mostrar') && daAbaPrincipal()) {
  document.getElementById('status').textContent = 'só para ver · nada aqui altera os dados';
  document.getElementById('titulo').textContent = 'Shark Squad · Nutrição';
  render();
  const atualizarVitrine = () => { if (S.modo === 'vitrine' && daAbaPrincipal()) render(); };
  window.addEventListener('focus', atualizarVitrine);
  window.addEventListener('consultorio:atualizar-vitrine', atualizarVitrine);
} else iniciar().then((r) => (r === 'ok' ? render() : boasVindas(r)));
