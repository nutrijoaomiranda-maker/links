// Ligação com o app do paciente: o que sai daqui (só o liberado) e o que volta (marcas do dever de casa e check-in da semana).
import { S, salvar } from './store.js';
import { hoje, br, addDias, telLink } from './util.js';
import * as M from './modelo.js';
import * as A from './alimentos.js';
import { consultaBase, prescricao, temVeg } from './telas/pdf.js';
import { criarNuvem, configurado, emailDoNumero } from '../paciente/nuvem.js';
import { URL_APP } from '../paciente/config.js';
import { PERGUNTAS, legivel } from '../paciente/perguntas.js';

export { configurado };
export const N = criarNuvem('shark-consultorio');
export const conectado = () => configurado() && !!N.sessao();
const DEVER = 'Dever de casa';
const guardado = () => { const a = S.db.app; a.marcas ||= {}; a.envios ||= {}; a.opcoes ||= {}; return a; };
export const opcoes = (id) => ({ plano: true, pesagens: true, ...guardado().opcoes[id] });
export const mudarOpcao = (id, k, v) => { guardado().opcoes[id] = { ...opcoes(id), [k]: v }; salvar(); };

// ---------- o que sai ----------
const nomeSimples = (a) => { if (!a) return '?'; const [p, ...r] = a.nome.split(', '); const d = r.join(', ').replace(/\s*\(.*?\)\s*/g, ' ').trim(); return d ? `${p} (${d})` : p; };
const quanto = (qtd, medida, a) => A.qtdTexto(qtd, medida) + (medida.g > 1 ? ` (${Math.round(qtd * medida.g)} ${a?.liquido ? 'ml' : 'g'})` : '');
const porHora = (a, b) => (a.hora || '99').localeCompare(b.hora || '99');

