import { createElement, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppText, Avatar, BottomSheet, Button, Card, Chip, Segmented, TextField, useFeedback } from './ui';
import { useTheme } from '../theme/ThemeContext';
import { useResident } from '../context/ResidentContext';
import { useMoradorPin } from '../context/MoradorPinContext';
import { useAusencias } from '../data/hooks';
import { invalidateResources } from '../data/store';
import { alterarAusencia, registrarAusencia } from '../services/api';
import { displayName, sameName } from '../utils/text';
import { spDateKey } from '../utils/date';
import { RESIDENTS } from '../constants/residents';

const ADMIN = 'GUILHERME';
const ADMIN_TOKEN_KEY = '@tocah_admin_token';
const DIAS_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const DURACOES = [
  { dias: 3, label: '3 dias' },
  { dias: 7, label: '1 semana' },
  { dias: 14, label: '2 semanas' },
  { dias: 30, label: '1 mês' },
];

const somaDias = (ymd, n) => new Date(Date.parse(`${ymd}T12:00:00-03:00`) + n * 86400000).toISOString().slice(0, 10);
const br = (ymd) => (ymd ? `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}` : '');
const diaSemana = (ymd) => DIAS_SEMANA[new Date(Date.parse(`${ymd}T12:00:00-03:00`)).getUTCDay()];
const diasEntre = (a, b) => Math.round((Date.parse(`${b}T12:00:00-03:00`) - Date.parse(`${a}T12:00:00-03:00`)) / 86400000);
const nomeTarefa = (t) => String(t || '').replace(/\s*🐰/, '').replace(/COELHA /i, '').toLowerCase().replace(/(^|[\s,+])(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/ E /g, ' e ');

/** "23/12/2026" ou "2026-12-23" → "2026-12-23". */
function lerData(txt) {
  const t = String(txt || '').trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return t;
  m = t.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (!m) return '';
  const ano = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : String(new Date().getFullYear());
  return `${ano}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

/** Campo de data: no navegador usa o calendário nativo; no celular, texto DD/MM/AAAA. */
function CampoData({ label, value, onChange, min }) {
  const { colors, radius, spacing, typography } = useTheme();
  const [texto, setTexto] = useState(value ? `${br(value)}/${value.slice(0, 4)}` : '');
  useEffect(() => {
    if (value) setTexto(`${br(value)}/${value.slice(0, 4)}`);
  }, [value]);
  if (Platform.OS === 'web') {
    return (
      <View style={{ marginBottom: spacing.md }}>
        <AppText variant="captionStrong" color="textMuted" style={{ marginBottom: spacing.xs }}>{label}</AppText>
        {createElement('input', {
          type: 'date',
          value: value || '',
          min: min || undefined,
          onChange: (e) => onChange(e.target.value),
          style: {
            display: 'block', height: 48, lineHeight: '48px', padding: '0 14px', margin: 0, fontSize: 16, fontWeight: 600,
            fontFamily: typography.body?.fontFamily || '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
            textAlign: 'left', color: colors.text, backgroundColor: colors.surface, colorScheme: 'dark light',
            border: `1px solid ${colors.borderStrong}`, borderRadius: radius.md, outline: 'none', boxSizing: 'border-box',
            width: '100%', maxWidth: '100%', minWidth: 0, WebkitAppearance: 'none', appearance: 'none',
          },
        })}
      </View>
    );
  }
  return (
    <TextField
      label={label}
      value={texto}
      placeholder="DD/MM/AAAA"
      keyboardType="numbers-and-punctuation"
      onChangeText={(t) => {
        setTexto(t);
        const d = lerData(t);
        if (d) onChange(d);
      }}
    />
  );
}

/** Folha para registrar (ou mudar a volta de) uma ausência. */
export function AusenciaSheet({ visible, onClose, editar = null }) {
  const { spacing, colors, radius } = useTheme();
  const { resident } = useResident();
  const { comPin } = useMoradorPin();
  const { toast, toastError } = useFeedback();
  const hoje = spDateKey();
  const [adminToken, setAdminToken] = useState('');
  const [morador, setMorador] = useState(resident);
  const [saida, setSaida] = useState(hoje);
  const [modo, setModo] = useState('duracao');
  const [duracao, setDuracao] = useState(7);
  const [voltaData, setVoltaData] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setMorador(editar ? editar.morador : resident);
    setSaida(editar ? editar.saida : hoje);
    setModo(editar ? 'data' : 'duracao');
    setVoltaData(editar ? editar.volta : '');
    setDuracao(7);
    if (sameName(resident, ADMIN)) AsyncStorage.getItem(ADMIN_TOKEN_KEY).then((t) => setAdminToken(t || ''), () => setAdminToken(''));
  }, [visible]);

  const volta = modo === 'duracao' ? (saida ? somaDias(saida, duracao) : '') : voltaData;
  const dias = saida && volta ? diasEntre(saida, volta) : 0;
  const erro = !saida || !volta ? '' : volta <= saida ? 'A volta tem que ser depois da saída.' : volta <= hoje ? 'A volta já passou.' : '';
  const podeEscolherMorador = !!adminToken && !editar;

  const enviar = async () => {
    if (erro || !saida || !volta) return;
    setBusy(true);
    try {
      const alvo = morador || resident;
      const base = { usuario: resident, adminToken: adminToken || undefined };
      const chamar = (moradorToken) => (editar
        ? alterarAusencia({ ...base, id: editar.id, acao: 'editar', saida, volta, moradorToken })
        : registrarAusencia({ ...base, morador: alvo, saida, volta, moradorToken }));
      const res = adminToken && !sameName(alvo, resident) ? await chamar('') : await comPin(resident, chamar);
      toast(res?.message || 'Ausência registrada.', 'success');
      invalidateResources('ausencias');
      onClose();
    } catch (e) {
      if (!e?.silent) toastError(e, 'Não deu para registrar a ausência.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={editar ? 'Alterar ausência' : 'Vou ficar fora'}
      subtitle={editar ? `Ausência de ${displayName(editar.morador)}` : 'As tarefas do período vão para um suplente, escolhido pela fila.'}
      footer={<Button label={editar ? 'Salvar alterações' : 'Registrar ausência'} onPress={enviar} loading={busy} disabled={!!erro || !volta} full />}
    >
      <View style={{ paddingHorizontal: spacing.lg }}>
        {podeEscolherMorador && (
          <View style={{ marginBottom: spacing.md }}>
            <AppText variant="captionStrong" color="textMuted" style={{ marginBottom: spacing.xs }}>Quem vai ficar fora</AppText>
            <View style={styles.wrap}>
              {RESIDENTS.map((n) => <Chip key={n} label={displayName(n)} selected={sameName(n, morador)} onPress={() => setMorador(n)} style={{ marginRight: spacing.xs, marginBottom: spacing.xs }} />)}
            </View>
          </View>
        )}
        <CampoData label="Saída" value={saida} onChange={setSaida} min={editar && editar.saida < hoje ? editar.saida : somaDias(hoje, -7)} />
        <AppText variant="captionStrong" color="textMuted" style={{ marginBottom: spacing.xs }}>Quanto tempo?</AppText>
        {(
          <Segmented
            options={[{ value: 'duracao', label: 'Duração' }, { value: 'data', label: 'Até a data' }]}
            value={modo}
            onChange={setModo}
            style={{ marginBottom: spacing.md }}
          />
        )}
        {modo === 'duracao' ? (
          <View style={[styles.wrap, { marginBottom: spacing.md }]}>
            {DURACOES.map((d) => <Chip key={d.dias} label={d.label} selected={duracao === d.dias} onPress={() => setDuracao(d.dias)} style={{ marginRight: spacing.xs, marginBottom: spacing.xs }} />)}
          </View>
        ) : (
          <CampoData label="Volta (primeiro dia de volta em casa)" value={voltaData} onChange={setVoltaData} min={somaDias(saida || hoje, 1)} />
        )}
        {!!saida && !!volta && (
          <View style={{ padding: spacing.md, borderRadius: radius.md, backgroundColor: erro ? colors.dangerSoft : colors.surfaceAlt, marginBottom: spacing.sm }}>
            {erro ? <AppText variant="captionStrong" color="onDangerSoft">{erro}</AppText> : (
              <>
                <AppText variant="bodyStrong">{`${displayName(morador || resident)} fora de ${br(saida)} a ${br(volta)}`}</AppText>
                <AppText variant="caption" color="textMuted">{`Sai ${diaSemana(saida)} · volta ${diaSemana(volta)} · ${dias} dia${dias === 1 ? '' : 's'}`}</AppText>
              </>
            )}
          </View>
        )}
        <AppText variant="caption" color="textSubtle" style={{ marginBottom: spacing.md }}>
          Quem passa 3 dias ou mais da semana em casa faz a própria tarefa. Com 5 dias ou mais fora, as tarefas essenciais e de higiene vão para um suplente e as que podem esperar ficam pausadas. Em até 5 minutos todos recebem a escala nova por e-mail.
        </AppText>
      </View>
    </BottomSheet>
  );
}

/** Card "Fora de casa": ausências em andamento e futuras, quem cobre cada tarefa e as ações de quem está fora. */
export function AusenciasCard({ style }) {
  const { spacing, colors } = useTheme();
  const { resident } = useResident();
  const { comPin } = useMoradorPin();
  const { toast, toastError } = useFeedback();
  const aus = useAusencias();
  const [novo, setNovo] = useState(false);
  const [editar, setEditar] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [adminToken, setAdminToken] = useState('');
  useEffect(() => {
    if (sameName(resident, ADMIN)) AsyncStorage.getItem(ADMIN_TOKEN_KEY).then((t) => setAdminToken(t || ''), () => setAdminToken(''));
  }, [resident]);
  const lista = useMemo(() => (aus.data?.ausencias || []), [aus.data]);

  const acao = async (a, tipo) => {
    setBusyId(a.id + tipo);
    try {
      const chamar = (moradorToken) => alterarAusencia({ usuario: resident, adminToken: adminToken || undefined, id: a.id, acao: tipo, moradorToken });
      const res = adminToken && !sameName(a.morador, resident) ? await chamar('') : await comPin(resident, chamar);
      toast(res?.message || 'Pronto.', 'success');
      invalidateResources('ausencias');
    } catch (e) {
      if (!e?.silent) toastError(e, 'Não deu para alterar.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <Card style={[{ marginBottom: spacing.md }, style]}>
      <View style={[styles.row, { justifyContent: 'space-between', marginBottom: spacing.sm }]}>
        <AppText variant="heading">Fora de casa</AppText>
        <Button label="Vou ficar fora" variant="secondary" size="sm" icon="airplane" onPress={() => setNovo(true)} />
      </View>
      {!lista.length && (
        <AppText variant="caption" color="textMuted">Ninguém fora. Se for viajar, registre aqui: suas tarefas vão para um suplente e a casa recebe a escala nova por e-mail.</AppText>
      )}
      {lista.map((a, i) => {
        const meu = sameName(a.morador, resident);
        const pode = meu || !!adminToken;
        return (
          <View key={a.id} style={{ paddingTop: i ? spacing.md : 0, marginTop: i ? spacing.md : 0, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: colors.border }}>
            <View style={[styles.row, { gap: spacing.md }]}>
              <Avatar name={a.morador} size={40} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <AppText variant="bodyStrong">{meu ? `${displayName(a.morador)} (você)` : displayName(a.morador)}</AppText>
                <AppText variant="caption" color="textMuted">{`${br(a.saida)} a ${br(a.volta)} · ${a.dias} dia${a.dias === 1 ? '' : 's'}${a.emAndamento ? ' · fora agora' : ''}`}</AppText>
              </View>
            </View>
            <View style={{ marginTop: spacing.sm, marginLeft: 40 + spacing.md }}>
              {!a.aplicada && <AppText variant="caption" color="textSubtle">Definindo os suplentes… a escala nova sai em até 5 minutos.</AppText>}
              {a.aplicada && !a.coberturas.length && <AppText variant="caption" color="textSubtle">Nenhuma tarefa precisou de suplente.</AppText>}
              {a.aplicada && a.coberturas.map((c) => (
                <View key={c.semana + c.tarefa} style={[styles.row, { justifyContent: 'space-between', paddingVertical: 3 }]}>
                  <AppText variant="caption" color="textMuted" style={{ flex: 1 }} numberOfLines={1}>{`${nomeTarefa(c.tarefa)} · semana ${br(c.semana)}`}</AppText>
                  <AppText variant="captionStrong" color={c.suplente ? 'text' : 'textSubtle'}>{c.suplente ? displayName(c.suplente) : 'pausada'}</AppText>
                </View>
              ))}
              {pode && (
                <View style={[styles.wrap, { marginTop: spacing.sm, gap: spacing.xs }]}>
                  <Button label="Alterar" variant="secondary" size="sm" icon="pencil-outline" onPress={() => setEditar(a)} />
                  {a.emAndamento && <Button label="Já voltei" variant="secondary" size="sm" loading={busyId === a.id + 'voltou'} onPress={() => acao(a, 'voltou')} />}
                  <Button label="Cancelar" variant="ghost" size="sm" loading={busyId === a.id + 'cancelar'} onPress={() => acao(a, 'cancelar')} />
                </View>
              )}
            </View>
          </View>
        );
      })}
      <AusenciaSheet visible={novo} onClose={() => setNovo(false)} />
      <AusenciaSheet visible={!!editar} editar={editar} onClose={() => setEditar(null)} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
