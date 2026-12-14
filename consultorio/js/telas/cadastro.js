// Novo paciente e edição: dados, ponto de partida e acompanhamento (pacote, datas e pagamento).
import { S, salvar } from '../store.js';
import { esc, hoje, uid, num, fmt, brl, idade, brSem, difDias, addMeses, agendaPacote } from '../util.js';
import { janela, campo, toast } from '../ui.js';
import { render as atualizar, ir } from '../app.js';
import * as M from '../modelo.js';

let f = null, chave = null;

function planosLista() {
  return [...S.db.config.planos, { id: 'per', nome: 'Personalizado' }];
}
function novoForm(p) {
  const base = { plano: 'tri', inicio: hoje(), forma: 'pix', parcelas: 1, cm: 5, ck: 3, cv: '', horas: [], datas: null, voltando: false, vender: !p };
  if (!p) return { ...base, nome: '', apelido: '', genero: 'F', nasc: '', cpf: '', tel: '', email: '', condicao: 'nao', tags: '', peso: '', altura: '', objetivo: '' };
  return { ...base, ...p, tags: (p.tags || []).join(', '), agendaEd: JSON.parse(JSON.stringify(p.pacote?.agenda || [])) };
}
function plano() {
  if (f.plano === 'per') return { id: 'per', nome: 'Personalizado', meses: f.cm, encontros: f.ck, valor: num(f.cv) || 0 };
  return S.db.config.planos.find((x) => x.id === f.plano);
}
function agendaNova() {
  const p = plano();
  const { fim, datas } = agendaPacote(f.inicio || hoje(), p.meses, p.encontros, p.regra30);
  return { fim, datas: datas.map((d, i) => f.datas?.[i] || d) };
}

const on = (c) => (c ? 'on' : '');
function venda() {
  const p = plano(); const { fim, datas } = agendaNova();
  return `
  <label class="flex"><input type="checkbox" data-ch="voltando" ${f.voltando ? 'checked' : ''}> Está voltando de um pacote anterior</label>
  <div><span class="lbl">Plano</span><div class="flex" style="gap:3px">${planosLista().map((x) => `<button class="btn sm ${on(f.plano === x.id)}" data-a="plano" data-id="${x.id}">${esc(x.nome)}</button>`).join('')}</div></div>
  ${f.plano === 'per' ? `<div class="flex" style="gap:10px;padding:8px 10px;border:1px dashed var(--navy)">
    <div><span class="lbl">Duração</span><span class="flex" style="gap:4px"><button class="btn sm" data-a="mais" data-k="cm" data-d="-1" aria-label="Menos meses">−</button><b style="min-width:70px;text-align:center">${f.cm} meses</b><button class="btn sm" data-a="mais" data-k="cm" data-d="1" aria-label="Mais meses">+</button></span></div>
    <div><span class="lbl">Encontros</span><span class="flex" style="gap:4px"><button class="btn sm" data-a="mais" data-k="ck" data-d="-1" aria-label="Menos encontros">−</button><b style="min-width:40px;text-align:center">${f.ck}</b><button class="btn sm" data-a="mais" data-k="ck" data-d="1" aria-label="Mais encontros">+</button></span></div>
    ${campo('Valor (R$)', `<input class="field" data-in="campo" name="cv" value="${esc(f.cv)}" style="width:120px">`)}
  </div>` : ''}
  ${campo('Primeiro encontro (dia 1)', `<input type="date" class="field" name="inicio" value="${f.inicio}" data-ch="inicio" style="width:auto">`)}
  <div class="note pad" style="gap:2px">
    <div class="h">Encontros previstos</div>
    ${datas.map((d, i) => `<div class="flex" style="border-bottom:1px dotted #808080;padding:3px 0"><span style="flex:1">${i + 1}º encontro <span class="q">${brSem(d)} · dia ${difDias(f.inicio, d) + 1}</span></span>
      <input type="date" class="field" value="${d}" data-ch="data" data-i="${i}" style="width:auto;min-height:30px;font-size:14px" aria-label="Data do ${i + 1}º encontro">
      <input type="time" class="field" value="${esc(f.horas[i] || '')}" data-in="hora" data-i="${i}" style="width:auto;min-height:30px;font-size:14px" aria-label="Hora do ${i + 1}º encontro"></div>`).join('')}
    <div class="q">${p.regra30 ? 'De 30 em 30 dias.' : `Primeiro no dia 1, último no fim do acompanhamento (${brSem(fim)}), os outros bem divididos.`} Sábado e domingo passam para o dia útil mais perto. Cada data pode ser ajustada; a hora pode ficar em branco até marcar.</div>
  </div>
  <div><span class="lbl">Pagamento</span><div class="flex" style="gap:3px">
    <button class="btn sm ${on(f.forma === 'pix')}" data-a="forma" data-f="pix">Pix à vista</button><button class="btn sm ${on(f.forma === 'cartao')}" data-a="forma" data-f="cartao">Cartão</button>
    ${f.forma === 'cartao' ? `<span class="flex" style="gap:4px;margin-left:6px"><button class="btn sm" data-a="mais" data-k="parcelas" data-d="-1" aria-label="Menos parcelas">−</button><b style="min-width:36px;text-align:center">${f.parcelas}x</b><button class="btn sm" data-a="mais" data-k="parcelas" data-d="1" aria-label="Mais parcelas">+</button></span>` : ''}
  </div></div>
  <div class="field flex" id="total" style="padding:8px 12px;justify-content:space-between">${total()}</div>
  <div class="q">Ao salvar, o valor entra em Planos e pagamentos como <b class="bad">pendente</b>, até você marcar como pago.</div>`;
}

