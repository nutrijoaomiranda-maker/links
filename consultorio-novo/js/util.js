// Utilidades gerais: texto seguro, datas, números e agenda de encontros.

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Datas sempre como 'AAAA-MM-DD' (data local, nunca UTC).
export const hoje = () => { const d = new Date(); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const toUTC = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const fromUTC = (t) => { const d = new Date(t); return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); };
export const DAY = 864e5;
export const addDias = (s, n) => fromUTC(toUTC(s) + n * DAY);
export const difDias = (a, b) => Math.round((toUTC(b) - toUTC(a)) / DAY);
export const semana = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const diaSemana = (s) => new Date(toUTC(s)).getUTCDay();
export const br = (s, ano) => { if (!s) return '—'; const [y, m, d] = s.split('-'); return ano ? `${d}/${m}/${y}` : `${d}/${m}`; };
export const brSem = (s) => s ? `${br(s, true)} (${semana[diaSemana(s)]})` : '—';
export const segundaDaSemana = (s) => { const w = diaSemana(s); return addDias(s, w === 0 ? -6 : 1 - w); };

// Números no formato brasileiro.
export const num = (v) => { if (v === '' || v == null) return NaN; return parseFloat(String(v).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); };
export const fmt = (n, d = 1) => Number.isFinite(n) ? n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
export const brl = (v) => Number.isFinite(v) ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: v % 1 ? 2 : 0 }) : '—';
export const idade = (nasc) => { if (!nasc) return null; const [y, m, d] = nasc.split('-').map(Number); const t = new Date(); let a = t.getFullYear() - y; if (t.getMonth() + 1 < m || (t.getMonth() + 1 === m && t.getDate() < d)) a--; return a; };

// Agenda do pacote. Trimestral: de 30 em 30 dias. Os outros: dia 1 e último dia, o resto bem dividido.
// Sábado e domingo passam para o dia útil mais perto (o último nunca passa do fim).
export function agendaPacote(inicio, meses, encontros, regra30) {
  const [y, m, d] = inicio.split('-').map(Number);
  const fim = fromUTC(Date.UTC(y, m - 1 + meses, d) - DAY);
  const total = difDias(inicio, fim);
  const dias = Array.from({ length: encontros }, (_, i) => regra30 ? i * 30 : (encontros > 1 ? Math.round(i * total / (encontros - 1)) : 0));
  const datas = dias.map((x, i) => {
    let s = addDias(inicio, x); const w = diaSemana(s); const ult = i === dias.length - 1 && !regra30;
    if (w === 6) s = addDias(s, -1); else if (w === 0) s = addDias(s, ult ? -2 : 1);
    return s;
  });
  return { fim, datas };
}

export const PLANOS = [
  { id: 'tri', nome: 'Trimestral', meses: 3, encontros: 3, valor: 840, regra30: true },
  { id: 'sem', nome: 'Semestral', meses: 6, encontros: 4, valor: 1400 },
  { id: 'anu', nome: 'Anual', meses: 12, encontros: 6, valor: 2500 },
  { id: 'per', nome: 'Personalizado', meses: 5, encontros: 3, valor: 0 }
];

export const telLink = (tel, texto) => { let n = String(tel || '').replace(/\D/g, ''); if (n && !n.startsWith('55')) n = '55' + n; return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`; };

export const addMeses = (s, n) => { const [y, m, d] = s.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + n, 1)); const ult = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, Math.min(d, ult)); };
