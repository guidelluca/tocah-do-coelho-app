import { useEffect, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { getAction } from '../services/api';
import { brl } from '../utils/money';
import { AppText, BottomSheet, Button, Card, Icon, SkeletonCard, StatusPill, useFeedback } from './ui';

const br = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(String(iso || '')) ? String(iso).slice(0, 10).split('-').reverse().join('/') : String(iso || ''));
const mesBonito = (aba) => {
  const m = String(aba || '').trim().toUpperCase().match(/^([A-ZÇ]{3})[A-ZÇ]*_?(\d{2,4})/);
  const nomes = { JAN: 'Janeiro', FEV: 'Fevereiro', MAR: 'Março', ABR: 'Abril', MAI: 'Maio', JUN: 'Junho', JUL: 'Julho', AGO: 'Agosto', SET: 'Setembro', OUT: 'Outubro', NOV: 'Novembro', DEZ: 'Dezembro' };
  return m && nomes[m[1]] ? `${nomes[m[1]]} de ${m[2].length === 2 ? `20${m[2]}` : m[2]}` : String(aba || '');
};
const SITUACAO = {
  CONFIRMADO: { label: 'Seu pagamento: PAGO', tone: 'success', icon: 'check-circle' },
  INFORMADO: { label: 'Você informou que pagou', tone: 'warning', icon: 'clock-outline' },
  PENDENTE: { label: 'Seu pagamento: PENDENTE', tone: 'danger', icon: 'alert-circle-outline' },
};

/** Lista dos comprovantes mensais da casa (pagamento à imobiliária), com o PDF arquivado no Drive. */
export function ComprovantesSheet({ visible, onClose, resident }) {
  const { spacing } = useTheme();
  const { toastError } = useFeedback();
  const [lista, setLista] = useState(null);
  useEffect(() => {
    if (!visible) return;
    setLista(null);
    getAction('getComprovantes', { usuario: resident || '' }, { cache: false, timeoutMs: 45000 })
      .then((r) => setLista(r.comprovantes || []))
      .catch((e) => {
        setLista([]);
        toastError(e, 'Não deu para carregar os comprovantes.');
      });
  }, [visible, resident, toastError]);

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Comprovantes da casa" subtitle="Pagamento do aluguel à imobiliária, mês a mês">
      {lista === null && <SkeletonCard lines={3} />}
      {lista !== null && !lista.length && (
        <AppText variant="body" color="textMuted">Ainda não há comprovantes. O do mês sai todo dia 15, por e-mail e aqui.</AppText>
      )}
      {(lista || []).map((c) => {
        const sit = SITUACAO[c.minhaSituacao];
        return (
          <Card key={c.numero} style={{ marginBottom: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <Icon name="file-document-check-outline" size={26} color="primary" />
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong">{mesBonito(c.mes)}</AppText>
                <AppText variant="caption" color="textMuted">
                  Nº {c.numero} · {brl(c.valor)} pago à {c.imobiliaria} em {br(c.pagoEm)}
                </AppText>
                <AppText variant="caption" color="textMuted">Caixinha após o mês: {brl(c.caixinhaNovo)}{c.meuTotal != null ? ` · sua parte: ${brl(c.meuTotal)}` : ''}</AppText>
                {!!sit && <StatusPill icon={sit.icon} tone={sit.tone} label={sit.label} style={{ alignSelf: 'flex-start', marginTop: 4 }} />}
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              {c.arquivo ? (
                <Button label="Abrir PDF" icon="file-pdf-box" size="sm" onPress={() => Linking.openURL(c.arquivo)} />
              ) : (
                <AppText variant="caption" color="textMuted">{c.enviado ? 'PDF enviado por e-mail' : 'PDF a caminho do e-mail (até 10 min)'}</AppText>
              )}
            </View>
          </Card>
        );
      })}
    </BottomSheet>
  );
}

/** Lê ?verificar=NUMERO&c=CODIGO do endereço (QR do comprovante). */
export function pedidoDeVerificacao() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const p = new URLSearchParams(window.location.search);
  const numero = p.get('verificar');
  return numero ? { numero, codigo: p.get('c') || '' } : null;
}

