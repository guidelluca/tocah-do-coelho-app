import { useState } from 'react';
import { View } from 'react-native';
import { getCaixinhaStatement, queryFor } from '../services/api';
import { enqueue, useOutbox } from '../data/outbox';
import { FilaCard, somaPendente } from './FilaCard';
import { invalidateResources, useResource } from '../data/store';
import { useResident } from '../context/ResidentContext';
import { useTheme } from '../theme/ThemeContext';
import { formatMoneyInput, toNumber, toSheetMoney } from '../utils/money';
import { AppText, BottomSheet, Button, Divider, EmptyState, Icon, MoneyText, Segmented, SkeletonCard, TextField, useFeedback } from './ui';

export function CaixinhaSheet({ visible, onClose, saldo }) {
  const { spacing, colors, radius } = useTheme();
  const { resident } = useResident();
  const { toast, toastError } = useFeedback();
  const statement = useResource('caixinhaStatement', getCaixinhaStatement, { resources: ['caixinha'], cacheQuery: queryFor('getCaixinhaStatement'), enabled: visible });
  const filaCaixinha = useOutbox('caixinha');
  const pendente = somaPendente(filaCaixinha);
  const [mode, setMode] = useState('extrato');
  const [tipo, setTipo] = useState('entrada');
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [obs, setObs] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const submit = async () => {
    const nextErrors = {};
    if (!descricao.trim()) nextErrors.descricao = 'Diga o que foi.';
    if (!toNumber(valor)) nextErrors.valor = 'Informe o valor.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setSaving(true);
    try {
      const out = await enqueue({
        action: 'addCaixinhaEntry',
        body: { tipo, descricao: descricao.trim(), valor: toSheetMoney(valor), obs: obs.trim(), autor: resident, lancadoEm: new Date().toISOString() },
        resources: ['caixinha'],
        tipo,
        titulo: descricao.trim(),
        valor: toSheetMoney(valor),
        autor: resident,
      });
      if (out.error) throw out.error;
      if (out.sent) toast(tipo === 'saida' ? 'Saída registrada na caixinha.' : 'Entrada registrada na caixinha.', 'success');
      else toast('Salvo no celular. Vai para a caixinha da planilha assim que o servidor acordar.', 'info');
      setDescricao('');
      setValor('');
      setObs('');
      setMode('extrato');
      invalidateResources('caixinha');
    } catch (e) {
      toastError(e, 'Não deu para salvar na caixinha.');
    } finally {
      setSaving(false);
    }
  };

  const items = statement.data?.items || [];
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Caixinha"
      subtitle="Dinheiro comum da casa"
      footer={mode === 'novo' ? <Button label={tipo === 'saida' ? 'Registrar saída' : 'Registrar entrada'} onPress={submit} loading={saving} full style={{ flex: 1 }} /> : <Button label="Nova movimentação" icon="plus" onPress={() => setMode('novo')} full style={{ flex: 1 }} />}
    >
      <View style={{ backgroundColor: colors.successSoft, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md }}>
        <AppText variant="overline" color="onSuccessSoft">Saldo atual</AppText>
        <MoneyText value={saldo} variant="display" color="onSuccessSoft" />
        {!!pendente && (
          <AppText variant="caption" color="onSuccessSoft">
            {pendente > 0 ? '+ ' : '− '}
            <MoneyText value={Math.abs(pendente)} variant="captionStrong" color="onSuccessSoft" /> esperando o servidor · fica <MoneyText value={(toNumber(saldo) || 0) + pendente} variant="captionStrong" color="onSuccessSoft" />
          </AppText>
        )}
      </View>
      {mode === 'extrato' && <FilaCard resource="caixinha" />}
      <Segmented value={mode} onChange={setMode} options={[{ value: 'extrato', label: 'Extrato' }, { value: 'novo', label: 'Nova movimentação' }]} style={{ marginBottom: spacing.md }} />
      {mode === 'novo' ? (
        <View>
          <Segmented value={tipo} onChange={setTipo} options={[{ value: 'entrada', label: 'Entrada' }, { value: 'saida', label: 'Saída' }]} style={{ marginBottom: spacing.md }} />
          <TextField label="Descrição" value={descricao} onChangeText={setDescricao} placeholder={tipo === 'saida' ? 'Ex.: papel higiênico' : 'Ex.: entrada mensal'} error={errors.descricao} />
          <TextField label="Valor" prefix="R$" value={valor} onChangeText={(t) => setValor(formatMoneyInput(t))} keyboardType="numeric" placeholder="0,00" error={errors.valor} />
          <TextField label="Observação (opcional)" value={obs} onChangeText={setObs} placeholder="Onde comprou, etc." hint={`Fica registrado como lançado por ${resident}.`} />
        </View>
      ) : statement.loading && !statement.data ? (
        <SkeletonCard lines={4} />
      ) : !items.length && statement.error ? (
        <EmptyState icon="cloud-sync-outline" title="Extrato chega quando o servidor acordar" message="Você já pode registrar entradas e saídas: elas ficam salvas no celular." compact />
      ) : !items.length ? (
        <EmptyState icon="piggy-bank-outline" title="Nada no extrato ainda" compact />
      ) : (
        items.slice(0, 40).map((item, i) => {
          const out = item.tipo === 'saida';
          return (
            <View key={`${item.rowIndex}-${i}`}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, minHeight: 52 }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: out ? colors.dangerSoft : colors.successSoft }}>
                  <Icon name={out ? 'arrow-up' : 'arrow-down'} size={18} color={out ? 'danger' : 'success'} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AppText variant="bodyStrong" numberOfLines={1}>{item.descricao}</AppText>
                  <AppText variant="caption" color="textMuted" numberOfLines={1}>{[item.data, item.obs].filter(Boolean).join(' • ')}</AppText>
                </View>
                <MoneyText value={item.valor} signed color={out ? 'danger' : 'success'} />
              </View>
              {i < items.length - 1 && <Divider />}
            </View>
          );
        })
      )}
    </BottomSheet>
  );
}
