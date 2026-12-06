import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { AppText, Button, Icon, useFeedback } from './ui';
import { useTheme } from '../theme/ThemeContext';
import { getAction, postAction } from '../services/api';

/**
 * "Já paguei" no cartão do aluguel: quem marca para de receber os lembretes de pagamento do mês
 * (são 4 no dia do vencimento). Fica guardado na aba PushEstado.
 */
export function AluguelPago({ resident }) {
  const { spacing } = useTheme();
  const { toast, toastError } = useFeedback();
  const [pagos, setPagos] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let vivo = true;
    getAction('getAluguelPagos', {}, { cache: false })
      .then((r) => vivo && setPagos(r.pagos || []))
      .catch(() => vivo && setPagos([]));
    return () => {
      vivo = false;
    };
  }, []);

  if (!resident || pagos === null) return null;
  const pago = pagos.includes(resident);

  const marcar = async (valor) => {
    setBusy(true);
    try {
      const r = await postAction('marcarAluguelPago', { usuario: resident, pago: valor });
      setPagos(r.pagos || []);
      toast(valor ? 'Anotado. Os lembretes de pagamento param para você neste mês.' : 'Desmarcado.', valor ? 'success' : 'info');
    } catch (e) {
      toastError(e, 'Não deu para salvar.');
    } finally {
      setBusy(false);
    }
  };

  return pago ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md }}>
      <Icon name="check-circle" size={18} color="success" />
      <AppText variant="bodyStrong" color="success" style={{ flex: 1 }}>Você marcou o aluguel como pago</AppText>
      <AppText variant="captionStrong" color="textMuted" onPress={() => !busy && marcar(false)} accessibilityRole="button">Desfazer</AppText>
    </View>
  ) : (
    <Button label={busy ? 'Salvando…' : 'Já paguei o aluguel'} icon="check" size="sm" variant="outline" onPress={() => marcar(true)} disabled={busy} style={{ marginTop: spacing.md, alignSelf: 'flex-start' }} />
  );
}
