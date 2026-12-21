import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Screen } from '../components/Screen';
import { MyTaskCard } from '../components/MyTaskCard';
import { MaquinaCard } from '../components/MaquinaCard';
import { AusenciasCard } from '../components/Ausencias';
import { AppText, Avatar, Card, EmptyState, Icon, ListRow, SkeletonCard } from '../components/ui';
import { useResident } from '../context/ResidentContext';
import { useTheme } from '../theme/ThemeContext';
import { useEscala, useNilde } from '../data/hooks';
import { invalidateResources, useSyncInfo } from '../data/store';
import { weekRangeLabel } from '../utils/date';
import { displayName, sameName } from '../utils/text';

/** Tarefas: sua tarefa, a escala da casa na semana, máquina de lavar e Nilde. */
export function TasksScreen() {
  const navigation = useNavigation();
  const { spacing } = useTheme();
  const { resident } = useResident();
  const escala = useEscala();
  const nilde = useNilde();
  const { serverWeek } = useSyncInfo();

  const list = Array.isArray(escala.data) ? escala.data : [];
  const nildeToday = nilde.data ? Object.keys(nilde.data.log?.[nilde.data.today] || {}).length : null;

  const refresh = () => {
    invalidateResources('feed', 'escala', 'ausencias');
    return escala.refresh();
  };

  return (
    <Screen title="Tarefas" subtitle={serverWeek ? `Tarefas · ${weekRangeLabel(serverWeek)}` : 'Tarefas'} onRefresh={refresh}>
      <MyTaskCard />
      <AusenciasCard />

      <Card style={{ marginBottom: spacing.md }}>
        <AppText variant="heading" style={{ marginBottom: spacing.sm }}>A casa nesta semana</AppText>
        {escala.loading && !list.length && <SkeletonCard lines={3} />}
        {!escala.loading && !list.length && <EmptyState icon="calendar-blank-outline" title="Escala vazia" message="A escala da semana aparece aqui assim que for publicada na planilha." compact />}
        {list.map((item, i) => {
          const me = sameName(item.nome, resident);
          return (
            <ListRow
              key={`${item.nome}-${i}`}
              left={<Avatar name={item.nome} size={44} />}
              title={me ? `${displayName(item.nome)} (você)` : displayName(item.nome)}
              subtitle={`${item.tarefa || 'Sem tarefa'}${item.prazo ? ` · até ${String(item.prazo).toLowerCase()}` : ''}`}
            />
          );
        })}
      </Card>

      <MaquinaCard />

      <Card onPress={() => navigation.navigate('Nilde')} variant="primary" accessibilityLabel="Abrir Nilde">
        <View style={[styles.row, { gap: spacing.md }]}>
          <Icon name="rabbit" size={28} color="onPrimarySoft" />
          <View style={{ flex: 1 }}>
            <AppText variant="bodyStrong" color="onPrimarySoft">Nilde (todo dia)</AppText>
            <AppText variant="caption" color="onPrimarySoft">{nildeToday === null ? 'Feno à vontade, água fresca e 3 checks por dia.' : `Hoje: ${nildeToday} de 3 refeições registradas`}</AppText>
          </View>
          <Icon name="chevron-right" color="onPrimarySoft" />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
