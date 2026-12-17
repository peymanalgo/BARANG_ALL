import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { COLORS, RADIUS } from "@/config/theme";
import { CustomerApi } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { errorWithOverrides, useAsync, useRequireAuth } from "@/ui/hooks";
import { AppText, Button, Card, ErrorState, Field, InlineAlert, Screen, ScreenLoader, ScrollBody, useToast } from "@/ui/primitives";
import { AccountAppBar } from "@/components/AccountMenu";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DateField } from "@/components/DateField";
import { maskNationalId, normalizeDigits, formatPercent } from "@/utils/format";
import { formatInUserCalendar, parseUserDate } from "@/utils/jalali";

/** Customer profile view & edit, matching B2C Account/Profile.cshtml(.cs). */
export default function ProfileScreen() {
  const { culture, tk, t, mapError } = useI18n();
  const { customerId, customerReady, refreshCustomer } = useAuth();
  useRequireAuth();
  const toast = useToast();
  const router = useRouter();

  const profile = useAsync(() => (customerId ? CustomerApi.get(customerId) : Promise.resolve(null)), [customerId]);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  /** Empty until the customer types one: the current name is only the placeholder, and an empty field saves "First Last" (B2C) */
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [currentDisplayName, setCurrentDisplayName] = useState("");
  const [mobile, setMobile] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [nationalIdInput, setNationalIdInput] = useState("");
  const [existingNationalId, setExistingNationalId] = useState("");
  const [birthDateDisplay, setBirthDateDisplay] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    const c = profile.data;
    if (!c) return;
    const ip = c.individualProfile;
    setFirstName(ip?.firstName ?? "");
    setLastName(ip?.lastName ?? "");
    setCurrentDisplayName(c.displayName ?? "");
    setDisplayNameInput("");
    setMobile(c.primaryMobile ?? "");
    setPhone(c.primaryPhone ?? "");
    setEmail(c.primaryEmail ?? "");
    const rawNid = ip?.nationalId ?? "";
    setExistingNationalId(rawNid);
    setNationalIdInput(rawNid ? maskNationalId(rawNid) : "");
    setBirthDateDisplay(formatInUserCalendar(ip?.birthDate, culture));
  }, [profile.data, culture]);

  const filled = [firstName, lastName, mobile, email, existingNationalId || nationalIdInput].filter((v) => v.trim().length > 0).length;
  const completeness = Math.round((filled * 100) / 5);

  const pageError = (err: unknown) =>
    errorWithOverrides(err, mapError, {
      "customer.version_conflict": tk("Profile changed concurrently; refresh and retry."),
      "core.database.concurrency_conflict": tk("Profile changed concurrently; refresh and retry."),
    });

  const save = async () => {
    const c = profile.data;
    if (!c || !customerId) return;
    setSaveError(null);
    setSavedBanner(false);
    if (!firstName.trim() || !lastName.trim() || !mobile.trim()) {
      setSaveError(tk("First name, last name and mobile are required."));
      return;
    }
    let birthDateIso: string | null = null;
    if (birthDateDisplay.trim()) {
      birthDateIso = parseUserDate(birthDateDisplay, culture);
      if (!birthDateIso) {
        setSaveError(tk("Birth date is not valid."));
        return;
      }
    }
    const cleanNid = normalizeDigits(nationalIdInput).trim();
    const resolvedNationalId = !cleanNid || cleanNid.includes("•") ? (existingNationalId || null) : cleanNid;

    setSaving(true);
    try {
      await CustomerApi.update(customerId, {
        displayName: displayNameInput.trim() || `${firstName.trim()} ${lastName.trim()}`,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        nationalId: resolvedNationalId,
        primaryMobile: normalizeDigits(mobile).trim(),
        primaryPhone: normalizeDigits(phone).trim() || null,
        primaryEmail: email.trim() || null,
        birthDate: birthDateIso,
        version: c.version,
        profileVersion: c.individualProfile?.version ?? 0,
      });
      await Promise.all([profile.reload(), refreshCustomer()]);
      setSavedBanner(true);
      toast.show(tk("Profile saved."), "ok");
    } catch (err) {
      setSaveError(pageError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <AccountAppBar title={tk("My profile")} />
      {!customerReady || profile.loading ? (
        <ScreenLoader />
      ) : profile.error ? (
        <ErrorState message={pageError(profile.error)} onRetry={() => profile.reload()} />
      ) : (
        <ScrollBody keyboard contentStyle={{ gap: 14 }}>
          <Breadcrumbs items={[{ label: tk("My account"), onPress: () => router.navigate("/account") }, { label: tk("Profile") }]} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <AppText variant="h1" style={{ flex: 1 }}>{tk("My profile")}</AppText>
            {profile.data?.customerCode ? <AppText variant="caption" style={{ textAlign: "left" }}>{profile.data.customerCode}</AppText> : null}
          </View>

          {/* Completeness bar */}
          <View style={{ gap: 6 }}>
            <AppText variant="label">{tk("Profile completeness")}</AppText>
            <View style={{ height: 8, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface2, overflow: "hidden" }}>
              <View style={{ width: `${completeness}%`, height: "100%", backgroundColor: completeness >= 100 ? COLORS.ok : COLORS.primary }} />
            </View>
            <AppText variant="caption">{`${formatPercent(completeness, culture)} ${tk("complete")}`}</AppText>
          </View>

          {savedBanner ? <InlineAlert kind="ok" message={tk("Profile saved.")} /> : null}
          {saveError ? <InlineAlert kind="error" message={saveError} /> : null}

          <Card style={{ gap: 12 }}>
            <Field label={tk("First name")} value={firstName} onChangeText={setFirstName} />
            <Field label={tk("Last name")} value={lastName} onChangeText={setLastName} />
            <Field label={tk("Display name (optional)")} value={displayNameInput} onChangeText={setDisplayNameInput} placeholder={currentDisplayName} />
            <Field label={tk("Mobile")} value={mobile} onChangeText={setMobile} keyboardType="phone-pad" inputStyle={{ textAlign: "left" }} />
            <Field label={t("تلفن ثابت (اختیاری)", "Phone (optional)", "الهاتف الثابت", "Teléfono (opcional)")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" inputStyle={{ textAlign: "left" }} />
            <Field label={tk("Email")} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" inputStyle={{ textAlign: "left" }} />
            <Field
              label={tk("National ID")}
              value={nationalIdInput}
              onChangeText={setNationalIdInput}
              keyboardType="number-pad"
              maxLength={10}
              placeholder="••••••••••"
              hint={existingNationalId ? tk("Leave masked to keep the current value.") : undefined}
              inputStyle={{ textAlign: "left" }}
            />
            <DateField
              label={t("تاریخ تولد (اختیاری)", "Birth date (optional)", "تاريخ الميلاد", "Fecha de nacimiento (opcional)")}
              value={birthDateDisplay}
              onChange={setBirthDateDisplay}
              culture={culture}
              optional
            />
            <Button label={tk("Save changes")} loading={saving} onPress={() => void save()} />
            <AppText variant="caption">{tk("Dates are Jalali in Persian and Gregorian in other languages.")}</AppText>
          </Card>
        </ScrollBody>
      )}
    </Screen>
  );
}
