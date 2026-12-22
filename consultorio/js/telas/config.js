// Pasta e backup: onde estão os dados, cópias, mensagens prontas.
import { S, salvar, salvarAgora, exportar, importar, escolherPasta, sairDoTeste, temPasta } from '../store.js';
import { esc } from '../util.js';
import { janela, campo, toast } from '../ui.js';
import { render as atualizar } from '../app.js';
import { dlgAlimento } from './prescricao.js';

export function render() {
  const c = S.db.config;
  const ta = (k, r, dica) => campo(r, `<textarea class="field" rows="3" data-in="msg" data-k="${k}">${esc(c[k])}</textarea><span class="q">${dica}</span>`);
  return `
  <h1>Configurações</h1><p class="q" style="margin:0">Pasta e backup, Meus alimentos, listas de vegetais, roteiro de anamnese e mensagens prontas.</p>
  <div class="row">
    <div class="grow">
      ${janela('Onde estão os seus dados', `<div class="pad">
        ${S.modo === 'pasta' ? `<p style="margin:0">Pasta: <b>${esc(S.pasta)}</b>, arquivo <code>dados.json</code>. Uma cópia por dia vai para <code>${esc(S.pasta)}/backups</code> (ficam as últimas 30)${S.ultimoBackup ? `; a mais recente é <code>${esc(S.ultimoBackup)}</code>` : ''}.</p>
          <p class="q" style="margin:0">Se a pasta estiver dentro do Google Drive ou do OneDrive, ela também vai para a nuvem sozinha.</p>`
        : `<div class="note pad"><b>Modo teste:</b> os dados estão só neste navegador. Para usar com pacientes de verdade, escolha uma pasta.</div>`}
        <div class="flex">
          ${temPasta() ? `<button class="btn strong" data-a="pasta">${S.modo === 'pasta' ? 'Trocar de pasta' : 'Escolher pasta'}</button>` : ''}
          <button class="btn" data-a="exportar">Baixar uma cópia agora</button>
          <label class="btn">Restaurar de uma cópia…<input type="file" accept=".json,application/json" data-ch="importar" class="hide"></label>
          ${S.modo === 'teste' ? '<button class="btn" data-a="sairTeste">Sair do modo teste</button>' : ''}
        </div>
        <p class="q" style="margin:0">Trocar de pasta: se a nova pasta já tiver um <code>dados.json</code>, o app abre ele; se não tiver, começa vazio. Para levar os dados junto, baixe uma cópia antes e restaure depois.</p>
      </div>`)}
      ${janela('Assinatura do PDF', `<div class="pad"><div class="grid">
        ${campo('Nome', `<input class="field" data-in="msg" data-k="nutriNome" value="${esc(c.nutriNome || '')}">`)}
        ${campo('CRN', `<input class="field" data-in="msg" data-k="nutriCrn" value="${esc(c.nutriCrn || '')}">`)}
        ${campo('Site ou @', `<input class="field" data-in="msg" data-k="nutriSite" value="${esc(c.nutriSite || '')}">`)}
      </div><span class="q">Aparece no fim do PDF do paciente. Deixe o nome em branco para não mostrar.</span></div>`)}
      ${janela('Meus alimentos', `<div class="pad">
        ${S.db.meusAlimentos.length ? `<div class="list">${[...S.db.meusAlimentos].sort((x, y) => x.nome.localeCompare(y.nome)).map((a) => `<div class="flex" style="justify-content:space-between;border-bottom:1px dotted #808080;padding:3px 0"><span><b>${esc(a.nome)}</b> <span class="q">${Math.round(a.kcal)} kcal em 100 ${a.liquido ? 'ml' : 'g'}${a.medidas?.[0] ? ` · 1 ${esc(a.medidas[0][0])} = ${a.medidas[0][1]} ${a.liquido ? 'ml' : 'g'}` : ''}</span></span><button class="btn sm" data-a="editarAlim" data-ref="${a.ref}">Editar</button></div>`).join('')}</div>` : '<span class="q">Nenhum alimento cadastrado ainda.</span>'}
        <div><button class="btn strong" data-a="novoAlim">+ Novo alimento</button></div>
      </div>`, { dir: 'os que você cadastrou' })}
      ${janela('Roteiro da primeira consulta', `<div class="pad">
        <textarea class="field" rows="7" data-in="roteiro" aria-label="Temas do roteiro, um por linha">${esc((c.roteiro || []).join('\n'))}</textarea>
        <span class="q">Um tema por linha. Aparece na Consulta enquanto o paciente ainda não tem consulta concluída. “Ciclo menstrual” só aparece para pacientes do gênero feminino.</span>
      </div>`)}
      ${janela('Vegetais à vontade (lista do PDF)', `<div class="pad">
        ${campo('Grupo A', `<textarea class="field" rows="2" data-in="msg" data-k="vegA">${esc(c.vegA || '')}</textarea>`)}
        ${campo('Grupo B', `<textarea class="field" rows="2" data-in="msg" data-k="vegB">${esc(c.vegB || '')}</textarea>`)}
        <span class="q">Aparece no PDF quando a refeição tem “Vegetais A e B à vontade” ligado, ou quando a observação fala em vegetais A e B.</span>
      </div>`)}
      ${janela('Mensagens prontas do WhatsApp', `<div class="pad">
        ${ta('msgFeedback', 'Pedido de feedback (segunda-feira)', '{nome} vira o primeiro nome ou apelido do paciente.')}
        ${ta('msgResgate', 'Resgate de paciente sumido', '')}
        ${ta('msgCobranca', 'Cobrança', '{descricao} e {valor} viram o pagamento.')}
        ${ta('msgConvite', 'Convite do app do paciente', '{link} e {codigo} são preenchidos sozinhos. Não tire os dois.')}
        <label class="flex">Mostrar em “Para resgatar” quem está sem retorno há <input class="field" data-ch="dias" value="${c.resgateDias}" inputmode="numeric" style="width:70px"> dias</label>
      </div>`)}
    </div>
    <div class="side">${janela('Como funciona', `<div class="pad note" style="margin-top:3px;font-size:14px">
      <span>O app é só a “casca”: fica no GitHub e abre no navegador. Os dados dos pacientes ficam no seu computador. Para a internet só vai o que você enviar em “App do paciente”.</span>
      <span>Tudo salva sozinho, meio segundo depois de cada mudança. Veja na barra azul lá em cima: “salvo às …”.</span>
      <span>Use sempre o <b>Chrome</b> ou o <b>Edge</b>, no mesmo computador. Na primeira vez de cada dia o navegador pode pedir um clique para liberar a pasta.</span>
      <span>Perdeu algo? Restaure uma cópia da pasta <code>backups</code> pelo botão “Restaurar de uma cópia…”.</span>
    </div>`)}</div>
  </div>`;
}

