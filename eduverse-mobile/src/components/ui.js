import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePrefs } from '../context/PrefsContext';
import { initials } from '../lib/utils';

/** Yazı boyutu ayarına (küçük/orta/büyük) uyan Text */
export function Txt({ style, size = 15, weight, color, muted, children, ...rest }) {
  const { c, scale } = usePrefs();
  return (
    <Text
      {...rest}
      style={[{ fontSize: size * scale, color: color || (muted ? c.muted : c.text) }, weight ? { fontWeight: weight } : null, style]}
    >
      {children}
    </Text>
  );
}

export function Screen({ children, scroll, onRefresh, refreshing, style, contentStyle, edges }) {
  const { c } = usePrefs();
  const safeEdges = edges || ['top', 'left', 'right'];
  if (scroll) {
    return (
      <SafeAreaView edges={safeEdges} style={[{ flex: 1, backgroundColor: c.bg }, style]}>
        <ScrollView
          contentContainerStyle={[{ padding: 16, paddingBottom: 32 }, contentStyle]}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.primary} colors={[c.primary]} /> : undefined}
        >
          {children}
        </ScrollView>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView edges={safeEdges} style={[{ flex: 1, backgroundColor: c.bg }, style]}>
      {children}
    </SafeAreaView>
  );
}

export function Header({ title, subtitle, right, left, onBack }) {
  const { c } = usePrefs();
  return (
    <View style={s.header}>
      {onBack ? (
        <TouchableOpacity onPress={onBack} style={s.headerBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={c.text} />
        </TouchableOpacity>
      ) : left || null}
      <View style={{ flex: 1 }}>
        <Txt size={22} weight="700" numberOfLines={1}>{title}</Txt>
        {subtitle ? <Txt size={13} muted numberOfLines={1}>{subtitle}</Txt> : null}
      </View>
      <View style={s.headerRight}>{right}</View>
    </View>
  );
}

export function IconBtn({ name, onPress, color, badge, size = 22, style, disabled }) {
  const { c } = usePrefs();
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} style={[s.iconBtn, style]} hitSlop={6}>
      <Ionicons name={name} size={size} color={disabled ? c.muted : color || c.text} />
      {badge ? (
        <View style={[s.badge, { backgroundColor: c.danger }]}>
          <Text style={s.badgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

export function Btn({ title, onPress, variant = 'primary', icon, loading, disabled, small, style, full }) {
  const { c } = usePrefs();
  const bg = variant === 'primary' ? c.primary : variant === 'danger' ? c.danger : variant === 'secondary' ? c.cardAlt : 'transparent';
  const fg = variant === 'primary' || variant === 'danger' ? '#FFFFFF' : variant === 'ghost' ? c.primary : c.text;
  const off = disabled || loading;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={off}
      activeOpacity={0.8}
      style={[
        s.btn,
        { backgroundColor: bg, opacity: off ? 0.55 : 1, paddingVertical: small ? 8 : 13, paddingHorizontal: small ? 12 : 18 },
        variant === 'secondary' ? { borderWidth: 1, borderColor: c.border } : null,
        full ? { alignSelf: 'stretch' } : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={fg} style={{ marginRight: title ? 6 : 0 }} /> : null}
          {title ? <Txt size={small ? 13 : 15} weight="600" color={fg}>{title}</Txt> : null}
        </>
      )}
    </TouchableOpacity>
  );
}

export function Input({ label, style, inputStyle, secure, multiline, error, ...rest }) {
  const { c, scale } = usePrefs();
  const [hidden, setHidden] = useState(!!secure);
  return (
    <View style={[{ marginBottom: 14 }, style]}>
      {label ? <Txt size={12} muted weight="600" style={{ marginBottom: 6 }}>{label}</Txt> : null}
      <View style={[s.inputWrap, { backgroundColor: c.input, borderColor: error ? c.danger : c.border }]}>
        <TextInput
          {...rest}
          secureTextEntry={hidden}
          multiline={multiline}
          placeholderTextColor={c.muted}
          style={[
            { flex: 1, color: c.text, fontSize: 15 * scale, paddingVertical: multiline ? 10 : 11, paddingHorizontal: 12, textAlignVertical: multiline ? 'top' : 'center' },
            multiline ? { minHeight: 90 } : null,
            inputStyle,
          ]}
        />
        {secure ? (
          <TouchableOpacity onPress={() => setHidden(!hidden)} style={{ paddingHorizontal: 12 }}>
            <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={20} color={c.muted} />
          </TouchableOpacity>
        ) : null}
      </View>
      {error ? <Txt size={12} color={c.danger} style={{ marginTop: 4 }}>{error}</Txt> : null}
    </View>
  );
}

export function Card({ children, style, onPress, onLongPress }) {
  const { c } = usePrefs();
  const base = [s.card, { backgroundColor: c.card, borderColor: c.border }, style];
  if (onPress || onLongPress) {
    return (
      <TouchableOpacity activeOpacity={0.8} onPress={onPress} onLongPress={onLongPress} style={base}>
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={base}>{children}</View>;
}

export function Avatar({ name, uri, size = 40, online }) {
  const { c } = usePrefs();
  return (
    <View style={{ width: size, height: size }}>
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.cardAlt }} />
      ) : (
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.38 }}>{initials(name)}</Text>
        </View>
      )}
      {online !== undefined && online !== null ? (
        <View
          style={{
            position: 'absolute', right: 0, bottom: 0, width: size * 0.3, height: size * 0.3, borderRadius: size * 0.15,
            backgroundColor: online ? c.success : c.muted, borderWidth: 2, borderColor: c.card,
          }}
        />
      ) : null}
    </View>
  );
}

