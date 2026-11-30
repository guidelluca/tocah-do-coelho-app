import { View } from 'react-native';
import { AppText, Card, Icon, MoneyText } from './ui';
import { useTheme } from '../theme/ThemeContext';
import { removeItem, retryItem, useOutbox } from '../data/outbox';
import { useConnectionStatus } from './ui';
import { formatTime } from '../utils/date';
import { displayName } from '../utils/text';

/** Soma do que está esperando na fila (para mostrar o saldo "com os pendentes"). */
export function somaPendente(fila) {
  return fila
    .filter((it) => it.status !== 'erro')
    .reduce((acc, it) => acc + (it.tipo === 'saida' ? -1 : 1) * Math.abs(Number(String(it.valor || '0').replace(',', '.')) || 0), 0);
}

const ICONES = { gasto: 'cart-outline', divisao: 'account-group-outline', acerto: 'handshake-outline', entrada: 'arrow-down', saida: 'arrow-up' };

/**
 * Lançamentos guardados no aparelho que ainda não chegaram na planilha.
 * resource: 'finance' ou 'caixinha' (mostra só os daquele lugar). Some quando a fila está vazia.
 */
export function FilaCard({ resource = '', style }) {
  const { colors, spacing, radius } = useTheme();
  const fila = useOutbox(resource);
  const status = useConnectionStatus();
  if (!fila.length) return null;
  const comErro = fila.filter((it) => it.status === 'erro');
  const esperando = fila.length - comErro.length;
  const enviando = fila.some((it) => it.status === 'enviando');

  return (
    <Card style={[{ marginBottom: spacing.md, borderWidth: 1, borderColor: comErro.length ? colors.danger : colors.warning }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm }}>
        <Icon name={comErro.length ? 'alert-circle-outline' : 'cloud-upload-outline'} size={22} color={comErro.length ? 'danger' : 'warning'} />
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong">
            {esperando ? `${esperando} lançamento${esperando > 1 ? 's' : ''} indo para a planilha` : 'Lançamento com erro'}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {esperando
              ? enviando && status.online && !status.waking
                ? 'Enviando para a planilha…'
                : 'Já está salvo no seu celular. Vai sozinho assim que o servidor acordar, pode até fechar o app.'
              : 'O servidor recusou. Confira e tente de novo, ou apague.'}
          </AppText>
        </View>
      </View>
      {fila.map((it) => {
        const erro = it.status === 'erro';
        return (
          <View
            key={it.id}
            style={{ flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: erro ? colors.dangerSoft : colors.surfaceAlt, marginTop: spacing.xs }}
          >
            <View style={{ paddingTop: 2 }}>
              <Icon name={ICONES[it.tipo] || 'note-outline'} size={18} color={erro ? 'danger' : 'textMuted'} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <AppText variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>{it.titulo}</AppText>
                {!!it.valor && <MoneyText value={it.tipo === 'saida' ? -Math.abs(Number(it.valor)) : it.valor} variant="bodyStrong" color={it.tipo === 'saida' ? 'danger' : 'text'} />}
              </View>
              <AppText variant="caption" color={erro ? 'danger' : 'textMuted'}>
                {erro ? it.erro : `${it.status === 'enviando' ? 'Enviando' : 'Esperando o servidor'} · lançado às ${formatTime(it.criadoEm)}${it.autor ? ` por ${displayName(it.autor)}` : ''}`}
              </AppText>
              {it.status !== 'enviando' && (
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.lg, marginTop: spacing.xs }}>
                  {erro && <AppText variant="captionStrong" color="primary" onPress={() => retryItem(it.id)} accessibilityRole="button">Tentar de novo</AppText>}
                  <AppText variant="captionStrong" color={erro ? 'danger' : 'textMuted'} onPress={() => removeItem(it.id)} accessibilityRole="button" accessibilityLabel={`Cancelar ${it.titulo}`}>
                    {erro ? 'Apagar' : 'Cancelar'}
                  </AppText>
                </View>
              )}
            </View>
          </View>
        );
      })}
    </Card>
  );
}
