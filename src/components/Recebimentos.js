import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { getAction, postAction } from '../services/api';
import { invalidateResources } from '../data/store';
import { brl, formatMoneyInput } from '../utils/money';
import { displayName } from '../utils/text';
import { ADMIN, PinGate, useAdminSession } from './admin';
import { AppText, Avatar, BottomSheet, Button, Card, Chip, Icon, SkeletonCard, StatusPill, TextField, useFeedback } from './ui';

const TZ = 'America/Sao_Paulo';
const FORMAS = ['Pix', 'Transferência', 'Dinheiro', 'Outro'];
const ymd = (d) => d.toLocaleDateString('en-CA', { timeZone: TZ });
const br = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const paraNumero = (txt) => Number(String(txt || '').replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));

/** Folha "Confirmar recebimento": valor, data e forma → emite o recibo. */
function ConfirmarSheet({ alvo, mesNome, token, onClose, onFeito, onSairAdmin }) {
  const { spacing } = useTheme();
  const { toast, toastError } = useFeedback();
  const [valor, setValor] = useState('');
  const [dia, setDia] = useState('hoje');
  const [outro, setOutro] = useState('');
  const [forma, setForma] = useState('Pix');
  const [obs, setObs] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!alvo) return;
    setValor(alvo.total != null ? formatMoneyInput(Number(alvo.total).toFixed(2).replace('.', ',')) : '');
    setDia('hoje');
    setOutro('');
    setForma('Pix');
    setObs('');
  }, [alvo]);
  if (!alvo) return null;
  const hoje = new Date();
  const ontem = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const data = dia === 'hoje' ? ymd(hoje) : dia === 'ontem' ? ymd(ontem) : /^\d{2}\/\d{2}\/\d{4}$/.test(outro) ? outro.split('/').reverse().join('-') : '';
  const v = paraNumero(valor);
  const emitir = async () => {
    setBusy(true);
    try {
      const r = await postAction('emitirRecibo', { adminToken: token, morador: alvo.nome, valor: v, pagoEm: data, forma, obs });
      toast(r.message || 'Recibo emitido.', 'success');
      invalidateResources('finance');
      onFeito();
    } catch (e) {
      if (e?.code === 'ADMIN_AUTH') onSairAdmin();
      toastError(e, 'Não deu para emitir o recibo.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <BottomSheet visible={!!alvo} onClose={onClose} title={`Recebi de ${displayName(alvo.nome)}`} subtitle={`Aluguel de ${mesNome}`}>
      <TextField label="Valor recebido" value={valor} onChangeText={(t) => setValor(formatMoneyInput(t))} keyboardType="decimal-pad" prefix="R$" />
      {alvo.total != null && Math.abs(v - alvo.total) > 0.009 && (
        <AppText variant="caption" color="warning" style={{ marginTop: -spacing.xs, marginBottom: spacing.sm }}>
          Diferente do total do quadro ({brl(alvo.total)}). O recibo sai com o valor que você digitou.
        </AppText>
      )}
      <AppText variant="overline" color="textMuted" style={{ marginBottom: spacing.xs }}>Data do pagamento</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm }}>
        <Chip label={`Hoje · ${br(ymd(hoje))}`} selected={dia === 'hoje'} onPress={() => setDia('hoje')} />
        <Chip label={`Ontem · ${br(ymd(ontem))}`} selected={dia === 'ontem'} onPress={() => setDia('ontem')} />
        <Chip label="Outra data" selected={dia === 'outra'} onPress={() => setDia('outra')} />
      </View>
      {dia === 'outra' && (
        <TextField
          label="Data (dd/mm/aaaa)"
          value={outro}
          onChangeText={(t) => {
            const d = t.replace(/\D/g, '').slice(0, 8);
            setOutro(d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
          }}
          keyboardType="number-pad"
          placeholder="08/12/2026"
        />
      )}
      <AppText variant="overline" color="textMuted" style={{ marginBottom: spacing.xs }}>Forma</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md }}>
        {FORMAS.map((f) => <Chip key={f} label={f} selected={forma === f} onPress={() => setForma(f)} />)}
      </View>
      <TextField label="Observação no recibo (opcional)" value={obs} onChangeText={setObs} placeholder="Ex.: pago em duas partes" />
      <Button
        label={busy ? 'Salvando…' : `Confirmar pagamento · ${v > 0 ? brl(v) : ''}`}
        icon="receipt"
        onPress={emitir}
        disabled={busy || !(v > 0) || !data}
        full
        style={{ marginTop: spacing.sm }}
      />
      <AppText variant="caption" color="textMuted" style={{ marginTop: spacing.sm, textAlign: 'center' }}>
        {displayName(alvo.nome)} é avisado na hora e os lembretes de pagamento param para ele. No comprovante da casa ele aparece como PAGO.
      </AppText>
    </BottomSheet>
  );
}

