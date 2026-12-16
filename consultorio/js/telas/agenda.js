// Agenda: todos os próximos encontros dos pacientes ativos, por semana. As datas saem dos pacotes.
import { S, salvar } from '../store.js';
import { esc, hoje, addDias, br, semana, diaSemana, segundaDaSemana } from '../util.js';
import { janela, modal, campo, toast } from '../ui.js';
import { render as atualizar } from '../app.js';
import * as M from '../modelo.js';

const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
let verFeitos = false;

function encontros() {
  const out = [];
  for (const p of M.ativos()) M.agenda(p).forEach((x, i, a) => { if (verFeitos || !x.feita) out.push({ p, x, i, n: a.length }); });
  return out.sort((a, b) => a.x.data.localeCompare(b.x.data) || (a.x.hora || '99').localeCompare(b.x.hora || '99'));
}

function grupoDe(d) {
  const h = hoje(), seg = segundaDaSemana(h);
  if (d < seg) return 'Antes desta semana';
  if (d <= addDias(seg, 6)) return 'Esta semana';
  if (d <= addDias(seg, 13)) return 'Semana que vem';
  const [y, m] = d.split('-'); return `${MES[+m - 1]} de ${y}`;
}

function linha({ p, x, i, n }) {
  const [, m, d] = x.data.split('-');
  const h = x.data === hoje();
  const pas = !x.feita && x.data < hoje();
  const rot = i === 0 ? '1º encontro' : i === n - 1 ? 'último do pacote' : '';
  return `<div class="ag ${x.feita ? 'feito' : ''}" style="display:grid;grid-template-columns:64px 96px 1fr auto;gap:14px;align-items:center;padding:8px 12px;border-bottom:1px solid var(--linha);${h ? 'background:var(--sel)' : ''}">
    <div style="text-align:center;line-height:1.1"><div class="q" style="font-size:12px;text-transform:uppercase">${semana[diaSemana(x.data)]}</div><div style="font-size:22px;font-weight:700;color:var(--navy)">${d}</div><div class="q" style="font-size:12px">${MES[+m - 1]}</div></div>
    <div>${x.hora ? `<b style="font-size:18px">${esc(x.hora)}</b>` : `<span class="q" style="font-style:italic">a marcar</span>`}${h ? '<div style="font-size:12px;color:var(--blue);font-weight:700">HOJE</div>' : pas ? '<div style="font-size:12px;color:#a00000">não concluída</div>' : ''}</div>
    <div><a href="#/consulta/${p.id}" style="font-weight:700;font-size:16px">${esc(p.nome)}</a>
      <div class="q" style="font-size:13px">Consulta ${i + 1} de ${n} · ${esc(p.pacote?.nome || '')}${rot ? ` · ${rot}` : ''}${x.feita ? ' · feita ✓' : ''}</div></div>
    <div>${x.feita ? '' : `<button class="btn sm" data-a="marcar" data-p="${p.id}" data-i="${i}">${x.hora ? 'Remarcar' : 'Marcar horário'}</button>`}</div>
  </div>`;
}

export function render() {
  const l = encontros();
  const grupos = []; for (const e of l) { const g = grupoDe(e.x.data); const u = grupos.at(-1); if (u?.[0] === g) u[1].push(e); else grupos.push([g, [e]]); }
  const sem = l.filter((e) => !e.x.feita && !e.x.hora && e.x.data >= hoje() && e.x.data <= addDias(hoje(), 14)).length;
  return `<div class="flex"><h1>Agenda</h1><span class="q">${l.filter((e) => !e.x.feita).length} encontros pela frente${sem ? ` · ${sem} sem horário nas próximas 2 semanas` : ''}</span><span class="sp"></span>
    <label class="flex" style="gap:4px"><input type="checkbox" data-ch="feitos" ${verFeitos ? 'checked' : ''}> mostrar os já feitos</label></div>
  ${grupos.map(([g, es]) => janela(esc(g[0].toUpperCase() + g.slice(1)), `<div style="background:var(--campo);margin-top:3px">${es.map(linha).join('')}</div>`, { dir: `${es.length} encontro${es.length === 1 ? '' : 's'}` })).join('') || janela('Agenda', '<div class="pad q">Nenhum encontro marcado. As datas aparecem aqui quando o paciente tem um pacote.</div>')}
  <p class="q" style="margin:0 4px">As datas saem sozinhas do pacote de cada paciente. "A marcar": a data é a prevista, falta combinar o horário.</p>`;
}

export function acoes() {
  return {
    feitos: (el) => { verFeitos = el.checked; atualizar(); },
    marcar: (el) => {
      const p = M.paciente(el.dataset.p), x = M.agenda(p)[+el.dataset.i]; const d = { data: x.data, hora: x.hora || '' };
      modal.abrir(`Marcar horário · ${esc(p.nome)}`, () => `<div class="grid">${campo('Data', `<input type="date" class="field" data-in="v" data-k="data" value="${d.data}">`)}${campo('Horário', `<input type="time" class="field" data-in="v" data-k="hora" value="${esc(d.hora)}" autofocus>`)}</div>
        <div class="flex" style="justify-content:flex-end"><button class="btn" data-a="fechar">Cancelar</button><button class="btn strong" data-a="ok">Salvar</button></div>`, {
        v: (e) => { d[e.dataset.k] = e.value; },
        ok: () => { if (!d.data) return toast('Falta a data.'); x.data = d.data; x.hora = d.hora; salvar(); modal.fechar(); atualizar(); toast('Horário salvo.'); }
      });
    }
  };
}
