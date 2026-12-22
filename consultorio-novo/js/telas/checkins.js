// Aba Check-ins: as respostas do paciente no app, semana a semana, lado a lado.
import { esc, br } from '../util.js';
import { janela } from '../ui.js';
import * as M from '../modelo.js';
import { conectado, estado } from '../appPaciente.js';
import { SECOES, PERGUNTAS, legivel } from '../../paciente/perguntas.js';
import { garantir, acoes as acoesApp } from './acesso.js';

const COLUNAS = 6;
export function render(id) {
  const p = M.paciente(id);
  if (!p) return '<p>Paciente não encontrado.</p>';
  garantir();
  const todos = M.feedbacksDe(id).filter((f) => f.respostas).sort((a, b) => a.semana.localeCompare(b.semana)), cs = todos.slice(-COLUNAS);
  const recado = conectado() && estado.temCheckin && estado.pac[id] ? `<button class="btn strong" data-a="recado" data-id="${esc(id)}">Mandar recado</button>` : '';
  const aviso = !conectado() ? '<div class="note pad">Entre em <a href="#/acesso">App do paciente</a> para buscar os check-ins novos.</div>' : estado.erro ? `<div class="note pad"><b class="bad">${esc(estado.erro)}</b></div>`
    : estado.pronto && !estado.temCheckin ? '<div class="note pad">Falta instalar o check-in no banco (arquivo banco/checkin.sql).</div>' : '';
  if (!cs.length) return `${aviso}${janela('Check-ins', `<div class="pad"><span class="q">Nenhum check-in ainda. O paciente responde no app, de sexta a terça, e as respostas aparecem aqui sozinhas.</span><div>${recado}</div></div>`)}`;
  const ult = cs.length - 1;
  const linhas = SECOES.map(([nome, ps]) => { const l = ps.filter((q) => q.tipo !== 'texto'); return l.length ? `<tr><th colspan="${cs.length + 1}" scope="colgroup" style="padding-top:14px">${nome}</th></tr>${l.map((q) => `<tr><th scope="row" style="font:600 14px var(--ui);letter-spacing:0;text-transform:none;color:inherit;background:none;white-space:normal;min-width:170px">${q.t}</th>${cs.map((c, i) => `<td class="${i === ult ? 'now' : ''}" style="font-size:14px;white-space:normal;min-width:96px">${esc(legivel(q, c.respostas[q.k])) || '<span class="q">não respondeu</span>'}</td>`).join('')}</tr>`).join('')}` : ''; }).join('');
  const textos = PERGUNTAS.filter((q) => q.tipo === 'texto');
  const escritos = [...todos].reverse().filter((c) => textos.some((q) => c.respostas[q.k]));
  return `${aviso}${janela('Respostas por semana', `<div class="pad scroll"><table class="t ind"><thead><tr><th></th>${cs.map((c, i) => `<th class="${i === ult ? 'now' : ''}">${br(c.semana)}</th>`).join('')}</tr></thead><tbody>${linhas}</tbody></table>
      <div class="flex">${recado}<span class="q">A data é a segunda-feira da semana respondida.${todos.length > COLUNAS ? ` Aqui aparecem as ${COLUNAS} mais recentes.` : ''} Um resumo vai sozinho para a cola da próxima consulta.</span></div></div>`)}
    ${escritos.length ? janela('O que escreveu', `<div class="pad list">${escritos.map((c) => `<div><span class="lbl">Semana de ${br(c.semana)}</span>${textos.filter((q) => c.respostas[q.k]).map((q) => `<div style="margin-top:4px"><b>${q.t}</b><br><span style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(c.respostas[q.k])}</span></div>`).join('')}</div>`).join('')}</div>`) : ''}`;
}
export const acoes = () => acoesApp();
