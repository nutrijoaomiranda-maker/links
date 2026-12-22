// Onde os dados moram.
// Modo "pasta": um arquivo dados.json numa pasta do computador (de preferência dentro do Google Drive ou OneDrive),
// com cópias diárias em backups/. Modo "teste": tudo fica só neste navegador (localStorage).
// Nada de dado de paciente vai para o GitHub. Para a internet só vai o que for enviado em "App do paciente" (js/appPaciente.js).
import { hoje } from './util.js';

export const S = { db: null, modo: null, dir: null, pasta: '', salvoEm: null, erro: null, pendente: false };
// Área de teste (sharksquad.com.br/consultorio-novo): guarda tudo separado do app oficial e nunca abre a pasta de verdade.
export const AREA_TESTE = /\/consultorio-novo\//.test(location.pathname);
const GAVETA = AREA_TESTE ? 'consultorio-novo' : 'consultorio';
const ouvintes = new Set();
export const aoMudarStatus = (fn) => ouvintes.add(fn);
const avisar = () => ouvintes.forEach((f) => f(S));

export const MSG_FEEDBACK = 'Oi, {nome}! Tudo bem? Como foi a sua semana? Me conta: o que deu certo, o que foi difícil e se teve alguma novidade. Se puder, manda também o peso ou a bioimpedância da semana. 💛';
export const MSG_RESGATE = 'Oi, {nome}! Tudo bem? Estava pensando em você e lembrei do nosso acompanhamento. Como você está? Se quiser retomar, me chama que a gente organiza um novo plano juntas. 💛';
export const MSG_COBRANCA = 'Oi, {nome}! Tudo bem? Passando para lembrar do pagamento do seu acompanhamento: {descricao}, {valor}. Qualquer dúvida é só me chamar. 💛';

export const MSG_CONVITE = 'Oi, {nome}! O seu app da Shark Squad está pronto. 💙\n\n1. Abra: {link}\n2. Confira o código {codigo} e crie uma senha só sua\n\nO código vale uma vez, por 7 dias. Depois você entra com o seu número de WhatsApp e a sua senha.';

export function vazio() {
  return {
    versao: 1,
    config: {
      msgFeedback: MSG_FEEDBACK, msgResgate: MSG_RESGATE, msgCobranca: MSG_COBRANCA, msgConvite: MSG_CONVITE, resgateDias: 30,
      planos: [
        { id: 'tri', nome: 'Trimestral', meses: 3, encontros: 3, valor: 840, regra30: true },
        { id: 'sem', nome: 'Semestral', meses: 6, encontros: 4, valor: 1400 },
        { id: 'anu', nome: 'Anual', meses: 12, encontros: 6, valor: 2500 }
      ],
      categorias: ['Positivo', 'Negativo', 'Geral', 'Dever de casa'],
      favoritos: [],
      nutriNome: 'João Miranda', nutriCrn: '22103660', nutriSite: 'sharksquad.com.br',
      roteiro: 'Objetivo e motivação|Histórico de peso e dietas anteriores|Doenças e diagnósticos|Medicamentos e suplementos|Exames recentes|Histórico familiar|Rotina: trabalho, horários, deslocamento|Quem cozinha e onde come|Sono|Atividade física|Intestino|Água|Álcool e tabaco|Fome, apetite e saciedade|Comportamento alimentar: beliscar, compulsão, emocional|Preferências e aversões|Alergias e intolerâncias|Ciclo menstrual|Recordatório de um dia comum'.split('|'),
      vegA: 'Abobrinha, acelga, agrião, aipo, alface, almeirão, aspargo, berinjela, brócolis, catalonha, chicória, cogumelos, couve, couve-flor, espinafre, jiló, maxixe, mostarda, palmito, pepino, pimentão, rabanete, repolho, rúcula, tomate',
      vegB: 'Abóbora, alcachofra, beterraba, cebola, cenoura, chuchu, couve-de-bruxelas, ervilha fresca, nabo, quiabo, vagem'
    },
    pacientes: [], consultas: [], pesagens: [], feedbacks: [], feedbackEnvios: {},
    prescricoes: [], meusAlimentos: [], minhasMedidas: {}, pagamentos: [], app: {}
  };
}

// Completa campos que faltarem (para arquivos de versões antigas).
function completar(d) {
  const v = vazio();
  for (const k of Object.keys(v)) if (d[k] == null) d[k] = v[k];
  for (const k of Object.keys(v.config)) if (d.config[k] == null) d.config[k] = v.config[k];
  return d;
}