function total() {
  const p = plano(), tot = p.valor, np = f.forma === 'cartao' ? f.parcelas : 1;
  return `<span>Total <b class="num" style="font-size:20px">${brl(tot)}</b></span>
    <span class="num" style="font-size:14px">${f.forma === 'cartao' ? `${np}x de ${brl(Math.round((tot / np) * 100) / 100)}` : 'à vista no Pix'} · ${brl(Math.round(tot / p.meses))} por mês</span>`;
}

function acompanhamentoAtual() {
  const a = f.agendaEd || [];
  return `<div class="field pad" style="gap:2px"><div class="h">Pacote atual: ${esc(f.pacote?.nome || '—')}</div>
    ${a.map((x, i) => `<div class="flex" style="border-bottom:1px dotted #808080;padding:4px 0;flex-wrap:nowrap;gap:8px"><b style="flex:0 0 28px;text-align:center;background:${x.feita ? 'var(--navy)' : '#fff'};color:${x.feita ? '#fff' : 'var(--navy)'};border:2px solid var(--navy);border-radius:50%;width:28px;height:28px;line-height:24px;font-size:13px" title="${i + 1}º encontro">${i + 1}º</b><span style="flex:1"></span>
      <input type="date" class="field" value="${x.data}" data-ch="edData" data-i="${i}" style="width:auto;min-height:30px;font-size:14px" aria-label="Data do ${i + 1}º encontro">
      <input type="time" class="field" value="${esc(x.hora || '')}" data-in="edHora" data-i="${i}" style="width:auto;min-height:30px;font-size:14px" aria-label="Hora">
      <label class="flex" style="gap:3px"><input type="checkbox" data-ch="edFeita" data-i="${i}" ${x.feita ? 'checked' : ''}> feita</label></div>`).join('') || '<div class="q">Sem pacote.</div>'}
    </div>
    <label class="flex"><input type="checkbox" data-ch="vender" ${f.vender ? 'checked' : ''}> <b>Vender novo pacote</b> (renovação: substitui o pacote atual)</label>
    ${f.vender ? venda() : ''}`;
}