export function acoes() {
  return {
    editarAlim: (el) => { const a = S.db.meusAlimentos.find((x) => x.ref === el.dataset.ref); if (a) dlgAlimento(null, a); },
    novoAlim: () => dlgAlimento(() => atualizar()),
    roteiro: (el) => { S.db.config.roteiro = el.value.split('\n').map((x) => x.trim()).filter(Boolean); salvar(); },
    msg: (el) => { S.db.config[el.dataset.k] = el.value; salvar(); },
    dias: (el) => { S.db.config.resgateDias = Math.max(1, parseInt(el.value, 10) || 30); salvar(); },
    exportar: () => exportar(),
    importar: async (el) => {
      const f = el.files[0]; if (!f) return;
      if (!confirm(`Substituir TODOS os dados atuais pelos do arquivo ${f.name}?`)) return;
      try { await importar(f); toast('Cópia restaurada.'); atualizar(); } catch (e) { toast(e.message); }
    },
    pasta: async () => {
      try { await salvarAgora(); await escolherPasta(); toast('Pasta escolhida.'); atualizar(); } catch (e) { if (e.name !== 'AbortError') toast(e.message); }
    },
    sairTeste: () => { if (confirm('Sair do modo teste? Os dados de teste ficam guardados neste navegador.')) { sairDoTeste(); location.hash = ''; location.reload(); } }
  };
}
