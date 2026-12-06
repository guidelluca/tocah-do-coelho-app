import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useResident } from '../context/ResidentContext';
import { useMoradorToken } from '../context/MoradorPinContext';
import { garantirManifest, pushSuportado, registrarAcessoApp, registrarServiceWorker, sincronizarPush, telaDaUrl } from '../services/push';

const TELAS = ['Inicio', 'Financas', 'Tarefas', 'Nilde', 'Feed'];

/**
 * Liga o app às notificações: manifest (para instalar na tela de início), service worker,
 * abrir a tela certa ao tocar numa notificação e manter a inscrição do celular em dia.
 */
export function PushBridge({ navigationRef }) {
  const { resident, ready } = useResident();
  const token = useMoradorToken(resident);

  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    garantirManifest();
    if (!pushSuportado()) return undefined;
    registrarServiceWorker().catch(() => {});

    const irPara = (tela) => {
      if (!TELAS.includes(tela)) return;
      const tentar = (n) => {
        if (navigationRef.isReady()) navigationRef.navigate(tela, tela === 'Tarefas' ? { tab: 'semana', at: Date.now() } : undefined);
        else if (n > 0) setTimeout(() => tentar(n - 1), 300);
      };
      tentar(20);
    };

    // Aberto por uma notificação (?abrir=Financas): vai para a tela e limpa o endereço.
    const inicial = telaDaUrl(window.location.href);
    if (inicial) {
      irPara(inicial);
      try {
        const u = new URL(window.location.href);
        u.searchParams.delete('abrir');
        window.history.replaceState(null, '', u.pathname + u.search + u.hash);
      } catch {
        // ignora
      }
    }
    // App já aberto: o service worker manda a tela por mensagem.
    const onMsg = (event) => {
      if (event?.data?.type === 'tocah:abrir') irPara(telaDaUrl(event.data.url));
    };
    navigator.serviceWorker.addEventListener('message', onMsg);
    return () => navigator.serviceWorker.removeEventListener('message', onMsg);
  }, [navigationRef]);

  useEffect(() => {
    if (!ready || !resident) return;
    // Primeiro descobre de quem é o aparelho (sincronizar), depois registra o acesso.
    Promise.resolve(sincronizarPush(resident, token)).catch(() => {}).then(() => setTimeout(() => registrarAcessoApp(resident), 3000));
  }, [ready, resident, token]);

  return null;
}
