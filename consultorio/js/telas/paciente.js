// Cabeçalho do paciente e as abas (Resumo, Consultas, Evolução, Plano alimentar, Anamnese, Financeiro).
// Toda tela de um paciente aparece embaixo deste cabeçalho.
import { esc, br, idade, telLink, semana, diaSemana } from '../util.js';
import * as M from '../modelo.js';
import { configurado } from '../appPaciente.js';

const ABAS = [
  ['resumo', 'Resumo'], ['consultas', 'Consultas'], ['checkins', 'Check-ins'], ['pesagens', 'Evolução'],
  ['prescricao', 'Plano alimentar'], ['anamnese', 'Anamnese'], ['financeiro', 'Financeiro']
];
// Telas que mostram o cabeçalho, e qual aba fica marcada em cada uma.
export const ABA_DA_TELA = { resumo: 'resumo', consultas: 'consultas', consulta: 'consulta', checkins: 'checkins', pesagens: 'pesagens', prescricao: 'prescricao', anamnese: 'anamnese', cadastro: 'anamnese', financeiro: 'financeiro', pdf: '' };

const iniciais = (n) => (n || '?').split(/\s+/).filter(Boolean).map((x) => x[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();
const SETA = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';

export function cabecalho(p, tela) {
  const aba = ABA_DA_TELA[tela];
  const i = idade(p.nasc);
  const x = M.proximo(p);
  const prox = x ? `${semana[diaSemana(x.data)]}, ${br(x.data)}${x.hora ? ` · ${esc(x.hora)}` : ''}` : '';
  const meta = [i != null ? `${i} anos` : '', p.objetivo ? `Objetivo: ${esc(p.objetivo)}` : '', p.pacote ? `Pacote ${esc(p.pacote.nome.toLowerCase())}` : 'Sem pacote', p.pacote ? `Consulta ${M.consultaXdeN(p)}` : ''].filter(Boolean).join(' · ');
  const emConsulta = tela === 'consulta';
  return `
  <header class="pac-cab">
    <a class="btn voltar" href="#/pacientes" aria-label="Voltar para a lista de pacientes">${SETA}</a>
    <span class="av" aria-hidden="true">${esc(iniciais(p.nome))}</span>
    <div class="quem"><h1>${esc(p.nome)}</h1><span>${meta}</span></div>
    ${prox ? `<span class="prox"><small>Próximo encontro</small><b>${prox}</b></span>` : ''}
    <span class="acoes">
      <button class="btn" data-mostrar title="Abre numa janela nova só os gráficos e as pesagens, sem as suas anotações. Dá para compartilhar na chamada.">Mostrar ao paciente ↗</button>
      <a class="btn" href="#/pdf/${p.id}">Gerar PDF</a>
      ${p.tel ? `<a class="btn" href="${telLink(p.tel, '')}" target="_blank" rel="noopener">WhatsApp ↗</a>` : ''}
      ${emConsulta ? '' : `<a class="btn strong" href="#/consulta/${p.id}">${M.consultasDe(p.id).some((c) => !c.concluida) ? 'Continuar consulta' : 'Iniciar consulta'}</a>`}
    </span>
  </header>
  <nav class="abas" aria-label="Abas do paciente">
    ${emConsulta ? `<a class="consulta-on" href="#/consulta/${p.id}" aria-current="page">Consulta de hoje</a>` : ''}
    ${ABAS.filter(([t]) => t !== 'checkins' || configurado()).map(([t, n]) => `<a href="#/${t}/${p.id}" class="${aba === t ? 'on' : ''}" ${aba === t ? 'aria-current="page"' : ''}>${n}</a>`).join('')}
  </nav>`;
}