// ---------- IndexedDB: guarda a "chave" da pasta escolhida ----------
function idb() {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(GAVETA, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
  });
}
async function kv(op, chave, valor) {
  const banco = await idb();
  return new Promise((ok, erro) => {
    const t = banco.transaction('kv', op === 'get' ? 'readonly' : 'readwrite').objectStore('kv');
    const r = op === 'get' ? t.get(chave) : op === 'del' ? t.delete(chave) : t.put(valor, chave);
    r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
  });
}

export const temPasta = () => !AREA_TESTE && 'showDirectoryPicker' in window;

// Retorna 'ok', 'permissao' (precisa de um clique para liberar a pasta) ou 'escolher'.
export async function iniciar() {
  if (localStorage.getItem(`${GAVETA}-modo`) === 'teste') { abrirTeste(); return 'ok'; }
  if (!temPasta()) return 'escolher';
  try {
    const h = await kv('get', 'pasta');
    if (!h) return 'escolher';
    S.dir = h; S.pasta = h.name;
    if ((await h.queryPermission({ mode: 'readwrite' })) === 'granted') { await abrirPasta(h); return 'ok'; }
    return 'permissao';
  } catch (e) { S.erro = String(e); return 'escolher'; }
}

export async function escolherPasta() {
  const h = await window.showDirectoryPicker({ id: 'consultorio', mode: 'readwrite' });
  await kv('put', 'pasta', h);
  localStorage.removeItem(`${GAVETA}-modo`);
  await abrirPasta(h);
}

export async function reconectar() {
  const h = S.dir || await kv('get', 'pasta');
  if ((await h.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('Permissão negada');
  await abrirPasta(h);
}

async function lerArquivo(dir, nome) {
  try { const f = await (await dir.getFileHandle(nome)).getFile(); return await f.text(); } catch { return null; }
}

async function abrirPasta(h) {
  S.dir = h; S.pasta = h.name; S.modo = 'pasta';
  const txt = await lerArquivo(h, 'dados.json');
  S.db = completar(txt ? JSON.parse(txt) : vazio());
  if (!txt) await escrever();
  await backupDiario(txt);
  avisar();
}

export function abrirTeste(dados) {
  S.modo = 'teste'; S.pasta = '';
  localStorage.setItem(`${GAVETA}-modo`, 'teste');
  if (dados) localStorage.setItem(`${GAVETA}-dados`, JSON.stringify(dados));
  const txt = localStorage.getItem(`${GAVETA}-dados`);
  S.db = completar(txt ? JSON.parse(txt) : vazio());
  avisar();
}

export function sairDoTeste() {
  localStorage.removeItem(`${GAVETA}-modo`);
  S.db = null; S.modo = null;
}

// Cópia do dia em backups/dados-AAAA-MM-DD.json. Guarda as 30 mais recentes.
async function backupDiario(txt) {
  if (S.modo !== 'pasta' || !txt) return;
  const b = await S.dir.getDirectoryHandle('backups', { create: true });
  const nome = `dados-${hoje()}.json`;
  if (await lerArquivo(b, nome) == null) {
    const w = await (await b.getFileHandle(nome, { create: true })).createWritable();
    await w.write(txt); await w.close();
  }
  const nomes = [];
  for await (const [n, e] of b.entries()) if (e.kind === 'file' && /^dados-\d{4}-\d\d-\d\d\.json$/.test(n)) nomes.push(n);
  nomes.sort().reverse();
  for (const n of nomes.slice(30)) await b.removeEntry(n);
  S.ultimoBackup = nomes[0] || nome;
}

async function escrever() {
  const txt = JSON.stringify(S.db);
  if (S.modo === 'teste') localStorage.setItem(`${GAVETA}-dados`, txt);
  else {
    const w = await (await S.dir.getFileHandle('dados.json', { create: true })).createWritable();
    await w.write(txt); await w.close();
  }
  S.salvoEm = new Date(); S.pendente = false; S.erro = null;
}

let timer = null;
// Chame sempre que mudar algo: salva sozinho meio segundo depois.
export function salvar() {
  S.pendente = true; avisar();
  clearTimeout(timer);
  timer = setTimeout(salvarAgora, 600);
}
export async function salvarAgora() {
  if (S.modo === 'vitrine') return;
  clearTimeout(timer);
  try { await escrever(); } catch (e) { S.erro = 'Não consegui salvar: ' + e.message; }
  avisar();
}

window.addEventListener('beforeunload', (e) => { if (S.pendente) { salvarAgora(); e.preventDefault(); e.returnValue = ''; } });

export function exportar() {
  const blob = new Blob([JSON.stringify(S.db, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `consultorio-copia-${hoje()}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function importar(arquivo) {
  const d = JSON.parse(await arquivo.text());
  if (!d || !Array.isArray(d.pacientes)) throw new Error('Esse arquivo não parece uma cópia do consultório.');
  S.db = completar(d);
  await salvarAgora();
}
