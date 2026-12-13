// Peças de tela: janela, aviso rápido, janelas de diálogo e cliques.
import { esc } from './util.js';

export const janela = (titulo, corpo, { dir = '', cls = '', id = '' } = {}) =>
  `<section class="win ${cls}" ${id ? `id="${id}"` : ''}><div class="bar"><span>${titulo}</span>${dir ? `<small>${dir}</small>` : ''}</div>${corpo}</section>`;

export const campo = (rotulo, input, cls = '') => `<label class="${cls}"><span class="lbl">${rotulo}</span>${input}</label>`;
export const inp = (nome, valor, attrs = '') => `<input class="field" name="${nome}" value="${esc(valor ?? '')}" ${attrs}>`;
export const sel = (nome, opcoes, valor, attrs = '') =>
  `<select class="field" name="${nome}" ${attrs}>${opcoes.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(valor) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;

export function toast(t) {
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  const el = document.createElement('div');
  el.className = 'toast win'; el.innerHTML = `<div class="pad note" style="padding:8px 14px">${esc(t)}</div>`;
  document.body.append(el); setTimeout(() => el.remove(), 2600);
}

// Liga cliques e digitação a um mapa de ações: data-a (clique), data-in (ao digitar), data-ch (ao mudar).
export function ligar(raiz, acoes) {
  raiz.onclick = (e) => { const el = e.target.closest('[data-a]'); if (el && raiz.contains(el) && acoes[el.dataset.a]) { e.preventDefault(); acoes[el.dataset.a](el, e); } };
  raiz.oninput = (e) => { const el = e.target.closest('[data-in]'); if (el && acoes[el.dataset.in]) acoes[el.dataset.in](el, e); };
  raiz.onchange = (e) => { const el = e.target.closest('[data-ch]'); if (el && acoes[el.dataset.ch]) acoes[el.dataset.ch](el, e); };
}

// Janela de diálogo. corpo() é chamado de novo a cada modal.render().
const caixa = () => document.getElementById('modal');
export const modal = {
  aberto: null,
  abrir(titulo, corpo, acoes = {}) {
    this.aberto = { titulo, corpo, acoes: { fechar: () => this.fechar(), ...acoes } };
    this.render();
    setTimeout(() => caixa().querySelector('[autofocus]')?.focus(), 30);
  },
  render() {
    const m = this.aberto; if (!m) return;
    const el = caixa();
    el.className = 'modal';
    el.innerHTML = `<div class="win" role="dialog" aria-modal="true"><div class="bar"><span>${m.titulo}</span><button class="btn x" data-a="fechar" aria-label="Fechar">x</button></div><div class="pad">${m.corpo()}</div></div>`;
    ligar(el, m.acoes);
    el.onmousedown = (e) => { if (e.target === el) this.fechar(); };
  },
  fechar() { this.aberto = null; const el = caixa(); el.className = ''; el.innerHTML = ''; }
};
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.aberto) modal.fechar(); });

// Lê os campos com name="" de um container como objeto de textos.
export const ler = (raiz) => Object.fromEntries([...raiz.querySelectorAll('[name]')].map((el) => [el.name, el.type === 'checkbox' ? el.checked : el.value]));
