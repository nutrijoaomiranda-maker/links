// Regras do consultório: pacientes, agenda, consultas, pesagens, pagamentos.
import { S } from './store.js';
import { uid, idade, hoje, addDias, difDias, br, semana, diaSemana, segundaDaSemana, brl } from './util.js';

export const db = () => S.db;
export const paciente = (id) => S.db.pacientes.find((p) => p.id === id);
export const ativos = () => S.db.pacientes.filter((p) => p.ativo).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
export const primeiroNome = (p) => p.apelido || (p.nome || '').split(' ')[0];

export const pesagensDe = (id) => S.db.pesagens.filter((x) => x.pacienteId === id).sort((a, b) => a.data.localeCompare(b.data));
export const ultimaPesagem = (id) => pesagensDe(id).at(-1);
export const consultasDe = (id) => S.db.consultas.filter((c) => c.pacienteId === id).sort((a, b) => a.data.localeCompare(b.data));
export const concluidas = (id) => consultasDe(id).filter((c) => c.concluida);
export const feedbacksDe = (id) => S.db.feedbacks.filter((f) => f.pacienteId === id).sort((a, b) => b.data.localeCompare(a.data));
export const pagamentosDe = (id) => S.db.pagamentos.filter((f) => f.pacienteId === id);

// Encontros do pacote atual.
export const agenda = (p) => p.pacote?.agenda || [];
export const proximo = (p) => { const a = agenda(p); const i = a.findIndex((x) => !x.feita); return i < 0 ? null : { ...a[i], i, n: a.length }; };
export function consultaXdeN(p) {
  const a = agenda(p); if (!a.length) return '—';
  const feitas = a.filter((x) => x.feita).length;
  return feitas === a.length ? `${a.length} de ${a.length} · fim` : `${feitas + 1} de ${a.length}`;
}
export function textoProximo(p) {
  const x = proximo(p); if (!x) return { t: 'pacote concluído', i: true };
  const d = `${semana[diaSemana(x.data)]} ${br(x.data)}`;
  const extra = x.i === 0 ? ', 1º encontro' : x.i === x.n - 1 ? ', última do pacote' : '';
  if (x.hora) return { t: `${d} às ${x.hora}${extra}`, i: false, semana: emEstaSemana(x.data) };
  // Sem hora marcada: mostra a janela de retorno.
  return { t: `entre ${br(addDias(x.data, -3))} e ${br(addDias(x.data, 3))}${extra}`, i: true, semana: emEstaSemana(x.data) };
}
export const emEstaSemana = (d) => { const s = segundaDaSemana(hoje()); return d >= s && d <= addDias(s, 6); };

// Situação do pagamento de um paciente (pacote atual).
export function situacaoPagamento(p) {
  const ps = pagamentosDe(p.id).filter((x) => x.pacoteId === p.pacote?.id);
  if (!ps.length) return { t: '—', c: '' };
  const pagos = ps.filter((x) => x.pagoEm).length;
  const atrasado = ps.some((x) => !x.pagoEm && x.vencimento < hoje());
  if (pagos === ps.length) return { t: ps.length > 1 ? `Pago (${ps.length}x)` : 'Pago', c: 'ok' };
  if (atrasado) return { t: pagos ? `${pagos} de ${ps.length} parcelas · atrasado` : 'Atrasado', c: 'bad' };
  if (!pagos) return { t: 'Pendente', c: 'bad' };
  return { t: `${pagos} de ${ps.length} parcelas`, c: '' };
}

// Último feedback recebido.
export function textoFeedback(p) {
  const f = feedbacksDe(p.id)[0];
  if (!f) return { t: 'nenhum ainda', c: 'bad' };
  const d = difDias(f.data, hoje());
  return { t: d > 10 ? `${br(f.data)}, há ${d} dias` : br(f.data), c: d > 10 ? 'bad' : '' };
}

// Para resgatar: pacote acabou ou passou muito tempo sem consulta.
export function paraResgatar() {
  const lim = S.db.config.resgateDias || 30;
  const out = [];
  for (const p of S.db.pacientes) {
    if (p.resgateIgnorado) continue;
    const a = agenda(p); const x = proximo(p);
    const ult = concluidas(p.id).at(-1)?.data;
    if (!x && a.length) {
      const fim = p.pacote.fim || a.at(-1).data; const d = difDias(fim, hoje());
      if (d >= lim) out.push({ p, motivo: `pacote terminou há ${d} dias` });
    } else if (x && p.ativo && x.data < hoje() && difDias(x.data, hoje()) >= lim) {
      out.push({ p, motivo: `passou da data de retorno há ${difDias(x.data, hoje())} dias` });
    } else if (!p.ativo && ult && difDias(ult, hoje()) >= lim) {
      out.push({ p, motivo: `última consulta há ${difDias(ult, hoje())} dias` });
    }
  }
  return out;
}

export const msg = (modelo, p, extra = {}) => Object.entries({ nome: primeiroNome(p), ...extra }).reduce((t, [k, v]) => t.replaceAll(`{${k}}`, v), modelo);
export const descPagamento = (x) => `${x.descricao} ${brl(x.valor)}`;

