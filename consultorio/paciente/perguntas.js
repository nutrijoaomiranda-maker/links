// Perguntas do check-in da semana, usadas pelo app do paciente e pelo app do consultório.
// Vieram do "Check-in quinzenal" do shark-squad-checkin. k = nome guardado no banco: não mude depois de usar.
// nota: de/até com as pontas; uma: escolhe uma; varias: marca mais de uma; vezes: 0 a 7 ou mais; texto: escreve.
export const SECOES = [
  ['Sua semana', [
    { k: 'semana', t: 'A semana foi…', tipo: 'uma', o: ['Rotina normal', 'Agitada', 'Difícil', 'Especial'] }]],
  ['Alimentação', [
    { k: 'adesao', t: 'Adesão ao plano alimentar', tipo: 'nota', de: 0, ate: 10, pontas: ['nenhuma', 'perfeita'] },
    { k: 'saidas', t: 'Quantas vezes saiu do plano?', tipo: 'vezes' },
    { k: 'momento', t: 'Em qual momento saiu do plano?', tipo: 'varias', o: ['Final de semana', 'Eventos sociais', 'Estresse', 'À noite', 'No trabalho', 'Em viagem', 'Tédio', 'Não se aplica'], so: 'Não se aplica' },
    { k: 'refeicao', t: 'Refeição mais difícil de manter', tipo: 'uma', livre: true, o: ['Café da manhã', 'Lanche da manhã', 'Almoço', 'Lanche da tarde', 'Jantar', 'Ceia', 'Nenhuma'] }]],
  ['Treino', [
    { k: 'treinos', t: 'Quantas vezes treinou?', tipo: 'vezes' },
    { k: 'falta', t: 'Motivo de faltar ao treino', tipo: 'varias', o: ['Falta de tempo', 'Cansaço', 'Dor ou lesão', 'Desmotivação', 'Trabalho', 'Doença', 'Não faltei'], so: 'Não faltei' }]],
  ['Sono e energia', [
    { k: 'sono', t: 'Como foi seu sono?', tipo: 'uma', o: ['Ótimo', 'Bom', 'Regular', 'Ruim'] },
    { k: 'energia', t: 'Disposição e energia geral', tipo: 'nota', de: 1, ate: 10, pontas: ['sem energia', 'ótima'] }]],
  ['Estresse e gatilhos', [
    { k: 'estresse', t: 'Nível de estresse', tipo: 'nota', de: 1, ate: 10, pontas: ['baixo', 'muito alto'] },
    { k: 'trilho', t: 'O que te tirou do trilho?', tipo: 'varias', o: ['Trabalho', 'Família', 'Finanças', 'Relacionamento', 'Saúde', 'Ansiedade', 'Nada'], so: 'Nada' }]],
  ['Percepção', [
    { k: 'funcionou', t: 'O que funcionou bem?', tipo: 'texto', dica: 'Conte o que deu certo, mesmo que pequeno…' },
    { k: 'contar', t: 'Quer me contar algo antes da consulta?', tipo: 'texto', dica: 'Esse espaço é seu…' },
    { k: 'motivacao', t: 'Como está sua motivação hoje?', tipo: 'nota', de: 0, ate: 10, pontas: ['nenhuma', 'muita'] }]]
];
export const PERGUNTAS = SECOES.flatMap(([, ps]) => ps);
export const precisa = (q) => q.tipo !== 'texto' && q.tipo !== 'varias' && !q.livre;
export const vazia = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
// Resposta em texto, do jeito que aparece nas telas.
export const legivel = (q, v) => (vazia(v) ? '' : q.tipo === 'nota' ? `${v}/10` : q.tipo === 'vezes' ? (v >= 7 ? '7 ou mais' : String(v)) : Array.isArray(v) ? v.join(', ') : String(v));
