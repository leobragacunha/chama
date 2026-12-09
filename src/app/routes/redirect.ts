// "Preservar o destino" ao mandar alguém para /entrar (T037).
//
// Fluxo: a pessoa abre /grupos/abc sem estar logada → vai para /entrar?redirect=%2Fgrupos%2Fabc →
// depois de entrar, volta para /grupos/abc.
//
// Segurança (redirecionamento aberto): o valor de ?redirect= vem da URL e qualquer um pode
// montá-lo. safeRedirectTarget só devolve caminhos INTERNOS do app; qualquer outra coisa (outro site,
// //site, /\site, javascript:) vira a página padrão.

export const SIGN_IN_PATH = '/entrar';
export const REDIRECT_PARAM = 'redirect';
/** Para onde ir depois de entrar quando não há destino válido. */
export const DEFAULT_AFTER_SIGN_IN = '/grupos';

interface LocationLike {
  pathname: string;
  search: string;
  hash: string;
}

/** Link para /entrar que guarda o caminho atual (com consulta e âncora) para voltar depois. */
export function signInPathFor(location: LocationLike): string {
  const destination = `${location.pathname}${location.search}${location.hash}`;
  return `${SIGN_IN_PATH}?${REDIRECT_PARAM}=${encodeURIComponent(destination)}`;
}

/**
 * Link para outra tela de conta (ex.: de /entrar para /cadastro) que leva o destino adiante.
 * `redirect` é o valor bruto de ?redirect= (ou null): passa por safeRedirectTarget antes de seguir.
 */
export function pathKeepingRedirect(path: string, redirect: string | null): string {
  if (redirect === null) return path;
  return `${path}?${REDIRECT_PARAM}=${encodeURIComponent(safeRedirectTarget(redirect))}`;
}

// Origem fictícia só para interpretar o destino como o navegador faria. Se, depois de interpretado,
// o destino tiver outra origem, ele aponta para fora do app.
const PROBE_ORIGIN = 'https://chama.invalid';

/** Devolve o destino se for um caminho interno seguro; caso contrário, a página padrão. */
export function safeRedirectTarget(value: string | null | undefined): string {
  // Precisa começar com UMA barra: barra dupla ou barra + barra invertida o navegador lê como outro site.
  if (!value?.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return DEFAULT_AFTER_SIGN_IN;
  }

  // Segunda barreira: interpretar como o navegador e conferir que continua no mesmo site.
  const url = new URL(value, PROBE_ORIGIN);
  if (url.origin !== PROBE_ORIGIN) return DEFAULT_AFTER_SIGN_IN;

  // Voltar para /entrar depois de entrar seria um ciclo.
  if (url.pathname === SIGN_IN_PATH) return DEFAULT_AFTER_SIGN_IN;

  return `${url.pathname}${url.search}${url.hash}`;
}