/** Folha "Paguei a imobiliária": valor, data, forma, aporte da caixinha → comprovante geral da casa. */
function ComprovanteSheet({ aberto, sugestao, mesNome, token, onClose, onFeito, onSairAdmin }) {
  const { spacing } = useTheme();
  const { toast, toastError } = useFeedback();
  const [imob, setImob] = useState('');
  const [valor, setValor] = useState('');
  const [caixinha, setCaixinha] = useState('');
  const [lancar, setLancar] = useState(true);
  const [dia, setDia] = useState('hoje');
  const [outro, setOutro] = useState('');
  const [forma, setForma] = useState('Pix');
  const [obs, setObs] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!aberto) return;
    const fmt = (n) => (n ? formatMoneyInput(Number(n).toFixed(2).replace('.', ',')) : '');
    setImob(sugestao?.imobiliaria || 'Lanza Imóveis');
    setValor(fmt(sugestao?.valor));
    setCaixinha(fmt(sugestao?.caixinha));
    setLancar(true);
    setDia('hoje');
    setOutro('');
    setForma('Pix');
    setObs('');
  }, [aberto, sugestao]);
  if (!aberto) return null;
  const hoje = new Date();
  const ontem = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const data = dia === 'hoje' ? ymd(hoje) : dia === 'ontem' ? ymd(ontem) : /^\d{2}\/\d{2}\/\d{4}$/.test(outro) ? outro.split('/').reverse().join('-') : '';
  const v = paraNumero(valor);
  const cx = paraNumero(caixinha) || 0;
  const emitir = async () => {
    setBusy(true);
    try {
      const r = await postAction('emitirComprovanteCasa', { adminToken: token, imobiliaria: imob, valor: v, pagoEm: data, forma, caixinha: cx, lancarCaixinha: lancar, obs }, { timeoutMs: 45000 });
      toast(r.message || 'Comprovante emitido.', 'success');
      invalidateResources('finance', 'caixinha');
      onFeito();
    } catch (e) {
      if (e?.code === 'ADMIN_AUTH') onSairAdmin();
      toastError(e, 'Não deu para emitir o comprovante.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <BottomSheet visible={aberto} onClose={onClose} title="Paguei a imobiliária" subtitle={`Aluguel de ${mesNome} · comprovante para todos`}>
      <TextField label="Imobiliária" value={imob} onChangeText={setImob} />
      <TextField label="Valor pago à imobiliária" value={valor} onChangeText={(t) => setValor(formatMoneyInput(t))} keyboardType="decimal-pad" prefix="R$" />
      <AppText variant="overline" color="textMuted" style={{ marginBottom: spacing.xs }}>Data do pagamento</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm }}>
        <Chip label={`Hoje · ${br(ymd(hoje))}`} selected={dia === 'hoje'} onPress={() => setDia('hoje')} />
        <Chip label={`Ontem · ${br(ymd(ontem))}`} selected={dia === 'ontem'} onPress={() => setDia('ontem')} />
        <Chip label="Outra data" selected={dia === 'outra'} onPress={() => setDia('outra')} />
      </View>
      {dia === 'outra' && (
        <TextField
          label="Data (dd/mm/aaaa)"
          value={outro}
          onChangeText={(t) => {
            const d = t.replace(/\D/g, '').slice(0, 8);
            setOutro(d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
          }}
          keyboardType="number-pad"
          placeholder="12/12/2026"
        />
      )}
      <AppText variant="overline" color="textMuted" style={{ marginBottom: spacing.xs }}>Forma</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md }}>
        {FORMAS.map((f) => <Chip key={f} label={f} selected={forma === f} onPress={() => setForma(f)} />)}
      </View>
      <TextField label="Valor que entra na caixinha" value={caixinha} onChangeText={(t) => setCaixinha(formatMoneyInput(t))} keyboardType="decimal-pad" prefix="R$" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md }}>
        <Chip label="Lançar na aba Caixinha" icon="piggy-bank-outline" selected={lancar} onPress={() => setLancar(true)} />
        <Chip label="Já lancei" selected={!lancar} onPress={() => setLancar(false)} />
      </View>
      <TextField label="Observação no comprovante (opcional)" value={obs} onChangeText={setObs} placeholder="Ex.: boleto pago no app do banco" />
      <Button label={busy ? 'Emitindo…' : 'Emitir comprovante para todos'} icon="file-document-check-outline" onPress={emitir} disabled={busy || !(v > 0) || !data} full style={{ marginTop: spacing.sm }} />
      <AppText variant="caption" color="textMuted" style={{ marginTop: spacing.sm, textAlign: 'center' }}>
        Todos recebem a notificação na hora e o PDF (pagamento, caixinha, finanças da casa e aluguéis de cada um) por e-mail em até 10 min.
      </AppText>
    </BottomSheet>
  );
}

