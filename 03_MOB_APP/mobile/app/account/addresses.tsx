import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS } from "@/config/theme";
import { CustomerApi, type Address, type AddressInput } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { errorWithOverrides, useAsync, useRequireAuth } from "@/ui/hooks";
import { AppText, Button, Card, Chip, Divider, EmptyState, ErrorState, Field, InlineAlert, Screen, ScreenLoader, ScrollBody, useToast, type IconName } from "@/ui/primitives";
import { AccountAppBar } from "@/components/AccountMenu";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Sheet } from "@/components/Sheet";
import { normalizeDigits } from "@/utils/format";

/** Types the address form offers (B2C Addresses.cshtml). Addresses created elsewhere may carry other codes. */
const FORM_TYPES = ["home", "work", "other"] as const;
type FormType = (typeof FORM_TYPES)[number];

interface FormState {
  id: string | null;
  version: number;
  /** Kept as it is when an existing address is edited (B2C sends the original type back) */
  addressTypeCode: string;
  title: string;
  district: string;
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  recipientName: string;
  recipientMobile: string;
  isDefault: boolean;
}

const EMPTY_FORM: FormState = {
  id: null,
  version: 0,
  addressTypeCode: "home",
  title: "",
  district: "",
  addressLine1: "",
  addressLine2: "",
  postalCode: "",
  recipientName: "",
  recipientMobile: "",
  isDefault: false,
};

