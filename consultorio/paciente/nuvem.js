// Conversa com o banco na internet (login do Supabase e tabelas). Usado pelo app do paciente e pelo app do consultório.
import { URL_BANCO, CHAVE } from './config.js';

export const configurado = () => !!(URL_BANCO && CHAVE);
export class ErroNuvem extends Error { constructor(msg, status = 0, codigo = '') { super(msg); this.status = status; this.codigo = codigo; } }

const DOMINIO = 'paciente.sharksquad.com.br';
// Número do WhatsApp vira o login. Aceita com ou sem 55, espaços e traços. Devolve '' se não parecer um número.
export function numeroLogin(tel) {
  let n = String(tel || '').replace(/\D/g, '').replace(/^0+/, '');
  if (n.length === 10 || n.length === 11) n = '55' + n;
  return n.length >= 12 && n.length <= 15 ? n : '';
}
export const emailDoNumero = (tel) => { const n = numeroLogin(tel); return n && `${n}@${DOMINIO}`; };

export function criarNuvem(gaveta) {
  const ler = () => { try { return JSON.parse(localStorage.getItem(gaveta)); } catch { return null; } };
  const guardar = (s) => { if (s) localStorage.setItem(gaveta, JSON.stringify({ a: s.access_token, r: s.refresh_token, fim: Date.now() + s.expires_in * 1000, email: s.user?.email || '' })); else localStorage.removeItem(gaveta); };

  async function pedir(caminho, { metodo = 'GET', corpo, token, cab = {} } = {}) {
    let r;
    try {
      r = await fetch(URL_BANCO.replace(/\/$/, '') + caminho, {
        method: metodo, cache: 'no-store', signal: AbortSignal.timeout(20000),
        headers: { apikey: CHAVE, ...(corpo === undefined ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: `Bearer ${token}` } : {}), ...cab },
        body: corpo === undefined ? undefined : JSON.stringify(corpo)
      });
    } catch { throw new ErroNuvem('Sem conexão com a internet. Tente de novo.'); }
    const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch { /* resposta sem JSON */ }
    if (!r.ok) throw new ErroNuvem(j?.message || j?.msg || j?.error_description || `Erro ${r.status}`, r.status, j?.error_code || j?.code || '');
    return j;
  }

  // Renova o acesso quando está para vencer. A trava evita duas abas renovarem ao mesmo tempo.
  const trava = (fn) => (navigator.locks ? navigator.locks.request(gaveta, fn) : fn());
  async function token() {
    const s = ler(); if (!s) throw new ErroNuvem('Entre de novo.', 401);
    if (s.fim - Date.now() > 60000) return s.a;
    return trava(async () => {
      const x = ler(); if (!x) throw new ErroNuvem('Entre de novo.', 401);
      if (x.fim - Date.now() > 60000) return x.a;
      try { const n = await pedir('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: x.r } }); guardar(n); return n.access_token; }
      catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 429) { guardar(null); throw new ErroNuvem('Sua sessão terminou. Entre de novo.', 401); } throw e; }
    });
  }
  const comLogin = async (caminho, op = {}) => pedir(caminho, { ...op, token: await token() });

  return {
    sessao: ler,
    async entrar(email, senha) { guardar(await pedir('/auth/v1/token?grant_type=password', { metodo: 'POST', corpo: { email, password: senha } })); },
    async criarConta(email, senha, extra) {
      const s = await pedir('/auth/v1/signup', { metodo: 'POST', corpo: { email, password: senha, data: extra } });
      if (!s?.access_token) throw new ErroNuvem('A conta foi criada, mas o banco está pedindo confirmação de e-mail.', 0, 'confirmacao');
      guardar(s);
    },
    async sair() { const s = ler(); guardar(null); if (s) try { await pedir('/auth/v1/logout?scope=local', { metodo: 'POST', token: s.a }); } catch { /* já saiu deste aparelho */ } },
    // funções e tabelas
    funcaoAberta: (nome, corpo) => pedir(`/rest/v1/rpc/${nome}`, { metodo: 'POST', corpo }),
    funcao: (nome, corpo = {}) => comLogin(`/rest/v1/rpc/${nome}`, { metodo: 'POST', corpo }),
    ler: (consulta) => comLogin(`/rest/v1/${consulta}`),
    // lê tudo, de mil em mil linhas
    async lerTudo(consulta) { const out = []; for (;;) { const p = await comLogin(`/rest/v1/${consulta}&limit=1000&offset=${out.length}`); out.push(...p); if (p.length < 1000) return out; } },
    inserir: (tabela, corpo) => comLogin(`/rest/v1/${tabela}`, { metodo: 'POST', corpo, cab: { prefer: 'return=minimal' } }),
    apagar: (consulta) => comLogin(`/rest/v1/${consulta}`, { metodo: 'DELETE' })
  };
}