export function render(id) {
  if (chave !== (id || 'novo')) { chave = id || 'novo'; f = novoForm(id && M.paciente(id)); }
  if (id && !M.paciente(id)) return '<p>Paciente não encontrado.</p>';
  const ed = !!id;
  const i = idade(f.nasc), im = M.imc(num(f.peso), num(f.altura));
  const t = (n, r, extra = '') => campo(r, `<input class="field" name="${n}" value="${esc(f[n] ?? '')}" data-in="campo" ${extra}>`);
  return `
  <div class="flex"><h1>${ed ? esc(f.nome) : 'Novo paciente'}</h1>${ed ? `<span class="sp"></span><a class="btn" href="#/consulta/${id}">Abrir consulta</a>` : ''}</div>
  <div class="row">
    <div class="grow">
      ${janela('Dados do paciente', `<div class="pad"><div class="grid">
        ${t('nome', 'Nome completo *', 'autocomplete="off"')}${t('apelido', 'Como prefere ser chamada')}
        <div><span class="lbl">Gênero</span><div class="flex" style="gap:3px">${[['F', 'Feminino'], ['M', 'Masculino'], ['O', 'Outro']].map(([v, n]) => `<button class="btn sm ${on(f.genero === v)}" data-a="set" data-k="genero" data-v="${v}">${n}</button>`).join('')}</div></div>
        <label><span class="lbl">Data de nascimento <b id="idade">${i != null ? `· ${i} anos` : ''}</b></span><input type="date" class="field" name="nasc" value="${esc(f.nasc)}" data-in="campo"></label>
        ${t('cpf', 'CPF (opcional, para recibo)', 'inputmode="numeric"')}${t('tel', 'WhatsApp com DDD *', 'inputmode="tel" placeholder="(31) 99999-9999"')}
        ${t('email', 'E-mail (opcional)', 'type="email"')}
        <div><span class="lbl">Condição</span><div class="flex" style="gap:3px">${[['nao', 'Não gestante'], ['gest', 'Gestante'], ['lact', 'Lactante']].map(([v, n]) => `<button class="btn sm ${on(f.condicao === v)}" data-a="set" data-k="condicao" data-v="${v}">${n}</button>`).join('')}</div></div>
        ${t('tags', 'Etiquetas (separe por vírgula)', 'placeholder="ex.: hipotireoidismo, vegetariana"')}
      </div></div>`)}
      ${ed ? '' : janela('Ponto de partida', `<div class="pad"><div class="grid">
        ${campo('Peso (kg)', `<input class="field" name="peso" value="${esc(f.peso)}" data-in="campo" inputmode="decimal">`)}
        ${campo('Altura (cm)', `<input class="field" name="altura" value="${esc(f.altura)}" data-in="campo" inputmode="decimal">`)}
        <div><span class="lbl">IMC calculado</span><div class="field" style="padding:5px 8px;min-height:34px"><b id="imc">${fmt(im)}</b></div></div>
      </div>${campo('Objetivo', `<input class="field" name="objetivo" value="${esc(f.objetivo)}" data-in="campo" placeholder="ex.: reduzir gordura, ganhar massa">`)}</div>`, { dir: 'vira a 1ª pesagem' })}
      ${ed ? janela('Objetivo', `<div class="pad">${campo('Objetivo', `<input class="field" name="objetivo" value="${esc(f.objetivo || '')}" data-in="campo">`)}
        <label class="flex"><input type="checkbox" data-ch="ativo" ${f.ativo ? 'checked' : ''}> Paciente ativo (aparece na tela inicial)</label></div>`) : ''}
    </div>
    <div class="side" style="flex-basis:420px">
      ${janela('Acompanhamento', `<div class="pad">${ed ? acompanhamentoAtual() : venda()}</div>`, { dir: 'as datas saem sozinhas' })}
    </div>
  </div>
  <div class="flex" style="justify-content:flex-end"><a class="btn" href="#/pacientes" data-a="cancelar">Cancelar</a><button class="btn strong" data-a="salvar" style="min-width:120px">Salvar</button></div>`;
}