export function Loading({ style }) {
  const { c } = usePrefs();
  return (
    <View style={[{ paddingVertical: 48, alignItems: 'center' }, style]}>
      <ActivityIndicator size="large" color={c.primary} />
    </View>
  );
}

export function Empty({ icon = 'albums-outline', title, hint, children }) {
  const { c } = usePrefs();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 }}>
      <Ionicons name={icon} size={48} color={c.muted} />
      <Txt weight="600" style={{ marginTop: 12, textAlign: 'center' }}>{title}</Txt>
      {hint ? <Txt size={13} muted style={{ marginTop: 4, textAlign: 'center' }}>{hint}</Txt> : null}
      {children ? <View style={{ marginTop: 16 }}>{children}</View> : null}
    </View>
  );
}

export function Segmented({ value, onChange, items, style }) {
  const { c } = usePrefs();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[{ flexGrow: 0, marginBottom: 12 }, style]} contentContainerStyle={{ gap: 8 }}>
      {items.map((it) => {
        const active = value === it.id;
        return (
          <TouchableOpacity
            key={it.id}
            onPress={() => onChange(it.id)}
            style={[s.chip, { backgroundColor: active ? c.primary : c.card, borderColor: active ? c.primary : c.border }]}
          >
            {it.icon ? <Ionicons name={it.icon} size={15} color={active ? '#fff' : c.muted} style={{ marginRight: 5 }} /> : null}
            <Txt size={13} weight="600" color={active ? '#fff' : c.text}>{it.label}</Txt>
            {it.badge ? (
              <View style={[s.chipBadge, { backgroundColor: active ? '#fff' : c.danger }]}>
                <Text style={{ color: active ? c.primary : '#fff', fontSize: 10, fontWeight: '700' }}>{it.badge}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

export function Toggle({ label, hint, value, onValueChange }) {
  const { c } = usePrefs();
  return (
    <View style={s.toggleRow}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Txt weight="500">{label}</Txt>
        {hint ? <Txt size={12} muted>{hint}</Txt> : null}
      </View>
      <Switch
        value={!!value}
        onValueChange={onValueChange}
        trackColor={{ false: c.border, true: c.primary }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

/** Alttan açılan sayfa (modal) */
export function Sheet({ visible, onClose, title, children, full }) {
  const { c } = usePrefs();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: c.overlay, justifyContent: 'flex-end' }} onPress={onClose}>
        <Pressable
          onPress={() => {}}
          style={{
            backgroundColor: c.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16,
            maxHeight: '88%', minHeight: full ? '70%' : undefined,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
            <Txt size={18} weight="700" style={{ flex: 1 }}>{title}</Txt>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={24} color={c.muted} />
            </TouchableOpacity>
          </View>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function MenuItem({ icon, label, hint, onPress, badge, danger, right }) {
  const { c } = usePrefs();
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} style={[s.menuItem, { borderBottomColor: c.border }]}>
      <View style={[s.menuIcon, { backgroundColor: danger ? 'rgba(239,68,68,0.15)' : c.primarySoft }]}>
        <Ionicons name={icon} size={20} color={danger ? c.danger : c.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt weight="500" color={danger ? c.danger : undefined}>{label}</Txt>
        {hint ? <Txt size={12} muted>{hint}</Txt> : null}
      </View>
      {badge ? (
        <View style={[s.badge, { position: 'relative', top: 0, right: 0, marginRight: 8, backgroundColor: c.danger }]}>
          <Text style={s.badgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
      {right || <Ionicons name="chevron-forward" size={18} color={c.muted} />}
    </TouchableOpacity>
  );
}

export function ProgressBar({ value, color }) {
  const { c } = usePrefs();
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: c.border, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(100, value))}%`, height: '100%', backgroundColor: color || c.primary }} />
    </View>
  );
}

/** Basit liste yardımcısı: çekip yenileme + boş durum */
export function List({ data, renderItem, keyExtractor, onRefresh, refreshing, empty, header, contentStyle, ...rest }) {
  const { c } = usePrefs();
  return (
    <FlatList
      data={data}
      renderItem={renderItem}
      keyExtractor={keyExtractor || ((it) => String(it.id))}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      contentContainerStyle={[{ padding: 16, paddingBottom: 32 }, contentStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.primary} colors={[c.primary]} /> : undefined}
      {...rest}
    />
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  headerBtn: { marginRight: 8, marginLeft: -6, padding: 4 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconBtn: { padding: 8 },
  badge: { position: 'absolute', top: 2, right: 0, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  chipBadge: { marginLeft: 6, minWidth: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  menuIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
});
