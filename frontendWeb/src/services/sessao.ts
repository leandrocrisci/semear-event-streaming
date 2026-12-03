export interface Sessao {
  token: string;
  expiraEm: number;
  id: number;
  nome: string;
  email: string;
}

// sessionStorage: o token some ao fechar a aba. Não usar localStorage (fica após o browser fechar).
const STORAGE_KEY = 'semear.sessao';
let cache: Sessao | null = null;

export function lerSessao(): Sessao | null {
  let sessao = cache;
  if (!sessao) {
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      sessao = stored ? JSON.parse(stored) as Sessao : null;
    } catch {
      sessao = null;
    }
  }
  if (!sessao || !sessao.token || typeof sessao.expiraEm !== 'number' || sessao.expiraEm <= Date.now()) {
    limparSessao();
    return null;
  }
  cache = sessao;
  return sessao;
}

export function salvarSessao(sessao: Sessao) {
  cache = sessao;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(sessao));
  } catch {
    cache = sessao;
  }
}

export function limparSessao() {
  cache = null;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    cache = null;
  }
}
