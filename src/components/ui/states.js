import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { getApiConnectionStatus, subscribeApiConnectionStatus } from '../../services/api';
import { formatDateTime } from '../../utils/date';
import { Icon } from './Icon';
import { AppText, Button } from './primitives';

export function EmptyState({ icon = 'rabbit', title, message, actionLabel, onAction, compact }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={[styles.empty, { paddingVertical: compact ? spacing.lg : spacing.xxxl, gap: spacing.sm }]}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
        <Icon name={icon} size={28} color="primary" />
      </View>
      {!!title && <AppText variant="heading" center>{title}</AppText>}
      {!!message && <AppText variant="caption" color="textMuted" center style={{ maxWidth: 280 }}>{message}</AppText>}
      {!!actionLabel && <Button label={actionLabel} onPress={onAction} variant="secondary" size="sm" style={{ marginTop: spacing.sm }} />}
    </View>
  );
}

export function Skeleton({ width = '100%', height = 14, radius: r = 8, style }) {
  const { colors } = useTheme();
  const pulse = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={[{ width, height, borderRadius: r, backgroundColor: colors.skeleton, opacity: pulse }, style]} />;
}

export function SkeletonCard({ lines = 3 }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border }}>
      <Skeleton width="40%" height={12} />
      <Skeleton width="70%" height={24} />
      {Array.from({ length: Math.max(0, lines - 2) }).map((_, i) => <Skeleton key={i} width={`${90 - i * 15}%`} />)}
    </View>
  );
}

export function useConnectionStatus() {
  const [status, setStatus] = useState(() => getApiConnectionStatus());
  useEffect(() => subscribeApiConnectionStatus(setStatus), []);
  return status;
}

/** Faixa de status: "acordando o servidor" (Render grátis), offline com cache, ou sem conexão. */
export function OfflineBanner({ onRetry, style }) {
  const status = useConnectionStatus();
  const { colors, radius, spacing } = useTheme();
  if (status.online && !status.waking) return null;
  const waking = status.online && status.waking;
  const salvoEm = status.cachedAt ? ` de ${formatDateTime(status.cachedAt)}` : '';
  const semInternet = Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
  if (waking || status.source === 'cache') {
    const acordando = waking || !semInternet;
    // Discreto: o app já mostra o que tinha salvo e aceita lançamentos (vão pela fila).
    return (
      <View style={[styles.pill, { backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingVertical: spacing.xs + 2, paddingHorizontal: spacing.md, marginBottom: spacing.md }, style]} accessibilityRole="text">
        <Icon name="sync" size={14} color="textMuted" />
        <AppText variant="caption" color="textMuted" style={{ flex: 1 }} numberOfLines={2}>
          {acordando ? `Atualizando… mostrando o que já estava salvo${salvoEm}. Pode lançar normalmente.` : `Sem internet agora · dados salvos${salvoEm}. O que você lançar vai depois.`}
        </AppText>
        {!acordando && !!onRetry && (
          <AppText variant="captionStrong" color="primary" onPress={onRetry} accessibilityRole="button">Tentar</AppText>
        )}
      </View>
    );
  }
  return (
    <View style={[styles.banner, { backgroundColor: colors.warningSoft, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md }, style]} accessibilityRole="alert">
      <Icon name="cloud-off-outline" size={20} color="onWarningSoft" />
      <View style={{ flex: 1 }}>
        <AppText variant="captionStrong" color="onWarningSoft">Sem conexão com o servidor</AppText>
        <AppText variant="caption" color="onWarningSoft">Confira sua internet. O que você lançar fica salvo no celular e vai depois.</AppText>
      </View>
      {!!onRetry && <Button label="Tentar" size="sm" variant="outline" onPress={onRetry} />}
    </View>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <EmptyState
      icon="alert-circle-outline"
      title="Não deu para carregar"
      message={error?.message || 'Tente de novo em instantes.'}
      actionLabel={onRetry ? 'Tentar de novo' : undefined}
      onAction={onRetry}
    />
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', justifyContent: 'center' },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
