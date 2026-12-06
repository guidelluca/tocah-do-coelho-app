import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, Icon, useFeedback } from './ui';
import { useTheme } from '../theme/ThemeContext';
import { useResident } from '../context/ResidentContext';
import { useMoradorPin } from '../context/MoradorPinContext';
import { ativarPush, ehIOS, getPushStatus, situacaoPush, testarPush } from '../services/push';
import { displayName } from '../utils/text';

// "Agora não" vale só até fechar o app: na próxima abertura a tela volta.
let puladoNestaSessao = false;

function Passo({ n, children }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start', marginTop: spacing.md }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
        <AppText variant="captionStrong" style={{ color: '#fff' }}>{n}</AppText>
      </View>
      <AppText variant="body" style={{ flex: 1, paddingTop: 3 }}>{children}</AppText>
    </View>
  );
}

/**
 * Tela cheia que aparece ao abrir o app enquanto este aparelho não recebe notificações.
 * Só some quando ativar (ou com "Agora não", que vale só até fechar o app).
 */
export function PushGate() {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const { ready, hasChosen, resident } = useResident();
  const { comPin } = useMoradorPin();
  const { toast, toastError } = useFeedback();
  const [situacao, setSituacao] = useState('carregando');
  const [inscrito, setInscrito] = useState(null);
  const [pulado, setPulado] = useState(puladoNestaSessao);
  const [busy, setBusy] = useState(false);

  const conferir = useCallback(async () => {
    const s = await situacaoPush().catch(() => 'sem_suporte');
    setSituacao(s);
    if (s === 'ativo' && resident) {
      try {
        const st = await getPushStatus(resident);
        setInscrito(!!st?.inscrito);
      } catch {
        setInscrito(true); // sem servidor agora: não trava o app por isso
      }
    }
  }, [resident]);

  useEffect(() => {
    if (ready && hasChosen) conferir();
  }, [ready, hasChosen, conferir]);

  // Voltou dos Ajustes do iPhone: confere de novo sozinho.
  useEffect(() => {
    const sub = AppState.addEventListener?.('change', (st) => st === 'active' && conferir());
    return () => sub?.remove?.();
  }, [conferir]);

  if (Platform.OS !== 'web' || !ready || !hasChosen || pulado) return null;
  const precisa = situacao === 'pode_ativar' || situacao === 'ios_instalar' || situacao === 'bloqueado' || (situacao === 'ativo' && inscrito === false);
  if (!precisa) return null;

  const ativar = async () => {
    setBusy(true);
    try {
      const st = await getPushStatus(resident).catch(() => null);
      await comPin(resident, (moradorToken) => ativarPush({ usuario: resident, moradorToken, publicKey: st?.publicKey, prefs: st?.prefs }));
      toast('Notificações ativadas! Mandei uma de teste. 🐰', 'success');
      testarPush().catch(() => {});
      setSituacao('ativo');
      setInscrito(true);
    } catch (e) {
      if (e?.code !== 'PIN_CANCELADO') toastError(e, 'Não deu para ativar. Tente de novo.');
      conferir();
    } finally {
      setBusy(false);
    }
  };

  const pular = () => {
    puladoNestaSessao = true;
    setPulado(true);
  };

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, zIndex: 50 }]}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl, maxWidth: 480, width: '100%', alignSelf: 'center', flexGrow: 1 }}>
        <View style={{ alignItems: 'center', marginBottom: spacing.lg }}>
          <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md }}>
            <Icon name="bell-ring-outline" size={42} color="primary" />
          </View>
          <AppText variant="title" style={{ textAlign: 'center' }}>
            {displayName(resident)}, ative as notificações
          </AppText>
          <AppText variant="body" color="textMuted" style={{ textAlign: 'center', marginTop: spacing.sm }}>
            Os avisos da casa chegam pelo celular, mesmo com o app fechado: gasto novo, quem te deve, aluguel, sua tarefa, o lixo do dia, sua vez da máquina e a Nilde.
          </AppText>
        </View>

        {situacao === 'ios_instalar' && (
          <View>
            <AppText variant="bodyStrong">No iPhone, primeiro instale o app na Tela de Início:</AppText>
            <Passo n={1}>Toque em <AppText variant="bodyStrong">Compartilhar</AppText> (o quadrado com a seta para cima, embaixo no Safari).</Passo>
            <Passo n={2}>Escolha <AppText variant="bodyStrong">Adicionar à Tela de Início</AppText> e depois <AppText variant="bodyStrong">Adicionar</AppText>.</Passo>
            <Passo n={3}>Feche o Safari e abra o app pelo <AppText variant="bodyStrong">ícone do coelho</AppText>. Lá aparece o botão para ativar.</Passo>
            <AppText variant="caption" color="textMuted" style={{ marginTop: spacing.md }}>Pelo Safari o iPhone não deixa receber notificações. Precisa do iOS 16.4 ou mais novo.</AppText>
          </View>
        )}

        {situacao === 'bloqueado' && (
          <View>
            <AppText variant="bodyStrong">As notificações estão bloqueadas neste celular. Para liberar:</AppText>
            {ehIOS() ? (
              <>
                <Passo n={1}>Abra <AppText variant="bodyStrong">Ajustes → Notificações</AppText>.</Passo>
                <Passo n={2}>Toque em <AppText variant="bodyStrong">República Tocah do Coelho</AppText> e ligue <AppText variant="bodyStrong">Permitir Notificações</AppText>.</Passo>
                <Passo n={3}>Volte para o app e toque em conferir.</Passo>
              </>
            ) : (
              <>
                <Passo n={1}>Toque no cadeado (ou nos três pontinhos) ao lado do endereço.</Passo>
                <Passo n={2}>Em <AppText variant="bodyStrong">Permissões → Notificações</AppText>, escolha <AppText variant="bodyStrong">Permitir</AppText>.</Passo>
                <Passo n={3}>Volte e toque em conferir.</Passo>
              </>
            )}
            <Button label="Já liberei, conferir" icon="refresh" onPress={conferir} full style={{ marginTop: spacing.lg }} />
          </View>
        )}

        {(situacao === 'pode_ativar' || (situacao === 'ativo' && inscrito === false)) && (
          <View>
            <Button label={busy ? 'Ativando…' : 'Ativar notificações'} icon="bell-plus-outline" size="lg" onPress={ativar} disabled={busy} full />
            <AppText variant="caption" color="textMuted" style={{ textAlign: 'center', marginTop: spacing.sm }}>
              Quando o celular perguntar, toque em <AppText variant="captionStrong">Permitir</AppText>. Dá para escolher o que receber depois, no sino.
            </AppText>
          </View>
        )}

        <View style={{ flex: 1 }} />
        <Button label="Agora não" variant="ghost" size="sm" onPress={pular} style={{ marginTop: spacing.xl, alignSelf: 'center', opacity: 0.6 }} />
      </ScrollView>
    </View>
  );
}