/**
 * Cartão do admin no Início: quem já pagou o aluguel do mês e o recibo de cada um.
 * Só aparece para o Guilherme (responsável financeiro) e pede o PIN da administração.
 */
export function RecebimentosCard({ resident }) {
  const { spacing } = useTheme();
  const { toast, toastError } = useFeedback();
  const { token, save } = useAdminSession();
  const [painel, setPainel] = useState(null);
  const [alvo, setAlvo] = useState(null);
  const [compAberto, setCompAberto] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [busy, setBusy] = useState('');
  const souAdmin = resident === ADMIN;

  const carregar = useCallback(async () => {
    if (!token) return;
    try {
      setPainel(await getAction('getRecibosPainel', { adminToken: token }, { cache: false, timeoutMs: 45000 }));
    } catch (e) {
      if (e?.code === 'ADMIN_AUTH' || e?.status === 401) save('');
      else toastError(e, 'Não deu para carregar os recebimentos.');
    }
  }, [token, save, toastError]);

  useEffect(() => {
    if (souAdmin && aberto) carregar();
  }, [souAdmin, aberto, carregar]);

  const resumo = useMemo(() => {
    const lista = painel?.moradores || [];
    return { recebidos: lista.filter((m) => m.recibo).length, total: lista.length };
  }, [painel]);

  if (!souAdmin || token === null) return null;

  const acao = async (action, numero, okMsg) => {
    setBusy(`${action}-${numero}`);
    try {
      const r = await postAction(action, { adminToken: token, numero });
      toast(r.message || okMsg, 'success');
      if (action === 'cancelarRecibo') invalidateResources('finance');
      carregar();
    } catch (e) {
      toastError(e, 'Não deu certo.');
    } finally {
      setBusy('');
    }
  };

  return (
    <Card style={{ marginBottom: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Icon name="receipt" size={26} color="primary" />
        <View style={{ flex: 1 }}>
          <AppText variant="heading">Recebimentos do aluguel</AppText>
          <AppText variant="caption" color="textMuted">
            {painel ? `${painel.mesNome} · ${resumo.recebidos} de ${resumo.total} pagos${painel.comprovante ? ' · comprovante emitido' : ''}` : 'Quem pagou, imobiliária e comprovante da casa'}
          </AppText>
        </View>
        <Button label={aberto ? 'Fechar' : 'Abrir'} size="sm" variant="outline" onPress={() => setAberto((x) => !x)} />
      </View>

      {aberto && !token && <View style={{ marginTop: spacing.md }}><PinGate onToken={save} /></View>}
      {aberto && !!token && !painel && <View style={{ marginTop: spacing.md }}><SkeletonCard lines={3} /></View>}
      {aberto && !!token && !!painel && (
        <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
          {painel.comprovante ? (
            <View style={{ padding: spacing.md, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(27,110,69,0.35)' }}>
              <StatusPill icon="file-document-check-outline" tone="success" label={`Comprovante nº ${painel.comprovante.numero} · ${painel.comprovante.imobiliaria}`} style={{ alignSelf: 'flex-start' }} />
              <AppText variant="caption" color="textMuted" style={{ marginTop: 4 }}>
                {brl(painel.comprovante.valorImobiliaria)} pago {br(painel.comprovante.pagoEm)} · caixinha agora {brl(painel.comprovante.caixinhaNovo)} ·{' '}
                {painel.comprovante.email === 'ENVIADO' ? 'PDF enviado a todos' : String(painel.comprovante.email || '').startsWith('ERRO') ? 'e-mail falhou' : 'PDF na fila (até 10 min)'}
                {'  ·  '}
                <AppText variant="captionStrong" color="primary" onPress={() => !busy && acao('reenviarComprovanteCasa', painel.comprovante.numero, 'Reenviando.')}>Reenviar</AppText>
                {'  ·  '}
                <AppText variant="captionStrong" color="danger" onPress={() => !busy && acao('cancelarComprovanteCasa', painel.comprovante.numero, 'Cancelado.')}>Cancelar</AppText>
              </AppText>
            </View>
          ) : (
            <Button label="Paguei a imobiliária · emitir comprovante" icon="bank-transfer" onPress={() => setCompAberto(true)} full />
          )}
          <AppText variant="overline" color="textMuted" style={{ marginTop: spacing.sm }}>Quem já te pagou</AppText>
          {painel.moradores.map((m) => (
            <View key={m.nome} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs }}>
              <Avatar name={m.nome} size={36} />
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong">{displayName(m.nome)} · {m.total != null ? brl(m.total) : '—'}</AppText>
                {m.recibo ? (
                  <>
                    <StatusPill icon="check-circle" tone="success" label={`Pago ${br(m.recibo.pagoEm)} · ${m.recibo.forma}`} style={{ alignSelf: 'flex-start', marginTop: 2 }} />
                    <AppText variant="caption" color="textMuted" style={{ marginTop: 2 }}>
                      Confirmado (nº {m.recibo.numero})
                      {'  ·  '}
                      <AppText variant="captionStrong" color="danger" onPress={() => !busy && acao('cancelarRecibo', m.recibo.numero, 'Cancelado.')}>Cancelar</AppText>
                    </AppText>
                  </>
                ) : m.marcouPago ? (
                  <StatusPill icon="clock-outline" tone="warning" label="Marcou que pagou · confira" style={{ alignSelf: 'flex-start', marginTop: 2 }} />
                ) : (
                  <AppText variant="caption" color="textMuted">Aguardando pagamento</AppText>
                )}
              </View>
              {!m.recibo && <Button label="Recebi" icon="check" size="sm" variant={m.marcouPago ? 'primary' : 'outline'} onPress={() => setAlvo(m)} />}
            </View>
          ))}
        </View>
      )}

      <ComprovanteSheet
        aberto={compAberto}
        sugestao={painel?.sugestao}
        mesNome={painel?.mesNome || ''}
        token={token}
        onClose={() => setCompAberto(false)}
        onFeito={() => {
          setCompAberto(false);
          carregar();
        }}
        onSairAdmin={() => save('')}
      />
      <ConfirmarSheet
        alvo={alvo}
        mesNome={painel?.mesNome || ''}
        token={token}
        onClose={() => setAlvo(null)}
        onFeito={() => {
          setAlvo(null);
          carregar();
        }}
        onSairAdmin={() => save('')}
      />
    </Card>
  );
}

/** Para o morador: o recibo do mês, quando existir. */
export function MeuRecibo({ resident, mes }) {
  const { spacing } = useTheme();
  const [recibo, setRecibo] = useState(null);
  useEffect(() => {
    let vivo = true;
    if (!resident) return undefined;
    getAction('getMeusRecibos', { usuario: resident }, { cache: false })
      .then((r) => vivo && setRecibo((r.recibos || []).find((x) => !mes || x.mes === mes) || null))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [resident, mes]);
  if (!recibo) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md }}>
      <Icon name="receipt" size={18} color="success" />
      <AppText variant="bodyStrong" color="success" style={{ flex: 1 }}>
        Pagamento confirmado em {br(recibo.pagoEm)}
      </AppText>
    </View>
  );
}
