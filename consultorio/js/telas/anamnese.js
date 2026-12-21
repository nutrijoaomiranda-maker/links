// Aba Anamnese: o que foi anotado na primeira consulta e os dados do cadastro.
import { esc, br, idade } from '../util.js';
import { janela } from '../ui.js';
import * as M from '../modelo.js';
import { ir } from '../app.js';
import { editarPassada } from './consulta.js';

const COND = { nao: 'Não gestante', gest: 'Gestante', lact: 'Lactante' };
const GEN = { F: 'Feminino', M: 'Masculino', O: 'Outro' };

export function render(id) {
  const p = M.paciente(id);
  if (!p) return '<p>Paciente não encontrado.</p>';
  const primeira = M.consultasDe(id)[0];
  const g = M.pontosDe(primeira);
  const i = idade(p.nasc);
  const linha = (k, v) => (v ? `<div class="flex" style="flex-wrap:nowrap;align-items:flex-start;gap:16px"><span class="q" style="min-width:150px">${k}</span><span>${v}</span></div>` : '');
  const anam = primeira ? `<div class="pad" style="gap:12px">
      ${g.length ? `<div><div class="lbl">Pontos organizados</div><ul class="cola">${g.map((x) => `<li><span class="q">•</span><span>${x.cat ? `<b>${esc(x.cat)}:</b> ` : ''}${esc(x.t)}</span></li>`).join('')}</ul></div>` : ''}
      <div><div class="lbl">Bloco de notas da 1ª consulta (só para você)</div><div style="white-space:pre-wrap;font-size:15px;line-height:1.6">${esc(primeira.notas || '') || '<span class="q">Vazio.</span>'}</div></div>
      <div>${primeira.concluida ? `<button class="btn" data-a="editar" data-c="${primeira.id}">Editar anamnese</button>` : `<a class="btn strong" href="#/consulta/${id}">Continuar a 1ª consulta</a>`}</div>
    </div>`
    : `<div class="pad"><span class="q">A anamnese é feita na 1ª consulta: ao iniciar, aparece o roteiro de temas (editável em Configurações).</span><div><a class="btn strong" href="#/consulta/${id}">Iniciar 1ª consulta</a></div></div>`;
  const dados = `<div class="pad list">
      ${linha('Nome', esc(p.nome))}${linha('Como prefere ser chamada', esc(p.apelido))}
      ${linha('Nascimento', p.nasc ? `${br(p.nasc, true)}${i != null ? ` · ${i} anos` : ''}` : '')}${linha('Gênero', GEN[p.genero])}
      ${linha('Condição', COND[p.condicao])}${linha('WhatsApp', esc(p.tel))}${linha('E-mail', esc(p.email))}${linha('CPF', esc(p.cpf))}
      ${linha('Objetivo', esc(p.objetivo))}${linha('Altura', p.altura ? `${esc(p.altura)} cm` : '')}${linha('Etiquetas', (p.tags || []).map(esc).join(', '))}
      <div><a class="btn" href="#/cadastro/${id}">Editar cadastro</a></div></div>`;
  return `<div class="res"><div>${janela(primeira ? `Anamnese · ${br(primeira.data, true)}` : 'Anamnese', anam)}</div><div>${janela('Dados do cadastro', dados)}</div></div>`;
}

export function acoes(id) {
  return { editar: (el) => { editarPassada(el.dataset.c); ir(`#/consulta/${id}`); } };
}
