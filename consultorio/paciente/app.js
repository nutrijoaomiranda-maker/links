// App do paciente: entra com o convite, vê o que o nutricionista liberou e marca o dever de casa.
import { criarNuvem, configurado, emailDoNumero } from './nuvem.js';
import { SECOES, PERGUNTAS, precisa, vazia } from './perguntas.js';

const N = criarNuvem('shark-paciente');
const ACEITE = '2026-12-v2'; // versão do texto de autorização; mude se o texto mudar
const app = document.getElementById('app');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dataIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoje = () => dataIso(new Date());
const meioDia = (s) => new Date(`${s}T12:00:00`);
const br = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const fmt = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const inicioDaSemana = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dataIso(d); };
const diaLongo = (s) => { const t = meioDia(s).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1); };

// Check-in: de sexta a domingo fala desta semana; na segunda e na terça, ainda da que passou.
function semanaDoCheckin() {
  const d = new Date(), w = (d.getDay() + 6) % 7; // 0 = segunda
  if (w > 1 && w < 4) return null;
  d.setDate(d.getDate() - w - (w < 2 ? 7 : 0)); return dataIso(d);
}

let est = { semana: null, checkin: null, form: null, recados: [], comCheckin: false, tela: 'hoje', plano: 0, eu: null, d: null, em: null, marcas: new Set(), dia: hoje() };
const chaveMarca = (item, dia) => `${dia}|${item}`;
const ocupados = new Set();

let relogio;
function avisar(t) { const el = document.getElementById('aviso'); el.textContent = t; clearTimeout(relogio); relogio = setTimeout(() => (el.textContent = ''), 4000); }

// ---------- entrada ----------
// Lembra neste aparelho que já existe senha, para não pedir o código do convite de novo.
const JA = 'shark-paciente-ja', lembrar = (k) => { try { localStorage.setItem(k, '1'); } catch { /* sem espaço */ } }, lembra = (k) => { try { return !!localStorage.getItem(k); } catch { return false; } };
const peloIcone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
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
      ${primeira ? '<label class="aceite"><input type="checkbox" name="aceite"><span>Autorizo guardar e usar meus dados de saúde neste app (peso, medidas, plano alimentar e o que eu marcar ou responder) para o meu acompanhamento nutricional. Posso pedir para apagar tudo quando quiser.</span></label>' : ''}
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
        if (!c.ok) return falha(c.motivo === 'espere' ? 'Muitas tentativas agora. Espere uma hora e tente de novo.' : 'Este código já foi usado, venceu ou foi digitado errado. Se você já criou a sua senha, toque em “Já tenho senha”, aqui embaixo.');
        await N.criarConta(c.email, f.senha.value, { codigo: f.codigo.value, aceite: ACEITE });
      } else await N.entrar(emailDoNumero(f.tel.value), f.senha.value);
      history.replaceState(null, '', location.pathname);
      lembrar(JA); est.tela = 'hoje'; await carregar(true);
    } catch (x) {
      falha(x.codigo === 'invalid_credentials' ? 'Número ou senha não conferem.' : x.codigo === 'weak_password' ? 'Essa senha é fácil demais. Escolha outra.' : x.status === 429 ? 'Muitas tentativas. Espere alguns minutos.' : x.status === 0 && !x.codigo ? x.message : 'Não consegui entrar agora. Tente de novo ou fale com o seu nutricionista.');
    } finally { bt.disabled = false; bt.textContent = rotulo; }
  };
}

