// Base de alimentos: TACO (por 100 g) + Meus alimentos, com medidas caseiras.
import { S } from './store.js';

let taco = null, medidas = {};
export async function carregar() {
  if (taco) return;
  const [t, m] = await Promise.all([fetch('data/taco.json').then((r) => r.json()), fetch('data/medidas.json').then((r) => r.json())]);
  taco = new Map(t.itens.map(([id, nome, grupo, kcal, prot, carb, lip, fibra]) => [`taco:${id}`, { ref: `taco:${id}`, nome, grupo, kcal: kcal || 0, prot: prot || 0, carb: carb || 0, lip: lip || 0, fibra: fibra || 0, fonte: 'TACO' }]));
  medidas = m.medidas;
}
export const pronto = () => !!taco;

export function alimento(ref) {
  if (ref?.startsWith('meu:')) { const a = S.db.meusAlimentos.find((x) => x.ref === ref); return a && { ...a, fonte: 'Meus alimentos' }; }
  return taco?.get(ref);
}

// Medidas: as suas primeiro, depois as que vieram com o app, e sempre "g" (ou "ml").
export function medidasDe(ref) {
  const a = alimento(ref);
  const minhas = S.db.minhasMedidas[ref] || [];
  const base = ref?.startsWith('meu:') ? (a?.medidas || []) : (medidas[ref] || []);
  const vistos = new Set(); const out = [];
  for (const [nome, g] of [...minhas, ...base]) if (!vistos.has(nome)) { vistos.add(nome); out.push({ nome, g }); }
  out.push({ nome: a?.liquido ? 'ml' : 'g', g: 1 });
  out.push({ nome: 'à vontade', g: 0 });
  return out;
}

export const sem = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function buscar(q, n = 12) {
  const termos = sem(q).split(/\s+/).filter(Boolean);
  if (!termos.length) return [];
  const todos = [...S.db.meusAlimentos.map((a) => ({ ...a, fonte: 'Meus alimentos' })), ...(taco ? taco.values() : [])];
  const fav = new Set(S.db.config.favoritos);
  return todos.map((a) => {
    const nm = sem(a.nome);
    if (!termos.every((t) => nm.includes(t))) return null;
    let p = nm.startsWith(termos[0]) ? 0 : 1;
    if (a.ref.startsWith('meu:')) p -= 2; if (medidas[a.ref]) p -= 0.6; if (fav.has(a.ref)) p -= 1; if (/cozid|grelhad|assad|cru\b/.test(nm)) p -= 0.3;
    return { a, p: p + nm.length / 200 };
  }).filter(Boolean).sort((x, y) => x.p - y.p).slice(0, n).map((x) => x.a);
}

// Nutrientes de uma quantidade (gramas).
export function nutri(ref, g) {
  const a = alimento(ref); const f = (g || 0) / 100;
  if (!a) return { kcal: 0, prot: 0, carb: 0, lip: 0, fibra: 0 };
  return { kcal: a.kcal * f, prot: a.prot * f, carb: a.carb * f, lip: a.lip * f, fibra: a.fibra * f };
}

// Texto da quantidade: ½, 1 ½, 2 colheres de sopa.
const plural = (nome) => { let parar = false; return nome.split(' ').map((w) => {
  if (parar || /^(de|do|da|com|sem|\(.*)$/.test(w)) { parar = true; return w; }
  if (/ão$/.test(w)) return w.replace(/ão$/, 'ões'); if (/[rz]$/.test(w)) return w + 'es'; if (/l$/.test(w)) return w.replace(/l$/, 'is'); if (/[aeiouáéíóú]$/.test(w)) return w + 's'; return w;
}).join(' '); };
export function qtdTexto(qtd, medida) {
  if (medida.g === 0) return 'à vontade';
  if (medida.g === 1) return `${Math.round(qtd)} ${medida.nome}`;
  const int = Math.floor(qtd + 1e-9), meio = qtd - int >= 0.25 && qtd - int < 0.75;
  const arred = meio ? int : Math.round(qtd);
  const n = meio ? (int ? `${int} ½` : '½') : String(arred);
  return `${n} ${qtd > 1 ? plural(medida.nome) : medida.nome}`;
}
export const passo = (medida) => (medida.g === 1 ? 10 : 0.5);

// Equivalente em calorias, arredondado para meia medida (ou 5 g).
export function equivalente(kcal, ref) {
  const a = alimento(ref); const m = medidasDe(ref)[0];
  if (!a || !(a.kcal > 0)) return { medida: m, qtd: m.g === 1 ? 100 : 1 };
  const g = (kcal / a.kcal) * 100;
  const qtd = m.g === 1 ? Math.max(5, Math.round(g / 5) * 5) : Math.max(0.5, Math.round((g / m.g) * 2) / 2);
  return { medida: m, qtd };
}
