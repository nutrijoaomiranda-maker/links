// Pacientes de exemplo, só para conhecer o app no modo teste. Datas relativas a hoje.
import { vazio } from './store.js';
import { hoje, addDias, addMeses, agendaPacote, segundaDaSemana } from './util.js';

export function exemplo() {
  const d = vazio(); const h = hoje(); const D = (n) => addDias(h, n);
  const pac = (id, nome, plano, ini, extra = {}) => {
    const pl = d.config.planos.find((x) => x.id === plano);
    const { fim, datas } = agendaPacote(ini, pl.meses, pl.encontros, pl.regra30);
    const p = { id, nome, apelido: '', genero: 'F', nasc: '1992-05-10', cpf: '', tel: `3199999000${d.pacientes.length}`, email: '', condicao: 'nao', tags: [], objetivo: 'reduzir gordura', altura: 165, ativo: true, criadoEm: ini,
      pacote: { id: 'pk-' + id, tipo: pl.id, nome: pl.nome, meses: pl.meses, encontros: pl.encontros, valor: pl.valor, inicio: ini, fim, forma: 'pix', parcelas: 1, agenda: datas.map((x, i) => ({ data: x, hora: '', feita: i === 0 && x < h })) }, ...extra };
    d.pacientes.push(p); return p;
  };
  const ana = pac('ana', 'Ana Souza', 'tri', D(-30), { apelido: 'Ana', nasc: '1992-03-02' });
  ana.pacote.agenda[1].hora = '18:00'; ana.pacote.agenda[1].data = h;
  const bruno = pac('bruno', 'Bruno Lima', 'sem', D(-55), { genero: 'M', objetivo: 'ganhar massa', altura: 178 });
  bruno.pacote.forma = 'cartao'; bruno.pacote.parcelas = 6;
  const carla = pac('carla', 'Carla Mendes', 'tri', D(2), { objetivo: 'melhorar a energia' });
  carla.pacote.agenda[0].hora = '09:00';
  const igor = pac('igor', 'Igor Batista', 'tri', D(-130), { genero: 'M' });
  igor.ativo = false; igor.pacote.agenda.forEach((x) => (x.feita = true));

  d.consultas.push({ id: 'c1', pacienteId: 'ana', data: D(-30), concluida: true, encontro: 0, deverStatus: {}, sente: {},
    notas: 'Fim de semana desanda: pizza e vinho no sábado à noite — dorme por volta de 1h, combinou desligar o celular às 23h — começou musculação 3x por semana — belisca à tarde quando o trabalho aperta\nLanche da tarde com proteína\nPlanejar o jantar de sábado',
    ganchos: { 'Fim de semana desanda: pizza e vinho no sábado à noite': { cat: 'Negativo', star: true }, 'dorme por volta de 1h, combinou desligar o celular às 23h': { cat: 'Geral', star: true }, 'começou musculação 3x por semana': { cat: 'Positivo', star: true, eye: true }, 'belisca à tarde quando o trabalho aperta': { cat: 'Negativo', star: true }, 'Lanche da tarde com proteína': { cat: 'Dever de casa', eye: true }, 'Planejar o jantar de sábado': { cat: 'Dever de casa', eye: true } } });
  d.consultas.push({ id: 'c2', pacienteId: 'bruno', data: D(-55), concluida: true, encontro: 0, deverStatus: {}, sente: {}, notas: 'Treina 5x — come pouco no café — Café da manhã com ovos', ganchos: { 'Café da manhã com ovos': { cat: 'Dever de casa' }, 'come pouco no café': { star: true } } });
  d.consultas.push({ id: 'c3', pacienteId: 'igor', data: D(-75), concluida: true, notas: 'Última do pacote', ganchos: {} });

  const pes = (pid, n, peso, bio, origem = 'paciente') => d.pesagens.push({ id: `p-${pid}-${n}`, pacienteId: pid, data: D(n), origem, peso, altura: null, bio, circ: {}, dobras: {}, obs: '', pdf: true });
  pes('ana', -60, 71.0, { gord: 31.0, mMusc: 26.1, agua: 51.2 }, 'consulta');
  pes('ana', -30, 70.2, { gord: 30.3, mMusc: 26.4, agua: 51.6 }, 'consulta');
  pes('ana', -18, 69.6, {}); pes('ana', -4, 68.9, { gord: 29.4, mMusc: 26.7, agua: 51.9 });
  { const c = { '-60': { cintura: 78, abdomen: 84, quadril: 102, bracoD: 28.5, bracoE: 28, bracoContD: 30, bracoContE: 29.5, coxaD: 56, coxaE: 55.5 }, '-30': { cintura: 76.5, abdomen: 82, quadril: 101, bracoD: 28.5, bracoE: 28.2, bracoContD: 30.4, bracoContE: 30, coxaD: 55.5, coxaE: 55 }, '-4': { cintura: 75, abdomen: 80.5, quadril: 100, bracoD: 28.8, bracoE: 28.4, bracoContD: 30.9, bracoContE: 30.5, coxaD: 55, coxaE: 54.6 } };
    for (const x of d.pesagens) if (x.pacienteId === 'ana') { const n = Object.keys(c).find((k) => x.data === D(+k)); if (n) x.circ = c[n]; } }
  pes('bruno', -55, 72.0, { gord: 18.0, mMusc: 33.0 }, 'consulta'); pes('bruno', -10, 73.1, { gord: 17.6, mMusc: 33.8 });
  pes('carla', 0, 64.0, {}, 'consulta');

  const fb = (pid, n, texto, pontos) => d.feedbacks.push({ id: `f-${pid}${n}`, pacienteId: pid, data: D(n), texto, pontos });
  fb('ana', -25, 'Semana boa! Treinei 4x e senti mais disposição.', ['Treinei 4x e senti mais disposição.']);
  fb('ana', -11, 'Semana corrida, comi fora 3 vezes.', ['Semana corrida, comi fora 3 vezes.']);
  fb('ana', -4, 'Oi! A semana foi boa, consegui jantar cedo.\nSábado escapou no churrasco.\nAinda sinto muita fome no fim da tarde.', ['Sábado escapou no churrasco.', 'Ainda sinto muita fome no fim da tarde.']);
  fb('bruno', -12, 'Tudo certo, treinando firme.', []);
  d.feedbackEnvios[segundaDaSemana(h)] = { ana: { enviado: true } };

  const pg = (pid, desc, valor, forma, venc, pago) => d.pagamentos.push({ id: `g-${pid}-${venc}`, pacienteId: pid, pacoteId: 'pk-' + pid, descricao: desc, valor, forma, vencimento: venc, pagoEm: pago, criadoEm: venc });
  pg('ana', 'Trimestral', 840, 'pix', D(-30), D(-30));
  for (let k = 0; k < 6; k++) { const v = addMeses(D(-55), k); pg('bruno', `Semestral · parcela ${k + 1}/6`, 233.33, 'cartao', v, v <= h ? v : null); }
  d.pagamentos.at(-5).pagoEm = null; // uma parcela atrasada
  pg('carla', 'Trimestral', 840, 'pix', D(2), null); d.pagamentos.at(-1).criadoEm = h;
  pg('igor', 'Trimestral', 840, 'pix', D(-130), D(-130));

  const it = (ref, nome, g, qtd, subs = []) => ({ id: ref + Math.random().toString(36).slice(2, 6), ref, medida: { nome, g }, qtd, subs });
  d.prescricoes.push({ id: 'rx1', pacienteId: 'ana', data: D(-30), criadoEm: 1, metaKcal: 1600, obsGeral: 'Beber 2,5 L de água por dia.', refeicoes: [
    { id: 'r1', hora: '07:00', nome: 'Café da manhã', obs: '', opAtiva: 0, opcoes: [{ itens: [it('taco:53', 'unidade', 50, 1, [{ ref: 'taco:7', medida: { nome: 'colher de sopa', g: 15 }, qtd: 2 }]), it('taco:488', 'unidade', 50, 2), it('taco:457', 'copo americano', 190, 1)] }] },
    { id: 'r2', hora: '12:30', nome: 'Almoço', obs: 'Salada à vontade.', opAtiva: 0, opcoes: [{ itens: [it('taco:3', 'colher de servir', 45, 3), it('taco:567', 'concha média', 86, 1), it('taco:410', 'filé médio', 100, 1.5), it('taco:260', 'colher de sopa', 8, 1)] }] },
    { id: 'r3', hora: '16:00', nome: 'Lanche da tarde', obs: '', opAtiva: 0, opcoes: [{ itens: [] }] }
  ] });
  // Segundo planejamento da Ana: dia de musculação, com pré-treino.
  const rx = d.prescricoes.at(-1);
  rx.planos = [{ id: 'pl1', nome: 'Dia sem treino', metaKcal: rx.metaKcal, obsGeral: rx.obsGeral, refeicoes: rx.refeicoes }, { id: 'pl2', nome: 'Dia de musculação', metaKcal: 1800, obsGeral: rx.obsGeral, refeicoes: [
    ...JSON.parse(JSON.stringify(rx.refeicoes.slice(0, 2))).map((r) => ({ ...r, id: r.id + 'b' })),
    { id: 'r4', hora: '17:30', nome: 'Pré-treino', obs: '30 a 60 min antes do treino.', opAtiva: 0, opcoes: [{ itens: [it('taco:53', 'unidade', 50, 1), it('taco:182', 'unidade', 40, 1)] }] }
  ] }];
  delete rx.refeicoes; delete rx.metaKcal; delete rx.obsGeral;
  return d;
}
