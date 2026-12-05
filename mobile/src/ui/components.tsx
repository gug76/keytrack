import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
export const colors = { background: '#020d08', surface: '#0b1d13', line: '#284335', text: '#f4fff7', muted: '#afc5b8', accent: '#18e986', danger: '#ffb2b2' };

export function Action({ label, onPress, disabled = false, secondary = false }: {
  label: string; onPress: () => void; disabled?: boolean; secondary?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [ui.action, secondary && ui.secondaryAction, disabled && ui.disabled, pressed && ui.pressed]}>
    <Text style={[ui.actionText, secondary && ui.secondaryActionText]}>{label}</Text>
  </Pressable>;
}
export function Page({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return <SafeAreaView edges={['top', 'left', 'right']} style={ui.page}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.scroll}>
      <Text accessibilityRole="header" style={ui.title}>{title}</Text>
      <Text style={ui.subtitle}>{subtitle}</Text>
      {children}
    </ScrollView>
  </SafeAreaView>;
}
export function Detail({ label, value }: { label: string; value: string }) {
  return <View style={ui.detail}><Text style={ui.body}>{label}</Text><Text style={ui.value}>{value}</Text></View>;
}
export const ui = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 22, paddingBottom: 32, gap: 18, width: '100%', maxWidth: 600, alignSelf: 'center', flexGrow: 1 },
  title: { color: colors.text, fontWeight: '700', fontSize: 27 },
  subtitle: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: -8 },
  section: { color: colors.text, fontWeight: '600', fontSize: 19 },
  body: { color: colors.muted, fontSize: 15, lineHeight: 23, flexShrink: 1 },
  value: { color: colors.text, fontSize: 15, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  panel: { borderRadius: 12, padding: 18, backgroundColor: colors.surface, gap: 14 },
  detail: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  divider: { borderBottomWidth: 1, borderColor: colors.line, paddingBottom: 16 },
  action: { minHeight: 50, borderRadius: 10, paddingVertical: 13, paddingHorizontal: 18, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.accent },
  actionText: { color: '#012410', fontSize: 15, fontWeight: '700', textAlign: 'center' },
  secondaryAction: { backgroundColor: '#163323', borderWidth: 1, borderColor: '#365d45' },
  secondaryActionText: { color: colors.text },
  disabled: { opacity: 0.45 }, pressed: { opacity: 0.75 },
  error: { color: colors.danger, fontSize: 15, lineHeight: 23 }, status: { color: colors.accent, fontSize: 14, fontWeight: '600' },
});
