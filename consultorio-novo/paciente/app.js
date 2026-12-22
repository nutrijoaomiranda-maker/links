// App do paciente: entra com o convite, vê o que o nutricionista liberou e marca o dever de casa.
import { criarNuvem, configurado, emailDoNumero } from './nuvem.js';

const N = criarNuvem('shark-paciente');
const ACEITE = '2026-12-v1'; // versão do texto de autorização; mude se o texto mudar
const app = document.getElementById('app');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dataIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoje = () => dataIso(new Date());
const meioDia = (s) => new Date(`${s}T12:00:00`);
const br = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const fmt = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const inicioDaSemana = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dataIso(d); };
const diaLongo = (s) => { const t = meioDia(s).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1); };

let est = { tela: 'hoje', plano: 0, eu: null, d: null, em: null, marcas: new Set(), dia: hoje() };
const chaveMarca = (item, dia) => `${dia}|${item}`;
const ocupados = new Set();

let relogio;
function avisar(t) { const el = document.getElementById('aviso'); el.textContent = t; clearTimeout(relogio); relogio = setTimeout(() => (el.textContent = ''), 4000); }

// ---------- entrada ----------
const senha = (nova) => `<label for="senha">${nova ? 'Crie uma senha só sua' : 'Senha'}</label><div class="ver"><input id="senha" name="senha" type="password" autocomplete="${nova ? 'new-password' : 'current-password'}" ${nova ? 'minlength="8" aria-describedby="dica"' : ''} required><button type="button" id="ver" aria-pressed="false">Mostrar</button></div>${nova ? '<span class="q" id="dica">Use 8 ou mais caracteres.</span>' : ''}`;

