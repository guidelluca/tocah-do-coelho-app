import { useCallback, useEffect, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppText, BottomSheet, Button, Card, Icon, IconButton, useFeedback } from './ui';
import { useTheme } from '../theme/ThemeContext';
import { useResident } from '../context/ResidentContext';
import { useMoradorPin } from '../context/MoradorPinContext';
import { ativarPush, desativarPush, ehIOS, getPushStatus, salvarPreferenciasPush, situacaoPush, testarFormatosPush, testarPush } from '../services/push';

const ADMIN_PUSH = 'GUILHERME';
const GRUPOS_TESTE = [
  { id: 'todos', label: 'Todos os formatos', icon: 'bell-badge-outline', n: 33 },
  { id: 'financas', label: 'Finanças', icon: 'cart-outline', n: 11 },
  { id: 'aluguel', label: 'Aluguel', icon: 'home-outline', n: 9 },
  { id: 'tarefas', label: 'Tarefas e lixo', icon: 'broom', n: 6 },
  { id: 'casa', label: 'Nilde e feed', icon: 'rabbit', n: 7 },
];
import { displayName, sameName } from '../utils/text';
import { formatRelativeTime } from '../utils/date';

const ICONES = { gastos: 'cart-outline', caixinha: 'piggy-bank-outline', tarefas: 'broom', avaliacao: 'star-outline', maquina: 'washing-machine', nilde: 'rabbit', feed: 'message-text-outline' };

/** Estado das notificações deste aparelho (para o sino e o cartão do Início). */
export function usePushSituacao() {
  const [situacao, setSituacao] = useState('carregando');
  const atualizar = useCallback(() => {
    situacaoPush().then(setSituacao).catch(() => setSituacao('sem_suporte'));
  }, []);
  useEffect(() => {
    atualizar();
  }, [atualizar]);
  return [situacao, atualizar];
}

function Passo({ n, children }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start', marginTop: spacing.sm }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <AppText variant="captionStrong" color="onPrimarySoft">{n}</AppText>
      </View>
      <AppText variant="body" style={{ flex: 1 }}>{children}</AppText>
    </View>
  );
}

