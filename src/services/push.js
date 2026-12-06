import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { getAction, postAction } from './api';

/**
 * Notificações no celular (Web Push) — só no app web (GitHub Pages / instalado na tela de início).
 * O service worker é o static/sw.js (copiado para a raiz do site no deploy).
 */

const KEY_ENDPOINT = '@tocah_push_endpoint';
const KEY_SYNC = '@tocah_push_sync';
// Dono das notificações deste aparelho: quem ativou. Trocar de perfil no app (ex.: o admin olhando o
// perfil de outro morador) NÃO muda para quem vão os avisos.
const KEY_DONO = '@tocah_push_dono';
const KEY_APARELHO_DONO = '@tocah_aparelho_dono';

export async function donoDoAparelho() {
  return (await AsyncStorage.getItem(KEY_DONO).catch(() => null)) || '';
}

async function guardar(endpoint, usuario) {
  try {
    await AsyncStorage.setItem(KEY_ENDPOINT, endpoint);
    await AsyncStorage.setItem(KEY_SYNC, `${usuario}|${Date.now()}`);
  } catch {
    // sem problema: só evita sincronizar de novo
  }
}

const web = Platform.OS === 'web' && typeof window !== 'undefined' && typeof navigator !== 'undefined';

export function pushSuportado() {
  return web && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export function ehIOS() {
  if (!web) return false;
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

export function instaladoNaTela() {
  if (!web) return false;
  return window.navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

/** Situação deste aparelho: 'sem_suporte' | 'ios_instalar' | 'bloqueado' | 'pode_ativar' | 'ativo'. */
export async function situacaoPush() {
  if (!pushSuportado()) return ehIOS() && !instaladoNaTela() ? 'ios_instalar' : 'sem_suporte';
  if (Notification.permission === 'denied') return 'bloqueado';
  const sub = await assinaturaAtual();
  return sub && Notification.permission === 'granted' ? 'ativo' : 'pode_ativar';
}

/** Pasta do site (ex.: /tocah-do-coelho-app/), onde ficam sw.js e o manifest. */
function baseDoSite() {
  const { origin, pathname } = window.location;
  const dir = pathname.endsWith('/') ? pathname : pathname.replace(/[^/]*$/, '') || '/';
  return origin + dir;
}

/** Garante <link rel=manifest> e as metas do iPhone (o deploy também injeta no index.html). */
export function garantirManifest() {
  if (!web || typeof document === 'undefined') return;
  const base = baseDoSite();
  const add = (tag, attrs) => {
    const sel = Object.entries(attrs).filter(([k]) => k === 'rel' || k === 'name').map(([k, v]) => `[${k}="${v}"]`).join('');
    if (document.head.querySelector(`${tag}${sel}`)) return;
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.appendChild(el);
  };
  add('link', { rel: 'manifest', href: `${base}manifest.webmanifest` });
  add('link', { rel: 'apple-touch-icon', href: `${base}icons/apple-touch-icon.png` });
  add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  add('meta', { name: 'mobile-web-app-capable', content: 'yes' });
  add('meta', { name: 'apple-mobile-web-app-title', content: 'República Tocah do Coelho' });
  add('meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'default' });
}

let registroPromise = null;
export function registrarServiceWorker() {
  if (!pushSuportado()) return Promise.resolve(null);
  if (!registroPromise) {
    registroPromise = navigator.serviceWorker.register(`${baseDoSite()}sw.js`, { scope: baseDoSite() }).catch((e) => {
      registroPromise = null;
      throw e;
    });
  }
  return registroPromise;
}

async function assinaturaAtual() {
  try {
    const reg = await registrarServiceWorker();
    return reg ? await reg.pushManager.getSubscription() : null;
  } catch {
    return null;
  }
}

function chaveParaBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function nomeDoAparelho() {
  const ua = navigator.userAgent || '';
  // iPhone/iPad no modo "site para computador" se apresenta como Mac: a tela de toque denuncia.
  const macComToque = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  const telaPequena = Math.min(window.screen?.width || 0, window.screen?.height || 0) < 600;
  const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : macComToque ? (telaPequena ? 'iPhone' : 'iPad') : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Navegador';
  const nav = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return [so, nav, instaladoNaTela() ? '(app instalado)' : ''].filter(Boolean).join(' ');
}

/** Avisa o servidor que este aparelho abriu o app (aba Aparelhos). Uma vez por abertura, sem travar nada. */
export async function registrarAcessoApp(usuario) {
  if (!web || !usuario) return;
  let id = await AsyncStorage.getItem('@tocah_aparelho_id').catch(() => null);
  if (!id) {
    id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    await AsyncStorage.setItem('@tocah_aparelho_id', id).catch(() => {});
  }
  // Só conta para o dono do aparelho (quem ativou, ou o primeiro a usar): olhar o perfil de outro não vale.
  let dono = (await donoDoAparelho()) || (await AsyncStorage.getItem(KEY_APARELHO_DONO).catch(() => null));
  if (!dono) {
    dono = usuario;
    await AsyncStorage.setItem(KEY_APARELHO_DONO, usuario).catch(() => {});
  }
  if (dono !== usuario) return;
  const situacao = await situacaoPush().catch(() => 'sem_suporte');
  return postAction('registrarAcesso', { usuario, aparelhoId: id, aparelho: nomeDoAparelho(), instalado: instaladoNaTela(), situacao }).catch(() => {});
}

export const getPushStatus = async (usuario) => {
  const sub = await assinaturaAtual();
  return getAction('getPushStatus', { usuario, endpoint: sub?.endpoint || '' }, { cache: false });
};

/** Pede permissão, inscreve este aparelho e manda para o servidor. `moradorToken` vem do PIN. */
export async function ativarPush({ usuario, prefs, moradorToken, publicKey }) {
  if (!pushSuportado()) throw Object.assign(new Error(ehIOS() ? 'No iPhone, adicione o app à Tela de Início primeiro.' : 'Este navegador não recebe notificações.'), { code: 'SEM_SUPORTE' });
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw Object.assign(new Error('Você não permitiu as notificações. Dá para liberar nas configurações do navegador.'), { code: 'NEGADO' });
  const reg = await registrarServiceWorker();
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const key = publicKey || (await getAction('getPushStatus', { usuario }, { cache: false })).publicKey;
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(key) });
  }
  const res = await postAction('pushInscrever', { usuario, subscription: sub.toJSON(), prefs, aparelho: nomeDoAparelho(), moradorToken });
  await guardar(sub.endpoint, usuario);
  await AsyncStorage.setItem(KEY_DONO, usuario).catch(() => {});
  await AsyncStorage.setItem(KEY_APARELHO_DONO, usuario).catch(() => {});
  return res;
}

export async function salvarPreferenciasPush(prefs) {
  const sub = await assinaturaAtual();
  if (!sub) throw Object.assign(new Error('Ative as notificações neste celular primeiro.'), { code: 'NAO_INSCRITO' });
  return postAction('pushPreferencias', { endpoint: sub.endpoint, prefs });
}

export async function testarPush() {
  const sub = await assinaturaAtual();
  if (!sub) throw Object.assign(new Error('Ative as notificações neste celular primeiro.'), { code: 'NAO_INSCRITO' });
  return postAction('pushTeste', { endpoint: sub.endpoint });
}

/** Admin: todos os formatos de notificação (ou um grupo: financas, aluguel, tarefas, casa) neste celular. */
export async function testarFormatosPush(grupo = 'todos') {
  const sub = await assinaturaAtual();
  if (!sub) throw Object.assign(new Error('Ative as notificações neste celular primeiro.'), { code: 'NAO_INSCRITO' });
  return postAction('pushTesteFormatos', { endpoint: sub.endpoint, grupo });
}

export async function desativarPush() {
  const sub = await assinaturaAtual();
  if (sub) {
    await postAction('pushCancelar', { endpoint: sub.endpoint }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  await AsyncStorage.removeItem(KEY_ENDPOINT).catch(() => {});
  await AsyncStorage.removeItem(KEY_DONO).catch(() => {});
  return { ok: true };
}

/**
 * Ao abrir o app: se este aparelho já tem notificação ligada, confirma a inscrição no servidor
 * (no máximo 1x por dia, ou quando troca o morador/endpoint). Silencioso.
 */
export async function sincronizarPush(usuario, moradorToken) {
  if (!pushSuportado() || !usuario || Notification.permission !== 'granted') return;
  const sub = await assinaturaAtual();
  if (!sub) return;
  let dono = await donoDoAparelho();
  if (!dono) {
    // Aparelho ativado antes desta versão: o dono é quem está na planilha para este aparelho.
    try {
      const st = await getAction('getPushStatus', { usuario, endpoint: sub.endpoint }, { cache: false });
      dono = st?.dono || usuario;
    } catch {
      return;
    }
    await AsyncStorage.setItem(KEY_DONO, dono).catch(() => {});
  }
  if (dono !== usuario) return; // está vendo o perfil de outra pessoa: os avisos continuam indo para o dono
  const endpoint = await AsyncStorage.getItem(KEY_ENDPOINT).catch(() => null);
  const sync = await AsyncStorage.getItem(KEY_SYNC).catch(() => null);
  const [quem, quando] = String(sync || '').split('|');
  if (endpoint === sub.endpoint && quem === usuario && Date.now() - Number(quando || 0) < 24 * 3600 * 1000) return;
  try {
    await postAction('pushInscrever', { usuario, subscription: sub.toJSON(), aparelho: nomeDoAparelho(), moradorToken, manterPreferencias: true });
    await guardar(sub.endpoint, usuario);
  } catch {
    // tenta de novo na próxima abertura
  }
}

/** Para onde a notificação manda (?abrir=Financas). */
export function telaDaUrl(url) {
  try {
    const u = new URL(url, window.location.href);
    return u.searchParams.get('abrir') || '';
  } catch {
    return '';
  }
}