function telaEntrar(primeira, codigo = '') {
  avisar('');
  app.innerHTML = `<main class="entrada"><img src="logo.svg" alt="Shark Squad">
    <h1>${primeira ? 'Primeiro acesso' : 'Entrar'}</h1>
    <p>${primeira ? 'Use o código que o seu nutricionista mandou no WhatsApp. Ele vale uma vez só.' : 'Use o seu número de WhatsApp e a senha que você criou.'}</p>
    <form novalidate>
      ${primeira ? `<label>Código do convite<input name="codigo" class="codigo" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(codigo)}" required></label>`
        : '<label>WhatsApp com DDD<input name="tel" type="tel" inputmode="tel" autocomplete="username" placeholder="(31) 99999-9999" required></label>'}
      <div style="display:flex;flex-direction:column;gap:6px">${senha(primeira)}</div>
      ${primeira ? '<label class="aceite"><input type="checkbox" name="aceite"><span>Autorizo guardar e usar meus dados de saúde neste app (peso, medidas, plano alimentar e o que eu marcar) para o meu acompanhamento nutricional. Posso pedir para apagar tudo quando quiser.</span></label>' : ''}
      <p class="erro" role="alert"></p>
      <button class="forte">${primeira ? 'Criar senha e entrar' : 'Entrar'}</button>
    </form>
    <button class="link" id="troca">${primeira ? 'Já tenho senha' : 'Tenho um código de convite'}</button>
    <p class="q" style="color:#B8C4D6">Esqueceu a senha? Peça um convite novo ao seu nutricionista.</p></main>`;
  const f = app.querySelector('form'), erro = f.querySelector('.erro'), bt = f.querySelector('.forte');
  app.querySelector('#troca').onclick = () => telaEntrar(!primeira);
  const olho = f.querySelector('#ver');
  olho.onclick = () => { const on = f.senha.type === 'password'; f.senha.type = on ? 'text' : 'password'; olho.textContent = on ? 'Esconder' : 'Mostrar'; olho.setAttribute('aria-pressed', on); };
  f.onsubmit = async (e) => {
    e.preventDefault(); erro.textContent = '';
    const falha = (t) => { erro.textContent = t; };
    if (primeira) {
      if (f.codigo.value.replace(/[^a-z0-9]/gi, '').length !== 8) return falha('O código tem 8 letras e números, como K7QM-4P2X.');
      if (f.senha.value.length < 8) return falha('A senha precisa ter 8 ou mais caracteres.');
      if (new TextEncoder().encode(f.senha.value).length > 72) return falha('A senha ficou longa demais. Use até 72 caracteres.');
      if (!f.aceite.checked) return falha('Marque a autorização para continuar.');
    } else if (!emailDoNumero(f.tel.value)) return falha('Confira o número, com o DDD.');
    else if (!f.senha.value) return falha('Digite a sua senha.');
    bt.disabled = true; const rotulo = bt.textContent; bt.textContent = 'Aguarde…';
    try {
      if (primeira) {
        const c = await N.funcaoAberta('preparar_convite', { p_codigo: f.codigo.value });
        if (!c.ok) return falha(c.motivo === 'espere' ? 'Muitas tentativas agora. Espere uma hora e tente de novo.' : 'Este código não vale mais ou foi digitado errado. Confira a mensagem ou peça outro.');
        await N.criarConta(c.email, f.senha.value, { codigo: f.codigo.value, aceite: ACEITE });
      } else await N.entrar(emailDoNumero(f.tel.value), f.senha.value);
      history.replaceState(null, '', location.pathname);
      est.tela = 'hoje'; await carregar(true);
    } catch (x) {
      falha(x.codigo === 'invalid_credentials' ? 'Número ou senha não conferem.' : x.codigo === 'weak_password' ? 'Essa senha é fácil demais. Escolha outra.' : x.status === 429 ? 'Muitas tentativas. Espere alguns minutos.' : x.status === 0 && !x.codigo ? x.message : 'Não consegui entrar agora. Tente de novo ou fale com o seu nutricionista.');
    } finally { bt.disabled = false; bt.textContent = rotulo; }
  };
}

// ---------- dados ----------
async function carregar(primeira) {
  try {
    const desde = inicioDaSemana();
    const [eu, lib, ms] = await Promise.all([N.ler('pacientes?select=id,nome'), N.ler('liberado?select=dados,enviado_em'), N.lerTudo(`marcas?select=item,dia&dia=gte.${desde}&order=dia,item`)]);
    if (!eu.length) { await N.sair(); telaEntrar(true); avisar('Este acesso foi encerrado. Peça um convite novo ao seu nutricionista.'); return; }
    Object.assign(est, { eu: eu[0], d: lib[0]?.dados || null, em: lib[0]?.enviado_em || null, dia: hoje(), marcas: new Set(ms.map((m) => chaveMarca(m.item, m.dia))) });
    if (est.plano >= (est.d?.planos?.length || 0)) est.plano = 0;
    desenhar();
  } catch (e) {
    if (e.status === 401) { telaEntrar(false); avisar(e.message); }
    else if (primeira || !est.eu) { app.innerHTML = `<div class="corpo"><div class="vazio">${esc(e.status ? 'Não consegui buscar os seus dados agora.' : e.message)}</div><button class="forte" id="denovo">Tentar de novo</button></div>`; app.querySelector('#denovo').onclick = () => carregar(true); }
  }
}

async function marcar(item) {
  const dia = est.dia = hoje(), k = chaveMarca(item, dia);
  if (ocupados.has(k)) return; ocupados.add(k);
  const tinha = est.marcas.has(k);
  tinha ? est.marcas.delete(k) : est.marcas.add(k); desenhar();
  try {
    if (tinha) await N.apagar(`marcas?paciente_id=eq.${encodeURIComponent(est.eu.id)}&item=eq.${encodeURIComponent(item)}&dia=eq.${dia}`);
    else await N.inserir('marcas', { paciente_id: est.eu.id, item, dia });
  } catch (e) {
    if (e.status !== 409) { // 409: já estava marcado (outro aparelho)
      tinha ? est.marcas.add(k) : est.marcas.delete(k);
      if (e.status === 401) { telaEntrar(false); avisar(e.message); return; }
      desenhar(); avisar(e.status === 403 ? 'O seu nutricionista mudou esta lista. Atualizando…' : `Não salvou. ${e.status ? 'Tente de novo.' : e.message}`);
      if (e.status === 403) carregar();
    }
  } finally { ocupados.delete(k); }
}

// ---------- telas ----------
const CERTO = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>';
const feito = (id) => est.marcas.has(chaveMarca(id, est.dia));
const naSemana = (id) => { const n = [...est.marcas].filter((k) => k.slice(11) === id).length; return n ? `${n} ${n === 1 ? 'dia' : 'dias'} nesta semana` : ''; };
const lista = (itens, sub) => `<div class="cartao">${itens.map((x) => `<button class="item" aria-pressed="${feito(x.id)}" data-item="${esc(x.id)}"><i>${CERTO}</i><span>${esc(x.t)}${sub(x) ? `<small>${esc(sub(x))}</small>` : ''}</span></button>`).join('')}</div>`;

function telaHoje() {
  const { d } = est, p = d.proximo?.data >= est.dia ? d.proximo : null, dever = d.dever || [], refs = d.refeicoes || [];
  return `${p ? `<div class="prox"><div><small>Próximo encontro</small><b>${br(p.data)}, ${meioDia(p.data).toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '')}${p.hora ? `, às ${esc(p.hora.replace(':00', 'h').replace(':', 'h'))}` : ''}</b></div>${d.consulta ? `<span>Consulta ${d.consulta.n} de ${d.consulta.de}</span>` : ''}</div>` : ''}
    <section><div class="linha"><h2>Dever de casa de hoje</h2>${dever.length ? `<b>${dever.filter((x) => feito(x.id)).length} de ${dever.length}</b>` : ''}</div>
      ${dever.length ? lista(dever, (x) => naSemana(x.id)) : '<div class="vazio">Nenhum dever de casa por enquanto.</div>'}</section>
    ${refs.length ? `<section><h2>Refeições de hoje</h2>${lista(refs, (x) => x.hora)}</section>` : ''}
    <p class="q">Marque só o que você fez hoje. As marcas aparecem para o seu nutricionista.</p>`;
}

function telaPlano() {
  const { d } = est, ps = d.planos || [];
  if (!ps.length) return '<div class="vazio">O seu plano alimentar ainda não foi enviado para o app.</div>';
  const p = ps[est.plano];
  const comida = (i) => `<div class="comida"><span>${esc(i.n)}</span><span>${esc(i.q)}</span></div>${(i.ou || []).map((s) => `<div class="ou">ou ${esc(s.n)}: ${esc(s.q)}</div>`).join('')}`;
  return `${ps.length > 1 ? `<div class="trocas" role="group" aria-label="Escolha o planejamento">${ps.map((x, i) => `<button data-plano="${i}" aria-pressed="${i === est.plano}">${esc(x.nome)}</button>`).join('')}</div>` : ''}
    ${p.refeicoes.map((r) => `<div class="cartao pad"><div class="linha"><h2>${esc(r.nome)}</h2><b>${esc(r.hora || '')}</b></div>
      ${r.opcoes.map((o, k) => `${r.opcoes.length > 1 ? `<span class="op">Opção ${k + 1}</span>` : ''}${o.map(comida).join('')}`).join('')}
      ${r.obs ? `<div class="obs">${esc(r.obs)}</div>` : ''}</div>`).join('')}
    ${p.obs ? `<div class="cartao pad"><h2>Orientações gerais</h2><div style="white-space:pre-wrap">${esc(p.obs)}</div></div>` : ''}
    ${d.vegetais ? `<div class="cartao pad"><h2>Vegetais à vontade</h2>${d.vegetais.map((v, i) => (v ? `<div><b>Grupo ${'AB'[i]}</b><br>${esc(v)}</div>` : '')).join('')}</div>` : ''}`;
}

function grafico(ps) {
  const pts = ps.slice(-6); if (pts.length < 2) return '';
  const vs = pts.map((x) => x.peso), alto = Math.max(...vs), baixo = Math.min(...vs), faixa = Math.max(alto - baixo, 1);
  const t0 = meioDia(pts[0].data), t1 = meioDia(pts.at(-1).data);
  // A distância mínima entre os pontos evita rótulos em cima uns dos outros.
  const xs = pts.map((x) => 26 + ((meioDia(x.data) - t0) / (t1 - t0 || 1)) * 268);
  const min = 46; for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + min);
  for (let i = xs.length - 1, lim = 294; i >= 0; i--, lim -= min) xs[i] = Math.min(xs[i], lim);
  const Y = (v) => 34 + ((alto - v) / faixa) * 76, linha = vs.map((v, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  return `<svg role="img" aria-label="Peso: ${pts.map((x) => `${br(x.data)}, ${fmt(x.peso)} kg`).join('; ')}" viewBox="0 0 320 150" width="100%"><path d="${linha} L${xs.at(-1)} 124 L${xs[0]} 124Z" fill="#E8F0FF"/><path d="${linha}" fill="none" stroke="#0066FF" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map((x, i) => { const u = i === pts.length - 1; return `<circle cx="${xs[i]}" cy="${Y(x.peso)}" r="${u ? 7 : 5}" fill="${u ? '#FFD700' : '#fff'}" stroke="#0A1628" stroke-width="2"/><text x="${xs[i]}" y="${Y(x.peso) - 13}" text-anchor="middle" font-size="13" font-weight="700" fill="#0A1628">${fmt(x.peso)}</text><text x="${xs[i]}" y="144" text-anchor="middle" font-size="12" fill="#4B5563">${br(x.data)}</text>`; }).join('')}</svg>`;
}
function telaEvolucao() {
  const ps = est.d.pesagens || [];
  if (!ps.length) return '<div class="vazio">Nenhuma pesagem enviada para o app ainda.</div>';
  const u = ps.at(-1), dif = u.peso - ps[0].peso, ult = (k) => ps.filter((x) => x[k] != null).at(-1);
  const g = ult('gord'), m = ult('musc');
  return `<div class="cartao pad"><div class="linha" style="align-items:flex-end"><div><span class="q">Peso em ${br(u.data)}</span><div class="peso">${fmt(u.peso)} <small>kg</small></div></div>${ps.length > 1 ? `<span class="delta">${Math.abs(dif) < 0.05 ? 'igual ao início' : `${fmt(Math.abs(dif))} kg a ${dif < 0 ? 'menos' : 'mais'}`}</span>` : ''}</div>${grafico(ps)}</div>
    ${g || m ? `<div class="dois">${g ? `<div class="cartao pad" style="gap:2px"><span class="q">Gordura corporal</span><b>${fmt(g.gord)}%</b><span class="q">em ${br(g.data)}</span></div>` : ''}${m ? `<div class="cartao pad" style="gap:2px"><span class="q">Massa muscular</span><b>${fmt(m.musc)} kg</b><span class="q">em ${br(m.data)}</span></div>` : ''}</div>` : ''}
    <section><h2>Todas as pesagens</h2><div class="cartao"><table><thead><tr><th>Data</th><th>Peso</th><th>Gordura</th></tr></thead><tbody>${[...ps].reverse().map((x) => `<tr><td>${br(x.data)}/${x.data.slice(2, 4)}</td><td>${fmt(x.peso)} kg</td><td>${x.gord != null ? `${fmt(x.gord)}%` : '–'}</td></tr>`).join('')}</tbody></table></div></section>`;
}

const ABAS = [
  ['hoje', 'Hoje', '<path d="M4 11l8-7 8 7v9H4z"/>', telaHoje],
  ['plano', 'Plano', '<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-3 2-3 8 0 9v9"/>', telaPlano],
  ['evolucao', 'Evolução', '<path d="M4 18l5-6 4 3 7-9"/>', telaEvolucao]
];
function desenhar() {
  const foco = document.activeElement?.dataset?.item, rolagem = window.scrollY;
  const [, , , tela] = ABAS.find((a) => a[0] === est.tela);
  const titulo = { hoje: `Oi, ${est.eu.nome}!`, plano: 'Seu plano', evolucao: 'Sua evolução' }[est.tela];
  const sub = est.tela === 'hoje' ? diaLongo(est.dia) : est.em ? `Atualizado em ${new Date(est.em).toLocaleDateString('pt-BR')}` : '';
  app.innerHTML = `<header class="topo"><img src="logo.svg" alt=""><div><h1>${esc(titulo)}</h1><span>${esc(sub)}</span></div><button id="sair">Sair</button></header>
    <main class="corpo">${est.d ? tela() : '<div class="vazio">Seu acesso está pronto! O seu nutricionista ainda vai enviar o seu dever de casa e o seu plano para cá.</div>'}</main>
    <nav class="abas" aria-label="Menu">${ABAS.map(([k, n, ic]) => `<button data-aba="${k}" ${est.tela === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg>${n}</button>`).join('')}</nav>`;
  window.scrollTo(0, rolagem);
  if (foco) [...app.querySelectorAll('[data-item]')].find((b) => b.dataset.item === foco)?.focus({ preventScroll: true });
}
app.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.aba) { est.tela = b.dataset.aba; desenhar(); window.scrollTo(0, 0); }
  else if (b.dataset.plano) { est.plano = +b.dataset.plano; desenhar(); }
  else if (b.dataset.item) marcar(b.dataset.item);
  else if (b.id === 'sair' && confirm('Sair deste celular? Para voltar, use o seu número e a sua senha.')) { await N.sair(); est = { ...est, eu: null, d: null, em: null, marcas: new Set(), tela: 'hoje' }; telaEntrar(false); }
});

// Ao voltar para o app: busca novidades e vira o dia.
document.addEventListener('visibilitychange', () => { if (!document.hidden && est.eu && N.sessao() && !ocupados.size) carregar(); });

const convite = new URLSearchParams(location.hash.slice(1)).get('convite');
if (!configurado()) app.innerHTML = '<p class="carregando">O app ainda está sendo preparado.</p>';
else if (convite) telaEntrar(true, convite.slice(0, 12));
else if (N.sessao()) carregar(true);
else telaEntrar(true);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