// ---------- dados ----------
async function carregar(primeira) {
  try {
    const desde = inicioDaSemana();
    const semana = semanaDoCheckin();
    // Se o banco ainda não tiver o check-in instalado, o resto do app funciona igual.
    const talvez = (consulta) => N.ler(consulta).catch((e) => { if (e.status === 404) return null; throw e; });
    const [eu, lib, ms, cs, rs] = await Promise.all([N.ler('pacientes?select=id,nome'), N.ler('liberado?select=dados,enviado_em'), N.lerTudo(`marcas?select=item,dia&dia=gte.${desde}&order=dia,item`),
      talvez(`checkins?select=respostas&semana=eq.${semana || desde}`), talvez('recados?select=id,texto,criado_em,lido_em&order=criado_em.desc&limit=6')]);
    if (!eu.length) { await N.sair(); telaEntrar(true, convite); avisar('Este acesso foi encerrado. Peça um convite novo ao seu nutricionista.'); return; }
    Object.assign(est, { eu: eu[0], d: lib[0]?.dados || null, em: lib[0]?.enviado_em || null, semana, comCheckin: !!cs, checkin: (semana && cs?.[0]) || null, recados: rs || [], dia: hoje(), marcas: new Set(ms.map((m) => chaveMarca(m.item, m.dia))) });
    if (est.plano >= (est.d?.planos?.length || 0)) est.plano = 0;
    if (!est.form) desenhar(); // não apaga o que está sendo escrito no check-in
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
  return `${cartaoRecados()}${cartaoIcone()}${p ? `<div class="prox"><div><small>Próximo encontro</small><b>${br(p.data)}, ${meioDia(p.data).toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '')}${p.hora ? `, às ${esc(p.hora.replace(':00', 'h').replace(':', 'h'))}` : ''}</b></div>${d.consulta ? `<span>Consulta ${d.consulta.n} de ${d.consulta.de}</span>` : ''}</div>` : ''}
    ${cartaoCheckin()}
    <section><div class="linha"><h2>Dever de casa de hoje</h2>${dever.length ? `<b>${dever.filter((x) => feito(x.id)).length} de ${dever.length}</b>` : ''}</div>
      ${dever.length ? lista(dever, (x) => naSemana(x.id)) : '<div class="vazio">Nenhum dever de casa por enquanto.</div>'}</section>
    ${refs.length ? `<section><h2>Refeições de hoje</h2>${lista(refs, (x) => x.hora)}</section>` : ''}
    <p class="q">Marque só o que você fez hoje. As marcas aparecem para o seu nutricionista.</p>
    ${recadosLidos()}`;
}

// ---------- ícone na tela inicial ----------
let instalar = null; // convite do próprio Android/Chrome para instalar, quando ele oferece
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); instalar = e; if (est.eu && !est.form && est.tela === 'hoje') desenhar(); });
window.addEventListener('appinstalled', () => { lembrar('shark-paciente-icone'); instalar = null; if (est.eu && !est.form) desenhar(); });
function cartaoIcone() {
  if (peloIcone() || lembra('shark-paciente-icone')) return '';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return `<div class="cartao pad"><h2>Deixe o app na sua tela inicial</h2>
    ${instalar ? '<p>Ele fica com ícone, igual aos outros aplicativos.</p><button class="forte" id="por-icone">Colocar na tela inicial</button>'
      : ios ? '<p>Toque em <b>Compartilhar</b> (o quadrado com a seta para cima) e depois em <b>Adicionar à Tela de Início</b>.</p><p class="q">Na primeira vez pelo ícone, entre com o seu número e a sua senha.</p>'
        : '<p>Abra o menu do navegador (os três pontinhos) e toque em <b>Adicionar à tela inicial</b> ou <b>Instalar app</b>.</p>'}
    <button class="fraco" id="sem-icone">Já fiz ou não quero</button></div>`;
}