function gravar(id) {
  if (!f.nome.trim()) return toast('Falta o nome.');
  const tags = f.tags.split(',').map((x) => x.trim()).filter(Boolean);
  const dados = { nome: f.nome.trim(), apelido: f.apelido.trim(), genero: f.genero, nasc: f.nasc, cpf: f.cpf, tel: f.tel, email: f.email, condicao: f.condicao, tags, objetivo: f.objetivo };
  let p = id && M.paciente(id);
  if (p) { Object.assign(p, dados, { ativo: f.ativo }); if (p.pacote) p.pacote.agenda = f.agendaEd; }
  else { p = { id: uid(), ...dados, ativo: true, criadoEm: hoje(), altura: num(f.altura) || null }; S.db.pacientes.push(p); }
  if (f.vender) {
    const pl = plano();
    if (!(pl.valor > 0) && !confirm('O valor do pacote está zerado. Salvar mesmo assim?')) return;
    const { fim, datas } = agendaNova();
    const pacoteId = uid();
    p.pacote = { id: pacoteId, tipo: pl.id, nome: pl.nome, meses: pl.meses, encontros: pl.encontros, valor: pl.valor, inicio: f.inicio, fim, forma: f.forma, parcelas: f.forma === 'cartao' ? f.parcelas : 1, agenda: datas.map((d, i) => ({ data: d, hora: f.horas[i] || '', feita: false })) };
    p.ativo = true; delete p.resgateIgnorado;
    const n = p.pacote.parcelas, base = Math.floor((pl.valor / n) * 100) / 100;
    for (let k = 0; k < n; k++) {
      const v = k === n - 1 ? Math.round((pl.valor - base * (n - 1)) * 100) / 100 : base;
      S.db.pagamentos.push({ id: uid(), pacienteId: p.id, pacoteId, descricao: `${pl.nome}${n > 1 ? ` · parcela ${k + 1}/${n}` : ''}`, valor: v, forma: f.forma, vencimento: addMeses(f.inicio, k), pagoEm: null, criadoEm: hoje() });
    }
  }
  if (!id && num(f.peso) > 0) S.db.pesagens.push({ id: uid(), pacienteId: p.id, data: hoje(), origem: 'consulta', peso: num(f.peso), altura: num(f.altura) || null, bio: {}, circ: {}, dobras: {}, obs: 'Ponto de partida (cadastro)', pdf: true });
  salvar(); chave = null;
  toast(id ? 'Alterações salvas.' : `${p.nome} cadastrada. 1º encontro marcado e pagamento pendente em Planos.`);
  ir('#/pacientes');
}

export function acoes(id) {
  const re = () => atualizar(id);
  return {
    campo: (el) => {
      f[el.name] = el.value;
      const i = idade(f.nasc), im = M.imc(num(f.peso), num(f.altura));
      const set = (id, t) => { const x = document.getElementById(id); if (x) x.textContent = t; };
      set('idade', i != null && i >= 0 && i < 130 ? `· ${i} anos` : ''); set('imc', fmt(im)); set('total', ''); const t = document.getElementById('total'); if (t) t.innerHTML = total();
    },
    redesenhar: () => re(),
    set: (el) => { f[el.dataset.k] = el.dataset.v; re(); },
    plano: (el) => { f.plano = el.dataset.id; f.datas = null; if (f.plano !== 'per') f.voltando = false; re(); },
    voltando: (el) => { f.voltando = el.checked; if (el.checked) { f.plano = 'per'; f.datas = null; } re(); },
    mais: (el) => { const k = el.dataset.k; f[k] = Math.max(1, f[k] + +el.dataset.d); if (k !== 'parcelas') f.datas = null; re(); },
    forma: (el) => { f.forma = el.dataset.f; if (f.forma === 'cartao' && f.parcelas < 2) f.parcelas = plano().meses || 3; re(); },
    inicio: (el) => { f.inicio = el.value || hoje(); f.datas = null; re(); },
    data: (el) => { const { datas } = agendaNova(); datas[+el.dataset.i] = el.value; f.datas = datas; re(); },
    hora: (el) => { f.horas[+el.dataset.i] = el.value; },
    vender: (el) => { f.vender = el.checked; re(); },
    ativo: (el) => { f.ativo = el.checked; },
    edData: (el) => { f.agendaEd[+el.dataset.i].data = el.value; },
    edHora: (el) => { f.agendaEd[+el.dataset.i].hora = el.value; },
    edFeita: (el) => { f.agendaEd[+el.dataset.i].feita = el.checked; },
    cancelar: () => { chave = null; ir('#/pacientes'); },
    salvar: () => gravar(id)
  };
}
