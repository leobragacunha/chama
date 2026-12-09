// T037 — Testes do "preservar o destino" ao mandar para /entrar (escritos ANTES do código).
//
// Segurança: o destino vem da URL (?redirect=...), então qualquer pessoa pode montá-lo. Se o app
// aceitasse qualquer valor, um link `chama.app/entrar?redirect=https://site-falso.com` levaria
// quem acabou de entrar para um site falso ("redirecionamento aberto", open redirect).
// Por isso safeRedirectTarget só aceita caminhos INTERNOS; cada truque conhecido tem um caso.
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AFTER_SIGN_IN,
  pathKeepingRedirect,
  safeRedirectTarget,
  signInPathFor,
} from '@/app/routes/redirect';

// T047 — links entre /entrar e /cadastro que mantêm o destino (ex.: quem veio de um convite).
describe('pathKeepingRedirect — leva o destino adiante', () => {
  it('sem destino, devolve só o caminho', () => {
    expect(pathKeepingRedirect('/cadastro', null)).toBe('/cadastro');
  });

  it('com destino interno, acrescenta ?redirect= codificado', () => {
    expect(pathKeepingRedirect('/cadastro', '/convite/abc')).toBe(
      '/cadastro?redirect=%2Fconvite%2Fabc',
    );
  });

  it('com destino perigoso, leva adiante a página padrão no lugar dele', () => {
    expect(pathKeepingRedirect('/cadastro', 'https://golpe.example')).toBe(
      `/cadastro?redirect=${encodeURIComponent(DEFAULT_AFTER_SIGN_IN)}`,
    );
  });
});

describe('signInPathFor — monta o link para /entrar guardando o destino', () => {
  it('guarda o caminho de onde a pessoa veio', () => {
    expect(signInPathFor({ pathname: '/grupos/abc', search: '', hash: '' })).toBe(
      '/entrar?redirect=%2Fgrupos%2Fabc',
    );
  });

  it('guarda também a consulta (?...) e a âncora (#...)', () => {
    expect(signInPathFor({ pathname: '/grupos', search: '?aba=2', hash: '#topo' })).toBe(
      '/entrar?redirect=%2Fgrupos%3Faba%3D2%23topo',
    );
  });
});

describe('safeRedirectTarget — aceita destinos internos', () => {
  it('aceita um caminho interno', () => {
    expect(safeRedirectTarget('/grupos/abc/membros')).toBe('/grupos/abc/membros');
  });

  it('mantém a consulta e a âncora do caminho interno', () => {
    expect(safeRedirectTarget('/grupos?aba=2#topo')).toBe('/grupos?aba=2#topo');
  });

  it('sem destino, vai para a página padrão', () => {
    expect(safeRedirectTarget(null)).toBe(DEFAULT_AFTER_SIGN_IN);
  });
});

describe('safeRedirectTarget — recusa destinos perigosos (volta para a página padrão)', () => {
  it('endereço de outro site', () => {
    expect(safeRedirectTarget('https://site-falso.com/entrar')).toBe(DEFAULT_AFTER_SIGN_IN);
  });

  it('endereço sem protocolo que começa com // (o navegador trata como outro site)', () => {
    expect(safeRedirectTarget('//site-falso.com')).toBe(DEFAULT_AFTER_SIGN_IN);
  });

  it('barra invertida depois da barra (o navegador trata /\\ como //)', () => {
    expect(safeRedirectTarget('/\\site-falso.com')).toBe(DEFAULT_AFTER_SIGN_IN);
  });

  it('código disfarçado de endereço (javascript:)', () => {
    expect(safeRedirectTarget('javascript:alert(1)')).toBe(DEFAULT_AFTER_SIGN_IN);
  });

  it('a própria página de entrar (evita voltar para o login depois de entrar)', () => {
    expect(safeRedirectTarget('/entrar')).toBe(DEFAULT_AFTER_SIGN_IN);
  });
});