// Tudo que o paciente vai ver, e nada além disso. Anotações, anamnese, pagamentos e CPF nunca entram.
export function montar(id) {
  const p = M.paciente(id), c = consultaBase(id), op = opcoes(id), ag = M.agenda(p);
  const d = { v: 1, dever: c ? M.pontosDe(c).filter((x) => x.cat === DEVER).map((x) => ({ id: `d:${x.id}`.slice(0, 300), t: x.t.trim() })) : [] };
  const futuras = ag.filter((x) => !x.feita), prox = c && !c.concluida ? futuras[1] : futuras[0];
  if (prox && prox.data >= hoje()) { d.proximo = { data: prox.data, hora: prox.hora || '' }; d.consulta = { n: ag.indexOf(prox) + 1, de: ag.length }; }
  if (op.plano) {
    const planos = M.planosDe(prescricao(id)).filter((x) => x.refeicoes.length), nomes = new Map();
    d.planos = planos.map((pl) => ({ nome: pl.nome, obs: pl.obsGeral?.trim() || '', refeicoes: [...pl.refeicoes].sort(porHora).map((r) => ({
      nome: r.nome, hora: r.hora || '', obs: [r.obs?.trim(), r.vegAB && 'Vegetais dos grupos A e B à vontade.'].filter(Boolean).join('\n'),
      opcoes: r.opcoes.filter((o) => o.itens.length).map((o) => o.itens.map((i) => { const a = A.alimento(i.ref); return { n: nomeSimples(a), q: quanto(i.qtd, i.medida, a), ou: (i.subs || []).map((s) => { const sa = A.alimento(s.ref); return { n: nomeSimples(sa), q: quanto(s.qtd, s.medida, sa) }; }) }; }))
    })).filter((r) => r.opcoes.length || r.obs) }));
    // Refeições para marcar: as de mesmo nome nos vários planejamentos viram uma só.
    for (const pl of d.planos) for (const r of pl.refeicoes) if (r.opcoes.length) { const k = r.nome.trim().toLowerCase(), x = nomes.get(k); if (!x) nomes.set(k, { id: `r:${k}`.slice(0, 300), t: r.nome, hora: r.hora }); else if (r.hora && (!x.hora || r.hora < x.hora)) x.hora = r.hora; }
    d.refeicoes = [...nomes.values()].sort(porHora);
    if (planos.some((pl) => pl.refeicoes.some(temVeg))) d.vegetais = [S.db.config.vegA || '', S.db.config.vegB || ''];
  }
  if (op.pesagens) d.pesagens = M.pesagensDe(id).filter((x) => x.pdf !== false && Number.isFinite(x.peso)).map((x) => ({ data: x.data, peso: x.peso, ...(Number.isFinite(x.bio?.gord) ? { gord: x.bio.gord } : {}), ...(Number.isFinite(x.bio?.mMusc) ? { musc: x.bio.mMusc } : {}) }));
  d.itens = [...d.dever, ...(d.refeicoes || [])].map((x) => x.id);
  return d;
}
// Resumo curto do conteúdo, para saber se mudou desde o último envio.
const digital = (d) => { let h = 5381; for (const ch of JSON.stringify(d)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0; return h.toString(36); };
export const mudouDesdeEnvio = (id) => { const e = guardado().envios[id]; return !e || e.h !== digital(montar(id)); };
export async function enviar(id) {
  await A.carregar();
  const d = montar(id), em = await N.funcao('enviar_para_app', { p_id: id, p_nome: M.primeiroNome(M.paciente(id)), p_dados: d });
  guardado().envios[id] = { em, h: digital(d) }; salvar();
  estado.pac[id] = { ...estado.pac[id], enviado: em };
}

// ---------- convite ----------
export async function convidar(id) {
  const p = M.paciente(id), email = emailDoNumero(p.tel);
  if (!email) throw new Error('Falta o WhatsApp com DDD no cadastro. Ele é o login do paciente.');
  try {
    const r = await N.funcao('criar_convite', { p_id: id, p_nome: M.primeiroNome(p), p_email: email });
    estado.pac[id] = { ...estado.pac[id], convite: r.expira_em };
    const link = `${URL_APP}#convite=${r.codigo}`;
    return { codigo: r.codigo, vence: r.expira_em, zap: telLink(email.split('@')[0], M.msg(S.db.config.msgConvite, p, { link, codigo: r.codigo })), texto: M.msg(S.db.config.msgConvite, p, { link, codigo: r.codigo }) };
  } catch (e) { if (/telefone repetido/.test(e.message)) throw new Error('Outro paciente já usa esse WhatsApp no app. Cada paciente precisa de um número diferente.'); throw e; }
}
export async function apagarDaInternet(id) {
  await N.funcao('apagar_paciente', { p_id: id });
  delete estado.pac[id]; delete guardado().envios[id]; salvar();
}

// ---------- o que volta ----------
// estado.pac[id] = { entrou, convite (vencimento), enviado }. Só na memória: a verdade está no banco.
export const estado = { pac: {}, pronto: false, em: 0, recados: null, buscando: null, erro: '' };
export function buscar() {
  if (!conectado()) return Promise.resolve();
  return (estado.buscando ||= (async () => {
    try {
      const desde = addDias(hoje(), -120);
      const [ps, cs, ls, ms] = await Promise.all([N.lerTudo('pacientes?select=id,user_id&order=id'), N.lerTudo('convites?select=paciente_id,expira_em&order=paciente_id'), N.lerTudo('liberado?select=paciente_id,enviado_em&order=paciente_id'), N.lerTudo(`marcas?select=paciente_id,item,dia&dia=gte.${desde}&order=paciente_id,item,dia`)]);
      // O check-in é um segundo script do banco: sem ele, o resto continua funcionando.
      const cks = await N.lerTudo(`checkins?select=paciente_id,semana,respostas,criado_em&semana=gte.${desde}&order=paciente_id,semana`).catch((e) => { if (e.status === 404) return null; throw e; });
      const pac = {}; for (const x of ps) pac[x.id] = { entrou: !!x.user_id };
      for (const x of cs) if (pac[x.paciente_id]) pac[x.paciente_id].convite = x.expira_em;
      for (const x of ls) if (pac[x.paciente_id]) pac[x.paciente_id].enviado = x.enviado_em;
      const novas = {}; for (const m of ms) ((novas[m.paciente_id] ||= {})[m.item] ||= []).push(m.dia);
      // Guarda na pasta. As marcas com mais de 120 dias que já estavam aqui continuam.
      const a = guardado(), antes = JSON.stringify(a.marcas), junto = {};
      for (const [pid, itens] of Object.entries(a.marcas)) for (const [item, dias] of Object.entries(itens)) { const velhas = dias.filter((d) => d < desde); if (velhas.length) (junto[pid] ||= {})[item] = velhas; }
      for (const [pid, itens] of Object.entries(novas)) for (const [item, dias] of Object.entries(itens)) (junto[pid] ||= {})[item] = [...(junto[pid]?.[item] || []), ...dias];
      if (JSON.stringify(junto) !== antes) { a.marcas = junto; salvar(); }
      if (cks && guardarCheckins(cks)) salvar();
      Object.assign(estado, { pac, pronto: true, em: Date.now(), temCheckin: !!cks, erro: '' });
    } catch (e) { estado.erro = e.message; } finally { estado.buscando = null; }
  })());
}
// Resumo curto do check-in para a cola da consulta. As respostas inteiras ficam na aba Check-ins.
function resumoCheckin(r) {
  const v = Object.fromEntries(PERGUNTAS.map((q) => [q.k, legivel(q, r[q.k])])), min = (s) => s.toLowerCase(), sem = (s, x) => (s && s !== x ? min(s) : '');
  const junta = (l) => l.filter(Boolean).join(' · ');
  const momento = sem(v.momento, 'Não se aplica'), falta = sem(v.falta, 'Não faltei'), trilho = sem(v.trilho, 'Nada'), refeicao = sem(v.refeicao, 'Nenhuma');
  return [
    junta([v.semana && `Semana: ${min(v.semana)}`, v.adesao && `adesão ${v.adesao}`, v.saidas && (v.saidas === '0' ? 'não saiu do plano' : `saiu do plano ${v.saidas}x${momento ? ` (${momento})` : ''}`), refeicao && `mais difícil: ${refeicao}`]),
    junta([v.treinos && (v.treinos === '0' ? 'Não treinou' : `Treinou ${v.treinos}x`), falta && `faltou por: ${falta}`]),
    junta([v.sono && `Sono ${min(v.sono)}`, v.energia && `energia ${v.energia}`, v.estresse && `estresse ${v.estresse}`, v.motivacao && `motivação ${v.motivacao}`]),
    trilho && `Tirou do trilho: ${trilho}`, v.funcionou && `Funcionou: ${v.funcionou}`, v.contar && `Quis contar: ${v.contar}`
  ].filter(Boolean);
}
// Cada check-in vira um feedback da semana, com o resumo na cola da próxima consulta. Devolve se algo mudou.
function guardarCheckins(cks) {
  let mudou = false;
  for (const c of cks) {
    if (!M.paciente(c.paciente_id)) continue;
    const pontos = resumoCheckin(c.respostas);
    const d = new Date(c.criado_em), data = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const novo = { id: `app:${c.paciente_id}:${c.semana}`, pacienteId: c.paciente_id, data, semana: c.semana, texto: pontos.join('\n'), pontos, respostas: c.respostas };
    const i = S.db.feedbacks.findIndex((f) => f.id === novo.id);
    if (i < 0) S.db.feedbacks.push(novo); else if (JSON.stringify(S.db.feedbacks[i]) !== JSON.stringify(novo)) S.db.feedbacks[i] = novo; else continue;
    mudou = true;
  }
  return mudou;
}
// Check-in que responde ao pedido desta semana: o da semana que passou ou o que já veio adiantado.
export const checkinDe = (id, segunda) => S.db.feedbacks.find((f) => f.pacienteId === id && f.semana >= addDias(segunda, -7));

// ---------- recados ----------
export const lerRecados = (id) => N.ler(`recados?select=id,texto,criado_em,lido_em&paciente_id=eq.${encodeURIComponent(id)}&order=criado_em.desc&limit=5`);
export const mandarRecado = (id, texto) => N.inserir('recados', { paciente_id: id, texto });
export const apagarRecado = (rid) => N.apagar(`recados?id=eq.${rid}`);
export function marcasDaSemana(id) {
  const desde = addDias(hoje(), -6), nomes = new Map(M.consultasDe(id).flatMap((c) => M.pontosDe(c)).map((x) => [`d:${x.id}`.slice(0, 300), x.t]));
  return Object.entries(S.db.app?.marcas?.[id] || {}).map(([item, dias]) => ({ t: nomes.get(item) || (item.startsWith('r:') ? item[2].toUpperCase() + item.slice(3) : ''), n: dias.filter((d) => d >= desde).length })).filter((x) => x.t && x.n).sort((a, b) => b.n - a.n);
}

export function textoMarcas(id, ponto, desde = '') {
  const dias = (S.db.app?.marcas?.[id]?.[`d:${ponto.id}`.slice(0, 300)] || []).filter((d) => d >= desde);
  return dias.length ? `marcou em ${dias.length} ${dias.length === 1 ? 'dia' : 'dias'}, último ${br(dias.reduce((a, b) => (a > b ? a : b)))}` : '';
}
export function situacao(id) {
  const x = estado.pac[id] || {};
  const aberto = x.convite && new Date(x.convite) > new Date();
  const ate = x.convite && new Date(x.convite).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  if (x.entrou) return { t: aberto ? `Usando o app · convite novo aberto até ${ate}` : 'Usando o app', c: 'ok', tem: true };
  if (aberto) return { t: `Convite aberto até ${ate}, ainda não entrou`, c: 'warn', tem: true };
  if (x.convite) return { t: 'Convite venceu sem uso', c: 'bad', tem: true };
  return { t: 'Sem acesso ao app', c: 'q', tem: id in estado.pac };
}