// ---------- recados e check-in ----------
const quando = (s) => new Date(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const cartaoRecados = () => est.recados.filter((r) => !r.lido_em).reverse().map((r) => `<div class="cartao pad recado"><div class="linha"><h2>Recado do seu nutricionista</h2><span class="q">${quando(r.criado_em)}</span></div><p>${esc(r.texto)}</p><button class="fraco" data-lido="${esc(r.id)}">Ok, li</button></div>`).join('');
const recadosLidos = () => { const l = est.recados.filter((r) => r.lido_em); return l.length ? `<details class="cartao"><summary>Recados anteriores</summary>${l.map((r) => `<div class="antigo"><span class="q">${quando(r.criado_em)}</span><p>${esc(r.texto)}</p></div>`).join('')}</details>` : ''; };
function cartaoCheckin() {
  if (!est.comCheckin || !est.semana) return '';
  return est.checkin ? `<div class="cartao pad"><div class="linha"><h2>Check-in enviado</h2><button class="texto" id="abrir-checkin">Mudar</button></div><p class="q">Obrigado! O seu nutricionista vai ver antes da próxima consulta.</p></div>`
    : `<div class="cartao pad checkin"><h2>Como foi a sua semana?</h2><p>Leva uns 3 minutos e ajuda muito na sua próxima consulta.</p><button class="forte" id="abrir-checkin">Responder</button></div>`;
}
function telaCheckin() {
  const f = est.form, tem = (q, v) => (q.tipo === 'varias' ? (f[q.k] || []).includes(v) : f[q.k] === v);
  const botoes = (q, vs, classe, rotulo = (v) => v) => `<div class="opcoes ${classe}">${vs.map((v) => `<button type="button" data-q="${q.k}" data-r="${esc(v)}" aria-pressed="${tem(q, v)}">${esc(rotulo(v))}</button>`).join('')}</div>`;
  const de = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const campo = (q) => (q.tipo === 'nota' ? `${botoes(q, de(q.de, q.ate), 'notas')}<div class="linha q"><span>${q.de}: ${q.pontas[0]}</span><span>${q.ate}: ${q.pontas[1]}</span></div>`
    : q.tipo === 'vezes' ? botoes(q, de(0, 7), 'vezes', (v) => (v === 7 ? '7+' : v)) : botoes(q, q.o, ''));
  return `${SECOES.map(([nome, ps]) => `<section><h2>${nome}</h2>${ps.map((q) => (q.tipo === 'texto'
    ? `<div class="cartao pad"><label for="r-${q.k}"><b>${q.t}</b> <span class="q">se quiser</span></label><textarea id="r-${q.k}" data-texto="${q.k}" maxlength="800" rows="3" placeholder="${q.dica}">${esc(f[q.k])}</textarea></div>`
    : `<fieldset class="cartao pad" id="p-${q.k}" tabindex="-1"><legend>${q.t}${q.tipo === 'varias' ? ' <span class="q">pode marcar mais de um</span>' : ''}</legend>${campo(q)}</fieldset>`)).join('')}</section>`).join('')}
    <p class="erro" role="alert" id="erro-checkin"></p><button class="forte" id="enviar-checkin">Enviar check-in</button>`;
}
function abrirCheckin() { est.form = structuredClone(est.checkin?.respostas || {}); desenhar(); window.scrollTo(0, 0); }
function responder(b) {
  app.querySelector('#erro-checkin').textContent = '';
  const q = PERGUNTAS.find((x) => x.k === b.dataset.q), v = q.o ? b.dataset.r : +b.dataset.r, f = est.form;
  if (q.tipo === 'varias') {
    const l = f[q.k] || [];
    f[q.k] = l.includes(v) ? l.filter((x) => x !== v) : v === q.so ? [v] : [...l.filter((x) => x !== q.so), v];
  } else f[q.k] = f[q.k] === v && q.livre ? null : v;
  b.parentElement.querySelectorAll('button').forEach((x) => { const y = q.o ? x.dataset.r : +x.dataset.r; x.setAttribute('aria-pressed', q.tipo === 'varias' ? f[q.k].includes(y) : f[q.k] === y); });
}
async function enviarCheckin(b) {
  const f = est.form, erro = app.querySelector('#erro-checkin'), falta = PERGUNTAS.find((q) => precisa(q) && vazia(f[q.k]));
  if (falta) { erro.textContent = `Falta responder: ${falta.t}`; const c = app.querySelector(`#p-${falta.k}`); c.scrollIntoView({ block: 'center' }); c.focus({ preventScroll: true }); avisar(`Falta responder: ${falta.t}`); return; }
  const r = Object.fromEntries(PERGUNTAS.map((q) => [q.k, typeof f[q.k] === 'string' ? f[q.k].trim() : f[q.k]]).filter(([, v]) => !vazia(v)));
  b.disabled = true; erro.textContent = '';
  try {
    await N.funcao('enviar_checkin', { p_semana: est.semana, p_respostas: r });
    est.checkin = { respostas: r }; est.form = null; desenhar(); window.scrollTo(0, 0); avisar('Check-in enviado. Obrigado!');
  } catch (x) {
    if (x.status === 401) { est.form = null; telaEntrar(false); avisar(x.message); return; }
    b.disabled = false; erro.textContent = x.status === 400 ? 'O prazo deste check-in acabou. O próximo abre na sexta.' : x.status ? 'Não consegui enviar. Tente de novo.' : x.message;
  }
}
app.addEventListener('input', (e) => { if (est.form && e.target.dataset.texto) est.form[e.target.dataset.texto] = e.target.value; });
async function leuRecado(id) {
  const r = est.recados.find((x) => x.id === id); r.lido_em = new Date().toISOString(); desenhar();
  try { await N.funcao('ler_recado', { p_id: id }); } catch (x) { r.lido_em = null; if (x.status === 401) { telaEntrar(false); avisar(x.message); return; } desenhar(); avisar(`Não salvou. ${x.status ? 'Tente de novo.' : x.message}`); }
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
  if (est.form) {
    app.innerHTML = `<header class="topo"><button id="voltar" class="seta" aria-label="Voltar"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><div><h1>Como foi a sua semana?</h1><span>Semana de ${br(est.semana)}</span></div></header><main class="corpo">${telaCheckin()}</main>`;
    return;
  }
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
  if (b.id === 'sem-icone') { lembrar('shark-paciente-icone'); desenhar(); }
  else if (b.id === 'por-icone') { const i = instalar; instalar = null; i.prompt(); await i.userChoice; desenhar(); }
  else if (b.id === 'abrir-checkin') abrirCheckin();
  else if (b.id === 'voltar') { est.form = null; desenhar(); }
  else if (b.id === 'enviar-checkin') enviarCheckin(b);
  else if (b.dataset.q) responder(b);
  else if (b.dataset.lido) leuRecado(b.dataset.lido);
  else if (b.dataset.aba) { est.tela = b.dataset.aba; desenhar(); window.scrollTo(0, 0); }
  else if (b.dataset.plano) { est.plano = +b.dataset.plano; desenhar(); }
  else if (b.dataset.item) marcar(b.dataset.item);
  else if (b.id === 'sair' && confirm('Sair deste celular? Para voltar, use o seu número e a sua senha.')) { await N.sair(); est = { ...est, eu: null, d: null, em: null, checkin: null, form: null, recados: [], marcas: new Set(), tela: 'hoje' }; telaEntrar(false); }
});

// Ao voltar para o app: busca novidades e vira o dia.
document.addEventListener('visibilitychange', () => { if (!document.hidden && est.eu && N.sessao() && !ocupados.size) carregar(); });

const convite = (new URLSearchParams(location.hash.slice(1)).get('convite') || '').slice(0, 12);
if (N.sessao()) lembrar(JA);
if (!configurado()) app.innerHTML = '<p class="carregando">O app ainda está sendo preparado.</p>';
else if (N.sessao()) { if (convite) history.replaceState(null, '', location.pathname); carregar(true); } // já entrou: o link do convite só abre o app
else if (convite) telaEntrar(true, convite); // pode ser convite novo de quem esqueceu a senha
else telaEntrar(!lembra(JA) && !peloIcone());
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