/** Tela aberta pelo QR do comprovante: confirma se o documento é autêntico. Não precisa escolher morador. */
export function VerificacaoComprovante({ pedido }) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const [r, setR] = useState(null);
  useEffect(() => {
    getAction('verificarComprovante', { numero: pedido.numero, codigo: pedido.codigo }, { cache: false, timeoutMs: 60000 })
      .then(setR)
      .catch(() => setR({ valido: false, motivo: 'Não deu para consultar agora. Tente de novo em instantes.' }));
  }, [pedido]);
  const fechar = () => {
    if (typeof window !== 'undefined') window.location.href = window.location.pathname;
  };
  const ok = r?.valido;
  const d = r?.documento;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, zIndex: 60 }]}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingTop: insets.top + spacing.xl, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
        <AppText variant="overline" color="textMuted">República Tocah do Coelho</AppText>
        <AppText variant="title" style={{ marginBottom: spacing.lg }}>Verificação de comprovante</AppText>
        {!r && <SkeletonCard lines={4} />}
        {!!r && (
          <Card>
            <View style={{ alignItems: 'center', marginBottom: spacing.md }}>
              <Icon name={ok ? 'shield-check' : 'shield-alert-outline'} size={56} color={ok ? 'success' : 'danger'} />
              <AppText variant="heading" color={ok ? 'success' : 'danger'} style={{ marginTop: spacing.sm, textAlign: 'center' }}>
                {ok ? 'Documento autêntico' : r.cancelado ? 'Comprovante cancelado' : 'Não foi possível confirmar'}
              </AppText>
              {!ok && !!r.motivo && <AppText variant="body" color="textMuted" style={{ textAlign: 'center', marginTop: 4 }}>{r.motivo}</AppText>}
            </View>
            {!!d && (
              <View style={{ gap: 6 }}>
                {[
                  ['Comprovante nº', d.numero],
                  ['Competência', mesBonito(d.mes)],
                  ['Favorecido', d.imobiliaria],
                  ['Valor pago', brl(d.valor)],
                  ['Data do pagamento', br(d.pagoEm)],
                  ['Caixinha após o mês', brl(d.caixinhaNovo)],
                ].map(([k, v]) => (
                  <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
                    <AppText variant="body" color="textMuted">{k}</AppText>
                    <AppText variant="bodyStrong">{v}</AppText>
                  </View>
                ))}
              </View>
            )}
          </Card>
        )}
        <Button label="Abrir o app da casa" icon="home-outline" variant="outline" onPress={fechar} full style={{ marginTop: spacing.lg }} />
      </ScrollView>
    </View>
  );
}

/** Pix copia e cola do aluguel de quem está usando (só aparece se a chave Pix estiver na Config). */
export function PixAluguel({ resident }) {
  const { spacing } = useTheme();
  const { toast } = useFeedback();
  const [pix, setPix] = useState(null);
  useEffect(() => {
    let vivo = true;
    if (!resident) return undefined;
    getAction('getPix', { usuario: resident }, { cache: false })
      .then((r) => vivo && setPix(r?.disponivel ? r : null))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [resident]);
  if (!pix) return null;
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(pix.payload);
      toast(`Pix copiado (${brl(pix.valor)}). Cole no app do banco em "Pix copia e cola".`, 'success');
    } catch {
      toast('Não deu para copiar automaticamente. Segure o código para copiar.', 'info');
    }
  };
  return (
    <View style={{ marginTop: spacing.md }}>
      <Button label={`Copiar Pix · ${brl(pix.valor)}`} icon="content-copy" size="sm" onPress={copiar} style={{ alignSelf: 'flex-start' }} />
      <AppText variant="caption" color="textMuted" style={{ marginTop: 4 }} selectable numberOfLines={2}>
        Para {pix.favorecido} · aluguel de {String(pix.mesNome || '').split(' de ')[0]}
      </AppText>
    </View>
  );
}
