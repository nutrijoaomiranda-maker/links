// Aba Consultas do paciente: encontros do pacote e todas as consultas feitas, com os pontos organizados.
import { esc, br, brSem, hoje } from '../util.js';
import { janela } from '../ui.js';
import { ir } from '../app.js';
import * as M from '../modelo.js';
import { editarPassada } from './consulta.js';

export function render(id) {
  const p = M.paciente(id);
  if (!p) return '<p>Paciente não encontrado.</p>';
  const ag = M.agenda(p);
  const prox = M.proximo(p);
  const rasc = M.consultasDe(id).find((c) => !c.concluida);
  const feitas = M.concluidas(id).reverse();
  const n = M.concluidas(id).length;

  const encontros = ag.length ? `<div class="pad list">${ag.map((x, i) => `<div class="flex" style="justify-content:space-between">
      <span><b>${i + 1}º encontro</b> <span class="q">${brSem(x.data)}${x.hora ? ` às ${esc(x.hora)}` : ''}</span></span>
      <span class="${x.feita ? 'ok' : prox && prox.i === i ? 'warn' : 'q'}" style="font-size:13px;font-weight:700">${x.feita ? 'feito ✓' : prox && prox.i === i ? (x.data < hoje() ? 'atrasado' : 'próximo') : 'previsto'}</span></div>`).join('')}
      <div class="q">Para mudar dia e hora, use a Agenda ou o cadastro (aba Anamnese).</div></div>`
    : '<div class="pad q">Sem pacote: nenhum encontro previsto.</div>';

  const bloco = (c, k) => {
    const g = M.pontosDe(c);
    const cats = M.CATS.map((cat) => [cat, g.filter((x) => x.cat === cat)]).filter(([, l]) => l.length);
    const soltos = g.filter((x) => !x.cat);
    return `<article class="cons">
      <div class="flex" style="justify-content:space-between"><h3>Consulta ${k} · ${br(c.data, true)}</h3><button class="btn sm" data-a="editar" data-c="${c.id}">Editar</button></div>
      ${cats.map(([cat, l]) => `<div class="cat">${esc(cat)}</div><ul>${l.map((x) => `<li>${x.star ? '<span class="warn">★</span> ' : ''}${esc(x.t)}</li>`).join('')}</ul>`).join('')}
      ${soltos.length ? `<div class="cat">Sem categoria</div><ul>${soltos.map((x) => `<li>${esc(x.t)}</li>`).join('')}</ul>` : ''}
      ${!g.length ? '<span class="q">Nenhum ponto organizado. O bloco de notas está guardado.</span>' : ''}
      ${c.notas?.trim() ? `<details><summary class="q" style="cursor:pointer">Bloco de notas (só para você)</summary><div style="white-space:pre-wrap;font-size:14px;padding-top:6px">${esc(c.notas)}</div></details>` : ''}
    </article>`;
  };

  return `<div class="res">
    <div>
      ${rasc ? `<div class="note pad" style="flex-direction:row;align-items:center;justify-content:space-between;padding:12px 16px"><b>Tem uma consulta em andamento (${br(rasc.data)}).</b><a class="btn strong" href="#/consulta/${id}">Continuar consulta</a></div>` : ''}
      ${janela('Consultas feitas', `<div class="pad" style="gap:12px">${feitas.map((c, i) => bloco(c, n - i)).join('') || '<span class="q">Nenhuma consulta concluída ainda.</span>'}</div>`, { dir: `${n} concluída${n === 1 ? '' : 's'}` })}
    </div>
    <div>${janela('Encontros do pacote', encontros, { dir: p.pacote ? `Consulta ${M.consultaXdeN(p)}` : '' })}</div>
  </div>`;
}

export function acoes(id) {
  return { editar: (el) => { editarPassada(el.dataset.c); ir(`#/consulta/${id}`); } };
}
