import React, { useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS } from "../config/theme";
import { CultureCode } from "../i18n/types";
import { useI18n } from "../i18n/I18nContext";
import { AppText, Button, useUiFont } from "../ui/primitives";
import { Sheet } from "../components/Sheet";
import {
  GREGORIAN_MONTH_NAMES,
  JALALI_MONTHS,
  calendarBounds,
  gregorianMonthLength,
  jalaliMonthLength,
  parseUserDate,
  jalaliToday,
} from "../utils/jalali";
import { normalizeDigits, toLocaleDigits } from "../utils/format";
interface Props {
  label: string;
  /** yyyy/mm/dd in the user's calendar (Jalali for fa, Gregorian otherwise). */
  value: string;
  onChange: (value: string) => void;
  culture: CultureCode;
  error?: string;
  optional?: boolean;
}

/** Date field with a typed input plus a three-column picker; Jalali for `fa`, Gregorian otherwise. */
export function DateField({ label, value, onChange, culture, error, optional }: Props) {
  const { t } = useI18n();
  const font = useUiFont();
  const [open, setOpen] = useState(false);
  const jalali = culture === "fa";
  const placeholder = jalali ? "1370/05/12" : "1991/08/03";
  const bounds = calendarBounds(culture);
  const current = splitDate(value) ?? splitDate(placeholder)!;
  const [year, setYear] = useState(current.year);
  const [month, setMonth] = useState(current.month);
  const [day, setDay] = useState(current.day);

  const months = jalali ? JALALI_MONTHS : GREGORIAN_MONTH_NAMES[culture] ?? GREGORIAN_MONTH_NAMES.en;
  const daysInMonth = () => (jalali ? jalaliMonthLength(year, month) : gregorianMonthLength(year, month));
  const openPicker = () => {
    const start = splitDate(value) ?? splitDate(placeholder)!;
    setYear(start.year);
    setMonth(start.month);
    setDay(start.day);
    setOpen(true);
  };
  const confirm = () => {
    onChange(`${year}/${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`);
    setOpen(false);
  };
  const pickToday = () => {
    const today = jalali ? jalaliToday() : (() => { const now = new Date(); return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }; })();
    setYear(today.year);
    setMonth(today.month);
    setDay(today.day);
  };

  return (
    <View style={{ gap: 6 }}>
      <AppText variant="label">{label}</AppText>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={`${placeholder} ${jalali ? t("(جلالی)", "(Jalali)", "(جلالي)", "(jalalí)") : ""}`.trim()}
          placeholderTextColor={COLORS.muted}
          accessibilityLabel={label}
          style={{
            flex: 1,
            minHeight: 48,
            fontFamily: font,
            fontSize: 15.5,
            color: COLORS.text,
            backgroundColor: COLORS.surface,
            borderWidth: 1,
            borderColor: error ? COLORS.err : COLORS.border,
            borderRadius: RADIUS.md,
            paddingHorizontal: 14,
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("انتخاب تاریخ", "Pick a date", "اختر تاريخاً", "Elegir fecha")}
          onPress={openPicker}
          style={{ width: 48, height: 48, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="calendar-outline" size={20} color={COLORS.primaryDark} />
        </Pressable>
      </View>
      {error ? <AppText variant="caption" color={COLORS.err}>{error}</AppText> : null}

      <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
        <View style={{ flexDirection: "row", gap: 10, height: 280 }}>
          <PickerColumn culture={culture} items={range(bounds.maxYear, bounds.minYear).map(String)} selected={String(year)} onPick={(v) => { setYear(Number(v)); if (day > daysInMonthWith(jalali, Number(v), month)) setDay(daysInMonthWith(jalali, Number(v), month)); }} />
          <PickerColumn culture={culture} items={months} selected={months[month - 1]} onPick={(name) => { const m = months.indexOf(name) + 1; setMonth(m); if (day > daysInMonthWith(jalali, year, m)) setDay(daysInMonthWith(jalali, year, m)); }} />
          <PickerColumn culture={culture} items={range(1, daysInMonth()).map((d) => String(d))} selected={String(day)} onPick={(v) => setDay(Number(v))} />
        </View>
        {/* B2C datepicker: Clear and Today sit next to the apply button */}
        <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
          <Button compact variant="secondary" style={{ flex: 1 }} label={t("پاک کردن", "Clear", "مسح", "Borrar")} onPress={() => { onChange(""); setOpen(false); }} />
          <Button compact variant="secondary" style={{ flex: 1 }} label={t("امروز", "Today", "اليوم", "Hoy")} onPress={pickToday} />
          <Button style={{ flex: 1 }} label={t("تأیید", "Confirm", "تأكيد", "Confirmar")} onPress={confirm} />
        </View>
      </Sheet>
    </View>
  );
}

function daysInMonthWith(jalali: boolean, y: number, m: number): number {
  return jalali ? jalaliMonthLength(y, m) : gregorianMonthLength(y, m);
}

function splitDate(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{3,4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/.exec(normalizeDigits(value).trim());
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function range(from: number, to: number): number[] {
  const step = from <= to ? 1 : -1;
  const out: number[] = [];
  for (let v = from; step > 0 ? v <= to : v >= to; v += step) out.push(v);
  return out;
}

function PickerColumn({ items, selected, onPick, culture }: { items: string[]; selected: string; onPick: (value: string) => void; culture: CultureCode }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg, borderRadius: RADIUS.md }} showsVerticalScrollIndicator={false}>
      {items.map((item) => {
        const active = item === selected;
        return (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onPick(item)}
            style={{ paddingVertical: 10, alignItems: "center", backgroundColor: active ? COLORS.primary : "transparent" }}
          >
            <AppText style={{ color: active ? "#ffffff" : COLORS.text, fontWeight: active ? "700" : "400" }}>{toLocaleDigits(item, culture)}</AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
