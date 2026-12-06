import { Fragment, createElement, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import { sendQueuedPost, subscribeApiConnectionStatus } from '../services/api';
import { makeRequestId } from '../utils/text';
import { invalidateResources } from './store';

/**
 * Fila do app (lançamentos que ainda não chegaram na planilha).
 *
 * - O que a pessoa lança (gasto da casa, divisão, acerto, caixinha) entra aqui primeiro e fica salvo
 *   no aparelho. Fechar o app não perde nada.
 * - A fila manda para o servidor na ordem, assim que ele responde (acordou, voltou a internet,
 *   app aberto de novo). Cada item tem um requestId fixo: o servidor nunca grava duas vezes.
 * - Erro de verdade (ex.: valor inválido) fica marcado para a pessoa tentar de novo ou apagar.
 */

const STORAGE_KEY = '@tocah_fila_lancamentos';
const RETRY_MIN_MS = 8000;
const RETRY_MAX_MS = 60000;

let items = [];
let loaded = false;
let loadPromise = null;
let flushing = null;
let retryTimer = null;
let retryDelay = RETRY_MIN_MS;
const listeners = new Set();
const waiters = new Map(); // id -> resolve({ sent, result, error })

function emit() {
  const snapshot = items.slice();
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {
      // ignora
    }
  });
}

async function persist() {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // sem espaço: a fila continua em memória enquanto o app estiver aberto
  }
}

export function loadOutbox() {
  if (loaded) return Promise.resolve(items);
  if (!loadPromise) {
    loadPromise = (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        const saved = raw ? JSON.parse(raw) : [];
        // Quem estava "enviando" quando o app fechou volta para a fila (o requestId evita duplicar).
        items = (Array.isArray(saved) ? saved : []).map((it) => (it.status === 'enviando' ? { ...it, status: 'pendente' } : it));
      } catch {
        items = [];
      }
      loaded = true;
      emit();
      return items;
    })();
  }
  return loadPromise;
}

function update(id, patch) {
  items = items.map((it) => (it.id === id ? { ...it, ...patch } : it));
}

function scheduleRetry() {
  clearTimeout(retryTimer);
  if (!items.some((it) => it.status === 'pendente')) return;
  retryTimer = setTimeout(() => flushOutbox(), retryDelay);
  retryDelay = Math.min(RETRY_MAX_MS, Math.round(retryDelay * 1.6));
}

function settle(id, value) {
  const resolve = waiters.get(id);
  if (resolve) {
    waiters.delete(id);
    resolve(value);
  }
}

/** Manda o que está na fila, um de cada vez, na ordem em que foi lançado. */
export function flushOutbox() {
  if (flushing) return flushing;
  flushing = (async () => {
    await loadOutbox();
    clearTimeout(retryTimer);
    const touched = new Set();
    for (const item of items.slice()) {
      if (item.status !== 'pendente') continue;
      update(item.id, { status: 'enviando', tentativas: (item.tentativas || 0) + 1 });
      emit();
      try {
        const result = await sendQueuedPost(item.action, item.autor ? { autor: item.autor, ...item.body } : item.body, item.id);
        items = items.filter((it) => it.id !== item.id);
        (item.resources || []).forEach((r) => touched.add(r));
        retryDelay = RETRY_MIN_MS;
        await persist();
        emit();
        settle(item.id, { sent: true, result });
      } catch (error) {
        if (error?.network) {
          // Servidor dormindo / sem internet: espera e tenta de novo (mantém a ordem).
          update(item.id, { status: 'pendente', ultimaTentativa: new Date().toISOString() });
          await persist();
          emit();
          items.forEach((it) => it.status === 'pendente' && settle(it.id, { sent: false, queued: true }));
          break;
        }
        update(item.id, { status: 'erro', erro: error?.message || 'Não deu para salvar.' });
        await persist();
        emit();
        settle(item.id, { sent: false, error });
      }
    }
    if (touched.size) invalidateResources(...touched);
    scheduleRetry();
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/**
 * Coloca um lançamento na fila e já tenta mandar.
 * Retorna { sent: true, result } se o servidor respondeu em até `esperaMs`,
 * { sent: false, queued: true } se ficou esperando o servidor, ou { sent: false, error } se deu erro.
 */
export async function enqueue({ action, body, resources = [], tipo, titulo, valor = '', autor = '', esperaMs = 4000 }) {
  await loadOutbox();
  const item = {
    id: makeRequestId(),
    action,
    body,
    resources,
    tipo,
    titulo,
    valor,
    autor,
    criadoEm: new Date().toISOString(),
    status: 'pendente',
    tentativas: 0,
  };
  items = [...items, item];
  await persist();
  emit();
  const outcome = new Promise((resolve) => waiters.set(item.id, resolve));
  retryDelay = RETRY_MIN_MS;
  flushOutbox();
  const timeout = new Promise((resolve) => setTimeout(() => resolve({ sent: false, queued: true }), esperaMs));
  const res = await Promise.race([outcome, timeout]);
  if (res.queued) waiters.delete(item.id);
  return { ...res, id: item.id };
}

export async function retryItem(id) {
  await loadOutbox();
  update(id, { status: 'pendente', erro: '' });
  retryDelay = RETRY_MIN_MS;
  await persist();
  emit();
  return flushOutbox();
}

export async function removeItem(id) {
  await loadOutbox();
  const it = items.find((x) => x.id === id);
  if (it?.status === 'enviando') return false; // já está indo: não dá para cancelar no meio
  items = items.filter((x) => x.id !== id);
  await persist();
  emit();
  return true;
}

/** Itens da fila (opcional: só de um recurso, ex.: 'caixinha'). */
export function useOutbox(resource = '') {
  const [list, setList] = useState(items);
  useEffect(() => {
    listeners.add(setList);
    loadOutbox().then(() => setList(items.slice()));
    return () => listeners.delete(setList);
  }, []);
  return resource ? list.filter((it) => (it.resources || []).includes(resource)) : list;
}

function isVisible() {
  if (Platform.OS === 'web' && typeof document !== 'undefined') return document.visibilityState !== 'hidden';
  return AppState.currentState === 'active' || AppState.currentState === undefined;
}

/** Liga a fila: manda ao abrir, ao voltar para o app e quando o servidor responde de novo. */
export function OutboxProvider({ children }) {
  useEffect(() => {
    loadOutbox().then(() => flushOutbox());
    let wasOnline = true;
    const unsub = subscribeApiConnectionStatus((st) => {
      const online = st.online && !st.waking;
      if (online && !wasOnline) {
        retryDelay = RETRY_MIN_MS;
        flushOutbox();
      }
      wasOnline = online;
    });
    const onVisible = () => {
      if (!isVisible()) return;
      retryDelay = RETRY_MIN_MS;
      flushOutbox();
    };
    let sub = null;
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
    else sub = AppState.addEventListener('change', onVisible);
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('online', onVisible);
    return () => {
      unsub?.();
      if (Platform.OS === 'web' && typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
      else sub?.remove?.();
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.removeEventListener('online', onVisible);
    };
  }, []);
  return createElement(Fragment, null, children);
}
