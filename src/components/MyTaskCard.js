import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useResident } from '../context/ResidentContext';
import { useTheme } from '../theme/ThemeContext';
import { useMyTask } from '../data/hooks';
import { AppText, Avatar, Card, SkeletonCard } from './ui';

/** "Sua tarefa da semana" (Início e Tarefas): só mostra a tarefa da escala, sem foto nem avaliação. */
export function MyTaskCard({ style }) {
  const { resident } = useResident();
  const { spacing, radius, colors } = useTheme();
  const [open, setOpen] = useState(false);
  const task = useMyTask(resident);
  if (task.loading && !task.data) return <SkeletonCard lines={2} />;
  const t = task.data || {};
  return (
    <Card style={[{ marginBottom: spacing.md }, style]}>
      <AppText variant="overline" color="textMuted">Sua tarefa da semana</AppText>
      <View style={[styles.row, { gap: spacing.md, marginTop: spacing.sm }]}>
        <Avatar name={resident} size={48} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="title">{t.tarefaNome || 'Sem tarefa na escala'}</AppText>
          {!!(t.prazo || t.frequencia) && !!t.tarefaNome && (
            <AppText variant="captionStrong" color="primary">{[t.prazo && `Até ${String(t.prazo).toLowerCase()}`, t.frequencia].filter(Boolean).join(' · ')}</AppText>
          )}
        </View>
      </View>
      {!!t.descricao && !!t.tarefaNome && (
        <AppText variant="caption" color="textMuted" style={{ marginTop: spacing.sm }} numberOfLines={open ? undefined : 3}>{t.descricao}</AppText>
      )}
      {!!t.extra && (
        <View style={{ marginTop: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.dangerSoft }}>
          <AppText variant="captionStrong" color="onDangerSoft">Extra da semana: {t.extra}</AppText>
          {!!t.extraDescricao && <AppText variant="caption" color="onDangerSoft" numberOfLines={open ? undefined : 2}>{t.extraDescricao}</AppText>}
        </View>
      )}
      {(String(t.descricao || '').length > 140 || !!t.extraDescricao) && (
        <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" style={{ minHeight: 32, justifyContent: 'center' }}>
          <AppText variant="captionStrong" color="primary">{open ? 'Mostrar menos' : 'Ver descrição completa'}</AppText>
        </Pressable>
      )}
      {!t.tarefaNome && !task.loading && (
        <AppText variant="caption" color="textMuted" style={{ marginTop: spacing.sm }}>Seu nome não aparece na escala desta semana da planilha.</AppText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