// Divide as anotações em ganchos: travessão, hífen solto ou quebra de linha.
export const ganchos = (txt) => String(txt || '').split(/\n|\s[—–-]\s|^[—–-]\s*/m).map((x) => x.replace(/^[\s—–\-•]+/, '').trim()).filter(Boolean);

// Bioimpedância: campos e rótulos.
export const BIO = [
  ['gord', '% gordura', '%'], ['mGord', 'Massa de gordura', 'kg'], ['musc', '% massa muscular', '%'], ['mMusc', 'Massa muscular', 'kg'],
  ['mLivre', 'Massa livre de gordura', 'kg'], ['osso', 'Peso ósseo', 'kg'], ['visc', 'Gordura visceral', ''], ['agua', 'Água corporal', '%'], ['idadeMet', 'Idade metabólica', 'anos']
];
// bracoD/bracoE e coxaD/coxaE mantêm a chave antiga para não perder medidas já salvas.
export const CIRC = [['cintura', 'Cintura'], ['abdomen', 'Abdômen'], ['quadril', 'Quadril'], ['torax', 'Tórax'], ['bracoD', 'Braço relaxado D'], ['bracoE', 'Braço relaxado E'], ['bracoContD', 'Braço contraído D'], ['bracoContE', 'Braço contraído E'], ['coxaD', 'Coxa medial D'], ['coxaE', 'Coxa medial E'], ['pant', 'Panturrilha']];
export const DOBRAS = [['triceps', 'Tríceps'], ['biceps', 'Bíceps'], ['subesc', 'Subescapular'], ['suprail', 'Suprailíaca'], ['abd', 'Abdominal'], ['coxa', 'Coxa'], ['peit', 'Peitoral'], ['axilar', 'Axilar média']];
export const imc = (peso, alt) => (peso > 0 && alt > 0 ? peso / ((alt / 100) ** 2) : NaN);

// Classificação do IMC. Adultos (20 a 59 anos): OMS. A partir de 60: pontos de corte do Ministério da Saúde (SISVAN).
// Menores de 20 e gestantes usam curvas próprias, então ficam sem classificação. Sem data de nascimento, vale a de adulto.
// Usa o IMC com uma casa, o mesmo número que aparece na tela.
export function classeImc(valor, p, data = hoje()) {
  if (!Number.isFinite(valor) || p.condicao === 'gest') return '';
  const v = Math.round(valor * 10) / 10;
  const anos = p.nasc ? Number(data.slice(0, 4)) - Number(p.nasc.slice(0, 4)) - (data.slice(5) < p.nasc.slice(5) ? 1 : 0) : null;
  if (anos != null && anos < 20) return '';
  if (anos != null && anos >= 60) return v <= 22 ? 'Baixo peso' : v < 27 ? 'Peso adequado' : 'Sobrepeso';
  return v < 18.5 ? 'Baixo peso' : v < 25 ? 'Peso adequado' : v < 30 ? 'Sobrepeso' : v < 35 ? 'Obesidade grau I' : v < 40 ? 'Obesidade grau II' : 'Obesidade grau III';
}

// Planejamentos de uma prescrição (ex.: dia sem treino, dia de treino). Converte o formato antigo (um plano só).
export function planosDe(rx) {
  if (!rx) return [];
  if (!rx.planos) {
    rx.planos = [{ id: uid(), nome: 'Plano principal', metaKcal: rx.metaKcal || 0, obsGeral: rx.obsGeral || '', refeicoes: rx.refeicoes || [] }];
    delete rx.refeicoes; delete rx.metaKcal; delete rx.obsGeral;
  }
  return rx.planos;
}

// TMB (taxa metabólica basal). Usa a última pesagem (peso, altura, massa livre de gordura), o gênero e a idade.
export function tmb(p) {
  const u = ultimaPesagem(p.id); const w = u?.peso, h = u?.altura || p.altura, a = idade(p.nasc);
  const falta = [!(w > 0) && 'peso', !(h > 0) && 'altura', a == null && 'data de nascimento', !['F', 'M'].includes(p.genero) && 'gênero F ou M'].filter(Boolean);
  const out = { falta, formulas: [] };
  if (!(w > 0)) return out;
  if (h > 0 && a != null && ['F', 'M'].includes(p.genero)) {
    const m = p.genero === 'M';
    out.formulas.push(['Mifflin-St Jeor', 10 * w + 6.25 * h - 5 * a + (m ? 5 : -161)]);
    out.formulas.push(['Harris-Benedict (revisada)', m ? 88.362 + 13.397 * w + 4.799 * h - 5.677 * a : 447.593 + 9.247 * w + 3.098 * h - 4.33 * a]);
  }
  const mlg = u?.bio?.mLivre;
  if (mlg > 0) out.formulas.push(['Katch-McArdle (massa livre de gordura)', 370 + 21.6 * mlg]);
  return out;
}

// Pontos importantes de uma consulta, montados à mão. Consultas antigas: vêm das linhas do bloco de notas.
export const CATS = ['Positivo', 'Negativo', 'Geral', 'Dever de casa'];
export function pontosDe(c) {
  if (!c) return [];
  if (Array.isArray(c.pontos)) return c.pontos.filter((x) => x.t?.trim());
  return ganchos(c.notas).filter((t) => !c.ganchos?.[t]?.oculto).map((t) => ({ id: t, t, ...(c.ganchos?.[t] || {}) }));
}