/** Tela "Notificações no celular": ativar, escolher o que receber, testar e desligar. */
export function PushSheet({ visible, onClose, onChange }) {
  const { colors, spacing, radius } = useTheme();
  const { resident } = useResident();
  const { comPin } = useMoradorPin();
  const { toast, toastError } = useFeedback();
  const [situacao, setSituacao] = useState('carregando');
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState('');

  const carregar = useCallback(async () => {
    const s = await situacaoPush().catch(() => 'sem_suporte');
    setSituacao(s);
    if (s === 'sem_suporte' || s === 'ios_instalar') return;
    try {
      setStatus(await getPushStatus(resident));
    } catch {
      setStatus(null);
    }
  }, [resident]);

  useEffect(() => {
    if (visible) carregar();
  }, [visible, carregar]);

  const ativar = async () => {
    setBusy('ativar');
    try {
      await comPin(resident, (moradorToken) => ativarPush({ usuario: resident, moradorToken, publicKey: status?.publicKey, prefs: status?.prefs }));
      await AsyncStorage.setItem('@tocah_push_convite', 'visto').catch(() => {});
      toast('Notificações ativadas! Mandei uma de teste. 🐰', 'success');
      await testarPush().catch(() => {});
      await carregar();
      onChange?.();
    } catch (e) {
      if (e?.code !== 'PIN_CANCELADO') toastError(e, 'Não deu para ativar.');
      await carregar();
    } finally {
      setBusy('');
    }
  };

  const trocar = async (id, valor) => {
    const prefs = { ...(status?.prefs || {}), [id]: valor };
    setStatus((s) => ({ ...s, prefs }));
    try {
      await salvarPreferenciasPush({ [id]: valor });
    } catch (e) {
      toastError(e, 'Não deu para salvar.');
      carregar();
    }
  };

  const testar = async () => {
    setBusy('teste');
    try {
      await testarPush();
      toast('Mandei uma notificação de teste. Deve chegar em segundos.', 'success');
    } catch (e) {
      toastError(e, 'Não deu para testar.');
    } finally {
      setBusy('');
    }
  };

  const testarFormatos = async (grupo) => {
    setBusy(`fmt-${grupo}`);
    try {
      const r = await testarFormatosPush(grupo);
      toast(r?.message || 'Mandando as notificações de teste.', 'success');
    } catch (e) {
      toastError(e, 'Não deu para mandar os testes.');
    } finally {
      setBusy('');
    }
  };

  const desligar = async () => {
    setBusy('desligar');
    try {
      await desativarPush();
      toast('Notificações desligadas neste celular.', 'info');
      await carregar();
      onChange?.();
    } finally {
      setBusy('');
    }
  };

  const ativo = situacao === 'ativo' && status?.inscrito;

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Notificações no celular" subtitle={resident ? `Avisos da casa para ${displayName(resident)}` : 'Avisos da casa'}>
      {situacao === 'carregando' && <AppText color="textMuted">Carregando…</AppText>}

      {situacao === 'ios_instalar' && (
        <Card variant="primary" style={{ marginBottom: spacing.md }}>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
            <Icon name="cellphone-arrow-down" size={26} color="onPrimarySoft" />
            <AppText variant="bodyStrong" color="onPrimarySoft" style={{ flex: 1 }}>No iPhone, primeiro instale o app na Tela de Início</AppText>
          </View>
          <Passo n={1}>Abra este app no <AppText variant="bodyStrong">Safari</AppText>.</Passo>
          <Passo n={2}>Toque em <AppText variant="bodyStrong">Compartilhar</AppText> (o quadrado com a seta para cima).</Passo>
          <Passo n={3}>Escolha <AppText variant="bodyStrong">Adicionar à Tela de Início</AppText> e depois <AppText variant="bodyStrong">Adicionar</AppText>.</Passo>
          <Passo n={4}>Abra o app pelo ícone do coelho e volte aqui para ativar.</Passo>
          <AppText variant="caption" color="onPrimarySoft" style={{ marginTop: spacing.md }}>Precisa do iOS 16.4 ou mais novo. Enquanto isso, os avisos continuam chegando por e-mail.</AppText>
        </Card>
      )}

      {situacao === 'sem_suporte' && (
        <Card style={{ marginBottom: spacing.md }}>
          <AppText variant="bodyStrong">Este navegador não recebe notificações</AppText>
          <AppText variant="body" color="textMuted" style={{ marginTop: spacing.xs }}>
            {ehIOS() ? 'Atualize o iPhone para o iOS 16.4 ou mais novo e instale o app na Tela de Início.' : 'Abra o app no Chrome (Android) ou no Safari do iPhone instalado na Tela de Início.'}
          </AppText>
        </Card>
      )}

      {situacao === 'bloqueado' && (
        <Card style={{ marginBottom: spacing.md, borderWidth: 1, borderColor: colors.warning }}>
          <AppText variant="bodyStrong">As notificações estão bloqueadas neste celular</AppText>
          <AppText variant="body" color="textMuted" style={{ marginTop: spacing.xs }}>
            {ehIOS() ? 'Ajustes → Notificações → Tocah → Permitir Notificações. Depois volte aqui.' : 'Toque no cadeado ao lado do endereço → Permissões → Notificações → Permitir. Depois volte aqui.'}
          </AppText>
          <Button label="Já liberei, conferir" variant="outline" size="sm" onPress={carregar} style={{ marginTop: spacing.md, alignSelf: 'flex-start' }} />
        </Card>
      )}

      {(situacao === 'pode_ativar' || (situacao === 'ativo' && !status?.inscrito)) && (
        <Card variant="primary" style={{ marginBottom: spacing.md }}>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center', marginBottom: spacing.sm }}>
            <Icon name="bell-ring-outline" size={28} color="onPrimarySoft" />
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong" color="onPrimarySoft">Receba os avisos da casa no celular</AppText>
              <AppText variant="caption" color="onPrimarySoft">Gasto novo, quem te deve, sua vez da máquina, tarefa, Nilde… mesmo com o app fechado.</AppText>
            </View>
          </View>
          <Button label={busy === 'ativar' ? 'Ativando…' : 'Ativar notificações'} icon="bell-plus-outline" onPress={ativar} disabled={!!busy || !resident} />
        </Card>
      )}

      {ativo && status?.dono && !sameName(status.dono, resident) && (
        <Card variant="primary" style={{ marginBottom: spacing.md }}>
          <AppText variant="bodyStrong" color="onPrimarySoft">Este celular recebe os avisos de {displayName(status.dono)}</AppText>
          <AppText variant="caption" color="onPrimarySoft" style={{ marginTop: spacing.xs }}>
            Você está vendo o perfil de {displayName(resident)}, mas as notificações deste aparelho continuam indo para {displayName(status.dono)}. Só passe para {displayName(resident)} se o celular for dele.
          </AppText>
          <Button label={busy === 'ativar' ? 'Passando…' : `Passar para ${displayName(resident)}`} variant="outline" size="sm" onPress={ativar} disabled={!!busy} style={{ marginTop: spacing.md, alignSelf: 'flex-start' }} />
        </Card>
      )}

      {ativo && (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md }}>
            <Icon name="check-circle" size={20} color="success" />
            <AppText variant="bodyStrong" style={{ flex: 1 }}>Ativadas neste celular</AppText>
            <Button label={busy === 'teste' ? 'Enviando…' : 'Testar'} size="sm" variant="outline" onPress={testar} disabled={!!busy} />
          </View>
          <AppText variant="captionStrong" color="textMuted" style={{ marginBottom: spacing.xs }}>O QUE VOCÊ QUER RECEBER</AppText>
          <Card padding="sm" style={{ marginBottom: spacing.md }}>
            {(status?.categorias || []).map((c, i) => (
              <Pressable
                key={c.id}
                onPress={() => trocar(c.id, !status.prefs[c.id])}
                accessibilityRole="switch"
                accessibilityState={{ checked: !!status.prefs[c.id] }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, borderTopWidth: i ? 1 : 0, borderColor: colors.border }}
              >
                <View style={{ width: 34, height: 34, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={ICONES[c.id] || 'bell-outline'} size={18} color="onPrimarySoft" />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyStrong">{c.label}</AppText>
                  <AppText variant="caption" color="textMuted">{c.desc}</AppText>
                </View>
                <Switch value={!!status.prefs[c.id]} onValueChange={(v) => trocar(c.id, v)} trackColor={{ true: colors.primary, false: colors.borderStrong }} thumbColor={colors.surface} />
              </Pressable>
            ))}
          </Card>
          {(status?.aparelhos || []).length > 1 && (
            <AppText variant="caption" color="textMuted" style={{ marginBottom: spacing.md }}>
              Também ativado em: {status.aparelhos.filter((a) => !a.este).map((a) => a.aparelho || 'outro aparelho').join(', ')}.
            </AppText>
          )}
          <Button label={busy === 'desligar' ? 'Desligando…' : 'Desligar neste celular'} variant="ghost" icon="bell-off-outline" onPress={desligar} disabled={!!busy} />
        </>
      )}

      {ativo && sameName(resident, ADMIN_PUSH) && (
        <View style={{ marginTop: spacing.lg }}>
          <AppText variant="overline" color="textMuted" style={{ marginBottom: spacing.xs }}>Testes (só admin)</AppText>
          <AppText variant="caption" color="textMuted" style={{ marginBottom: spacing.sm }}>
            Manda cada formato de aviso, com "[teste]" na frente, só para os seus aparelhos. Feche o app ou bloqueie a tela para ver como chega.
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {GRUPOS_TESTE.map((g) => (
              <Button
                key={g.id}
                label={busy === `fmt-${g.id}` ? 'Mandando…' : `${g.label} (${g.n})`}
                icon={g.icon}
                size="sm"
                variant={g.id === 'todos' ? 'primary' : 'outline'}
                onPress={() => testarFormatos(g.id)}
                disabled={!!busy}
                full={g.id === 'todos'}
              />
            ))}
          </View>
        </View>
      )}

      {!!status?.casa?.length && (
        <View style={{ marginTop: spacing.lg }}>
          <AppText variant="overline" color="textMuted" style={{ marginBottom: spacing.xs }}>Quem tem o app na casa</AppText>
          {status.casa.map((p) => {
            const ligado = p.aparelhos.length > 0;
            const apps = p.apps || [];
            return (
              <View key={p.nome} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: 6 }}>
                <Icon name={ligado ? 'bell-check-outline' : apps.length ? 'cellphone' : 'cellphone-off'} size={18} color={ligado ? 'success' : apps.length ? 'warning' : 'textMuted'} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyStrong">{displayName(p.nome)}</AppText>
                  {apps.length ? (
                    apps.map((a, i) => (
                      <AppText key={i} variant="caption" color="textMuted">
                        {[a.aparelho || 'Aparelho', a.instalado ? 'instalado na tela' : 'pelo navegador', `notificações ${a.notificacoes || '?'}`, a.ultimoAcesso ? `abriu ${formatRelativeTime(a.ultimoAcesso)}` : ''].filter(Boolean).join(' · ')}
                      </AppText>
                    ))
                  ) : (
                    <AppText variant="caption" color="textMuted">
                      {ligado ? `Notificações: ${p.aparelhos.join(' · ')}` : 'Ainda não abriu o app desde a atualização'}
                    </AppText>
                  )}
                  {!ligado && apps.length > 0 && (
                    <AppText variant="caption" color="warning">Tem o app, mas não recebe notificações com ele fechado</AppText>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </BottomSheet>
  );
}

/** Convite no Início: aparece até a pessoa ativar ou dispensar. */
export function PushConviteCard({ onOpen }) {
  const { spacing } = useTheme();
  const [situacao, atualizar] = usePushSituacao();
  const [dispensado, setDispensado] = useState(true);
  useEffect(() => {
    AsyncStorage.getItem('@tocah_push_convite').then((v) => setDispensado(!!v)).catch(() => setDispensado(false));
  }, []);
  if (dispensado || !['pode_ativar', 'ios_instalar'].includes(situacao)) return null;
  const fechar = () => {
    setDispensado(true);
    AsyncStorage.setItem('@tocah_push_convite', 'dispensado').catch(() => {});
  };
  return (
    <Card variant="primary" onPress={() => onOpen?.(atualizar)} style={{ marginBottom: spacing.md }} accessibilityLabel="Ativar notificações no celular">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Icon name="bell-ring-outline" size={26} color="onPrimarySoft" />
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong" color="onPrimarySoft">Avisos da casa no celular</AppText>
          <AppText variant="caption" color="onPrimarySoft">
            {situacao === 'ios_instalar' ? 'No iPhone: instale o app na Tela de Início e ative. Toque para ver como.' : 'Gasto novo, sua vez da máquina, tarefas… Toque para ativar.'}
          </AppText>
        </View>
        <IconButton icon="close" onPress={fechar} accessibilityLabel="Dispensar" size="sm" />
      </View>
    </Card>
  );
}

export { formatRelativeTime };