/** Address book (add, edit, set default, remove), matching B2C Account/Addresses.cshtml and its page model. */
export default function AddressesScreen() {
  const { tk, t, mapError } = useI18n();
  const { customerId, customerReady } = useAuth();
  useRequireAuth();
  const toast = useToast();
  const router = useRouter();

  const list = useAsync(
    async () => {
      if (!customerId) return [] as Address[];
      const all = await CustomerApi.addresses(customerId);
      return (all ?? []).filter((a) => a.isActive !== false);
    },
    [customerId]
  );

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<Address | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // B2C TypeLabel; "shipping" is the type the wizard gives an address saved during checkout
  const typeLabel = (code: string): string =>
    (({ home: tk("Home"), work: tk("Work"), other: tk("Other"), shipping: tk("Shipping address") }) as Record<string, string>)[code] ?? code;
  const typeIcon = (code: string): IconName =>
    (({ home: "home-outline", work: "briefcase-outline", other: "location-outline", shipping: "cube-outline" }) as Record<string, IconName>)[code] ?? "location-outline";

  // The B2C page words the problem codes for this screen
  const pageError = (err: unknown) =>
    errorWithOverrides(err, mapError, {
      "customer.not_found": tk("Address not found; it may be removed."),
      "files.not_found": tk("Address not found; it may be removed."),
      "customer.version_conflict": tk("Address changed concurrently; refresh the page."),
      "core.database.concurrency_conflict": tk("Address changed concurrently; refresh the page."),
      "customer.invalid_data": tk("Address data is incomplete."),
    });

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (addr: Address) => {
    setForm({
      id: addr.id,
      version: addr.version,
      addressTypeCode: addr.addressTypeCode ?? "other",
      title: addr.title ?? "",
      district: addr.district ?? "",
      addressLine1: addr.addressLine1 ?? "",
      addressLine2: addr.addressLine2 ?? "",
      postalCode: addr.postalCode ?? "",
      recipientName: addr.recipientName ?? "",
      recipientMobile: addr.recipientMobile ?? "",
      isDefault: !!addr.isDefault,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const saveForm = async () => {
    if (!customerId) return;
    setFormError(null);
    if (!form.title.trim() || !form.addressLine1.trim()) {
      setFormError(tk("Address data is incomplete."));
      return;
    }
    const optional = (value: string) => value.trim() || undefined;
    // B2C page model: adding sends every field of the form; editing sends the text fields only, with the
    // address type it already has and isDefault false.
    const payload: AddressInput = form.id
      ? {
          addressTypeCode: form.addressTypeCode,
          title: form.title.trim(),
          countryCode: "IR",
          addressLine1: form.addressLine1.trim(),
          addressLine2: optional(form.addressLine2),
          postalCode: optional(normalizeDigits(form.postalCode)),
          recipientName: optional(form.recipientName),
          recipientMobile: optional(normalizeDigits(form.recipientMobile)),
          isDefault: false,
          displayOrder: 1,
          version: form.version,
        }
      : {
          addressTypeCode: form.addressTypeCode,
          title: form.title.trim(),
          countryCode: "IR",
          district: optional(form.district),
          addressLine1: form.addressLine1.trim(),
          addressLine2: optional(form.addressLine2),
          postalCode: optional(normalizeDigits(form.postalCode)),
          recipientName: optional(form.recipientName),
          recipientMobile: optional(normalizeDigits(form.recipientMobile)),
          recipientPhone: undefined,
          isDefault: form.isDefault,
          displayOrder: 1,
        };
    const editing = form.id !== null;
    setSaving(true);
    try {
      if (form.id) await CustomerApi.updateAddress(customerId, form.id, payload);
      else await CustomerApi.addAddress(customerId, payload);
      setFormOpen(false);
      await list.reload();
      toast.show(tk("Address saved."), "ok");
    } catch (err) {
      setFormError(pageError(err));
    } finally {
      setSaving(false);
    }
  };

  const setDefault = async (addr: Address) => {
    if (!customerId) return;
    setBusyId(addr.id);
    try {
      await CustomerApi.setDefaultAddress(customerId, addr.id, addr.version);
      await list.reload();
      toast.show(tk("Default address updated."), "ok");
    } catch (err) {
      toast.show(pageError(err), "error");
    } finally {
      setBusyId(null);
    }
  };

  const confirmRemove = async () => {
    if (!customerId || !removing) return;
    setBusyId(removing.id);
    setRemoveError(null);
    try {
      await CustomerApi.removeAddress(customerId, removing.id, removing.version);
      setRemoving(null);
      await list.reload();
      toast.show(tk("Address removed."), "ok");
    } catch (err) {
      setRemoveError(pageError(err));
    } finally {
      setBusyId(null);
    }
  };

  const addresses = list.data ?? [];
  const editing = form.id !== null;
  const crumbs = [{ label: tk("My account"), onPress: () => router.navigate("/account") }, { label: tk("Addresses") }];

  return (
    <Screen>
      <AccountAppBar title={tk("My addresses")} right={<Button compact label={tk("Add address")} icon="add" onPress={openAdd} />} />
      {!customerReady || list.loading ? (
        <ScreenLoader />
      ) : list.error ? (
        <ErrorState message={pageError(list.error)} onRetry={() => list.reload()} />
      ) : addresses.length === 0 ? (
        <ScrollBody>
          <Breadcrumbs items={crumbs} />
          <EmptyState
            icon="location-outline"
            title={tk("No addresses yet; add your first one.")}
            action={<Button label={tk("Add address")} icon="add" onPress={openAdd} />}
          />
        </ScrollBody>
      ) : (
        <ScrollBody contentStyle={{ gap: 12 }}>
          <Breadcrumbs items={crumbs} />
          {addresses.map((addr) => {
            const fullLine = [addr.provinceCode, addr.cityCode, addr.district, addr.addressLine1, addr.addressLine2].filter(Boolean).join("، ");
            const type = typeLabel(addr.addressTypeCode ?? "");
            return (
              <Card key={addr.id} style={{ gap: 10 }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                  <AppText variant="title" style={{ flex: 1 }}>{addr.title || type}</AppText>
                  {addr.isDefault ? <Chip label={tk("Default")} icon="checkmark-circle" tint="green" /> : null}
                  <Chip label={type} icon={typeIcon(addr.addressTypeCode ?? "")} />
                </View>
                <AppText variant="muted">{fullLine}</AppText>
                {addr.postalCode ? <AppText variant="caption" style={{ textAlign: "left" }}>{addr.postalCode}</AppText> : null}
                {addr.recipientName || addr.recipientMobile ? (
                  <AppText variant="caption">
                    {`${tk("Recipient:")} ${addr.recipientName ?? ""}${addr.recipientMobile ? ` · ${addr.recipientMobile}` : ""}`}
                  </AppText>
                ) : null}
                <Divider />
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {!addr.isDefault ? (
                    <Button compact variant="ghost" label={tk("Set default")} loading={busyId === addr.id} onPress={() => void setDefault(addr)} />
                  ) : null}
                  <Button compact variant="ghost" icon="create-outline" label={tk("Edit")} onPress={() => openEdit(addr)} />
                  <Button compact variant="ghost" icon="trash-outline" label={tk("Remove")} onPress={() => { setRemoveError(null); setRemoving(addr); }} />
                </View>
              </Card>
            );
          })}
        </ScrollBody>
      )}

      {/* The action sits in the footer of the dialog, so the form can be sent without scrolling to its end */}
      <Sheet
        visible={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={editing ? tk("Edit") : tk("Add a new address")}
        footer={<Button label={editing ? tk("Save") : tk("Add address")} icon={editing ? "checkmark-outline" : "add"} loading={saving} onPress={() => void saveForm()} />}
      >
        <View style={{ gap: 12, paddingVertical: 6 }}>
          {formError ? <InlineAlert kind="error" message={formError} /> : null}
          {!editing ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {FORM_TYPES.map((code) => (
                <Chip key={code} label={typeLabel(code)} active={form.addressTypeCode === code} onPress={() => setForm((f) => ({ ...f, addressTypeCode: code }))} />
              ))}
            </View>
          ) : null}
          <Field label={tk("Title")} value={form.title} onChangeText={(title) => setForm((f) => ({ ...f, title }))} placeholder={t("مثلاً: خانه، محل کار", "e.g. Home, Office", "مثلاً: المنزل، مكتب العمل", "p. ej. Casa, Oficina")} />
          {!editing ? (
            <Field label={t("شهر / محله", "City / district", "المدينة / الحي", "Ciudad / distrito")} value={form.district} onChangeText={(district) => setForm((f) => ({ ...f, district }))} />
          ) : null}
          <Field label={tk("Address line 1")} value={form.addressLine1} onChangeText={(addressLine1) => setForm((f) => ({ ...f, addressLine1 }))} />
          <Field label={tk("Address line 2")} value={form.addressLine2} onChangeText={(addressLine2) => setForm((f) => ({ ...f, addressLine2 }))} />
          <Field label={tk("Postal code")} value={form.postalCode} onChangeText={(postalCode) => setForm((f) => ({ ...f, postalCode }))} keyboardType="number-pad" inputStyle={{ textAlign: "left" }} />
          <Field label={tk("Recipient name")} value={form.recipientName} onChangeText={(recipientName) => setForm((f) => ({ ...f, recipientName }))} />
          <Field label={tk("Recipient mobile")} value={form.recipientMobile} onChangeText={(recipientMobile) => setForm((f) => ({ ...f, recipientMobile }))} keyboardType="phone-pad" inputStyle={{ textAlign: "left" }} />
          {!editing ? (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: form.isDefault }}
              onPress={() => setForm((f) => ({ ...f, isDefault: !f.isDefault }))}
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <Ionicons name={form.isDefault ? "checkbox" : "square-outline"} size={22} color={form.isDefault ? COLORS.primary : COLORS.muted} />
              <AppText>{tk("Make this my default address")}</AppText>
            </Pressable>
          ) : null}
        </View>
      </Sheet>

      <Sheet visible={removing !== null} onClose={() => setRemoving(null)} title={tk("Remove")}>
        <View style={{ gap: 12, paddingVertical: 8 }}>
          <AppText>{`«${removing?.title || removing?.addressLine1 || ""}» ${tk("will be removed. Continue?")}`}</AppText>
          {removeError ? <InlineAlert kind="error" message={removeError} /> : null}
          <Button variant="danger" label={tk("Remove")} loading={busyId === removing?.id} onPress={() => void confirmRemove()} />
          <Button variant="secondary" label={tk("Cancel")} onPress={() => setRemoving(null)} />
        </View>
      </Sheet>
    </Screen>
  );
}
