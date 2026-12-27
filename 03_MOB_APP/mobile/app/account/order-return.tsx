import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, Link } from 'expo-router';
import { ReturnRequestApi } from '../../src/api';

// درخواست مرجوعی از سمت مشتری: قلم/تعداد/دلیل + مشاهدهٔ وضعیت درخواست‌های قبلی.
// سرور Core مالکیت سفارش، مهلت ۷ روزه از تحویل و سقف مقدار را کنترل می‌کند.
const REASONS: { code: string; name: string }[] = [
  { code: 'DAMAGED', name: 'کالای آسیب‌دیده' },
  { code: 'WRONG_ITEM', name: 'کالای اشتباه' },
  { code: 'QUALITY', name: 'کیفیت نامطلوب' },
  { code: 'INCOMPLETE', name: 'ناقص/فاقد قطعه' },
  { code: 'CUSTOMER_REMORSE', name: 'انصراف مشتری' },
  { code: 'LATE_DELIVERY', name: 'تحویل دیرهنگام' },
];

type Item = { id?: string; title?: string; quantity?: number };
type Request = { id: string; status: string; decisionReason?: string; productTitle?: string; quantity?: number };

export default function OrderReturnScreen() {
  const { orderId, customerId } = useLocalSearchParams<{ orderId?: string; customerId?: string }>();
  const [items, setItems] = useState<Item[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [orderItemId, setOrderItemId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [reasonCode, setReasonCode] = useState('DAMAGED');
  const [reasonText, setReasonText] = useState('');
  const [kind, setKind] = useState<'Refund' | 'Exchange'>('Refund');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    (async () => {
      if (!orderId || !customerId) { setMessage({ ok: false, text: 'شناسهٔ سفارش نامعتبر است.' }); setLoading(false); return; }
      try {
        const list = await ReturnRequestApi.list(orderId, customerId);
        setRequests(list ?? []);
      } catch { /* بارگذاری اختیاری */ }
      setLoading(false);
    })();
  }, [orderId, customerId]);

  const submit = async () => {
    if (!orderId || !customerId || !orderItemId) { setMessage({ ok: false, text: 'ابتدا کالا را انتخاب کنید.' }); return; }
    setSending(true);
    setMessage(null);
    try {
      await ReturnRequestApi.create(orderId, {
        customerId,
        orderItemId,
        quantity: Number(quantity) || 1,
        reasonCode,
        reasonText: reasonText || undefined,
      });
      setMessage({ ok: true, text: 'درخواست شما ثبت شد و پس از بررسی به شما اطلاع داده می‌شود.' });
      const list = await ReturnRequestApi.list(orderId, customerId);
      setRequests(list ?? []);
    } catch {
      setMessage({ ok: false, text: 'ثبت درخواست ناموفق بود (مهلت ۷ روزه یا سقف مقدار را بررسی کنید).' });
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Link href="/(tabs)/orders" style={styles.back}>← بازگشت به سفارش‌ها</Link>
      <Text style={styles.title}>درخواست مرجوعی</Text>
      <Text style={styles.hint}>مهلت درخواست مرجوعی: ۷ روز پس از تحویل سفارش.</Text>

      {loading ? <ActivityIndicator color="#2f38ff" /> : (
        <>
          <Text style={styles.label}>کالا</Text>
          {items.length === 0 ? (
            <Text style={styles.hint}>اقلام سفارش از صفحهٔ سفارش در دسترس نیست؛ از فرم وب استفاده کنید.</Text>
          ) : (
            items.map((it) => (
              <TouchableOpacity key={String(it.id)} style={[styles.itemRow, orderItemId === String(it.id) && styles.itemSelected]} onPress={() => setOrderItemId(String(it.id))}>
                <Text style={styles.itemText}>{it.title ?? 'قلم سفارش'}{it.quantity ? ` · ${it.quantity}` : ''}</Text>
              </TouchableOpacity>
            ))
          )}
          <Text style={styles.label}>تعداد</Text>
          <TextInput style={styles.input} value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />
          <Text style={styles.label}>دلیل مرجوعی</Text>
          {REASONS.map((r) => (
            <TouchableOpacity key={r.code} style={[styles.itemRow, reasonCode === r.code && styles.itemSelected]} onPress={() => setReasonCode(r.code)}>
              <Text style={styles.itemText}>{r.name}</Text>
            </TouchableOpacity>
          ))}
          <Text style={styles.label}>نحوهٔ تسویه</Text>
          <View style={styles.row}>
            <TouchableOpacity style={[styles.chip, kind === 'Refund' && styles.chipOn]} onPress={() => setKind('Refund')}>
              <Text style={[styles.chipText, kind === 'Refund' && styles.chipTextOn]}>بازپرداخت کیف پولی</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.chip, kind === 'Exchange' && styles.chipOn]} onPress={() => setKind('Exchange')}>
              <Text style={[styles.chipText, kind === 'Exchange' && styles.chipTextOn]}>تبضید (اعتبار)</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.label}>توضیح (اختیاری)</Text>
          <TextInput style={[styles.input, styles.multiline]} value={reasonText} onChangeText={setReasonText} multiline />
          <TouchableOpacity style={styles.submit} onPress={submit} disabled={sending}>
            {sending ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>ارسال درخواست مرجوعی</Text>}
          </TouchableOpacity>
          {message ? <Text style={[styles.msg, { color: message.ok ? '#4d7c0f' : '#b42318' }]}>{message.text}</Text> : null}

          {requests.length > 0 ? (
            <View style={{ marginTop: 18 }}>
              <Text style={styles.label}>درخواست‌های قبلی</Text>
              {requests.map((r) => (
                <View key={r.id} style={styles.reqRow}>
                  <Text style={styles.itemText}>{r.productTitle ?? '—'} · {r.quantity ?? ''}</Text>
                  <Text style={[styles.reqStatus, r.status === 'Approved' && styles.reqApproved, r.status === 'Rejected' && styles.reqRejected]}>{r.status}{r.decisionReason ? ` · ${r.decisionReason}` : ''}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f7fb' },
  content: { padding: 16, paddingBottom: 40 },
  back: { color: '#2f38ff', marginBottom: 8 },
  title: { fontSize: 20, fontWeight: '700', color: '#12172b' },
  hint: { color: '#6b7280', fontSize: 12, marginTop: 4, marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#d5d9e2', borderRadius: 8, padding: 10 },
  multiline: { minHeight: 70 },
  itemRow: { padding: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#d5d9e2', borderRadius: 8, marginBottom: 6 },
  itemSelected: { borderColor: '#2f38ff', backgroundColor: '#eef0ff' },
  itemText: { color: '#1f2937' },
  row: { flexDirection: 'row', gap: 8 },
  chip: { padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#d5d9e2', backgroundColor: '#fff' },
  chipOn: { borderColor: '#2f38ff', backgroundColor: '#eef0ff' },
  chipText: { color: '#374151' },
  chipTextOn: { color: '#2f38ff', fontWeight: '700' },
  submit: { marginTop: 14, backgroundColor: '#2f38ff', borderRadius: 9, padding: 12, alignItems: 'center' },
  submitText: { color: '#fff', fontWeight: '700' },
  msg: { marginTop: 10, fontSize: 13 },
  reqRow: { padding: 10, backgroundColor: '#fff', borderRadius: 8, marginBottom: 6 },
  reqStatus: { fontSize: 12, color: '#6b7280' },
  reqApproved: { color: '#4d7c0f' },
  reqRejected: { color: '#b42318' },
});
