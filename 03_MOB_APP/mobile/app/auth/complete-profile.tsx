import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { COLORS } from "@/config/theme";
import { CustomerApi } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { errorMessage } from "@/ui/hooks";
import { AppBar, AppText, Button, Chip, Field, InlineAlert, Screen, ScreenLoader } from "@/ui/primitives";
import { DateField } from "@/components/DateField";
import { parseUserDate, todayCanonical } from "@/utils/jalali";
import { EMAIL_PATTERN, isValidMobile, normalizeTarget } from "@/utils/validation";
import { afterSignIn, routeTarget, safeReturnUrl } from "@/utils/routes";
import { clearReferral, pendingReferral } from "@/utils/referral";

const GENDERS: { code: "male" | "female"; label: string }[] = [
  { code: "male", label: "Male" },
  { code: "female", label: "Female" },
];

/** Creates the customer profile linked to the signed-in account (customerCode = username), as B2C does. */
export default function CompleteProfileScreen() {
  const { culture, t, tk, mapError } = useI18n();
  const { ready, signedIn, user, customerReady, refreshCustomer } = useAuth();
  const { returnUrl } = useLocalSearchParams<{ returnUrl?: string }>();
  const back = safeReturnUrl(returnUrl);
  const loginUrl = back ? `/auth/login?returnUrl=${encodeURIComponent(back)}` : "/auth/login";

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [mobile, setMobile] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [gender, setGender] = useState<"" | "male" | "female">("");
  const [placeOfIssue, setPlaceOfIssue] = useState("");
  const [occupation, setOccupation] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Prefill from the account name and username, like the B2C page
  useEffect(() => {
    const parts = (user?.displayName ?? "").split(/\s+/).filter(Boolean);
    const username = user?.username ?? "";
    setFirstName((value) => value || (parts[0] ?? ""));
    setLastName((value) => value || parts.slice(1).join(" "));
    if (isValidMobile(username)) setMobile((value) => value || username);
  }, [user]);

  useEffect(() => {
    if (!ready) return;
    if (!signedIn) router.replace(routeTarget(loginUrl));
    else if (customerReady) router.replace(afterSignIn(true, returnUrl));
  }, [ready, signedIn, customerReady, loginUrl, returnUrl]);

  if (!ready || !signedIn || customerReady) {
    return (
      <Screen>
        <ScreenLoader />
      </Screen>
    );
  }

  // The B2C page words Core's problem codes for this form
  const pageError = (err: unknown): string => {
    const code = ((err as { code?: string | null } | null)?.code ?? "").toLowerCase();
    const invalidValue = tk("One of the values (name, national id, birth date or gender) is invalid; review the fields.");
    const specific: Record<string, string> = {
      "customer.duplicate_code": tk("A profile for this account already exists. Sign in instead; contact support if it persists."),
      "customer.duplicate_identifier": tk("This national id is already registered to another customer. Check the id or contact support."),
      "customer.invalid_email": tk("The email address is not valid; please fix it."),
      "customer.invalid_phone": tk("The landline number is not valid (e.g. 02112345678)."),
      "customer.invalid_code": tk("The account mobile number is not valid."),
      "customer.invalid_data": invalidValue,
      "customer.invalid_profile": invalidValue,
    };
    return (code && specific[code]) || errorMessage(err, mapError);
  };

  const submit = async () => {
    setError(null);
    const normalizedMobile = normalizeTarget(mobile).trim();
    const normalizedNationalId = normalizeTarget(nationalId).trim();
    const birth = parseUserDate(birthDate, culture);

    if (
      [firstName, lastName, mobile, nationalId, fatherName, birthDate, gender, placeOfIssue, occupation].some((value) => !value.trim()) ||
      !EMAIL_PATTERN.test(email.trim())
    ) {
      setError(t("لطفاً همه فیلدها را (با ایمیل معتبر) کامل کنید.", "Please fill all the fields below (with a valid email).", "يرجى إدخال جميع الحقول (مع بريد إلكتروني صحيح).", "Rellena todos los campos (con un correo válido)."));
      return;
    }
    if (!isValidMobile(normalizedMobile)) {
      setError(t("شماره موبایل ۱۱ رقمی وارد کنید (مثلاً ۰۹۱۲۱۲۳۴۵۶۷).", "Enter an 11-digit mobile number (e.g. 09121234567).", "أدخل رقم هاتف مكوّنًا من 11 رقمًا.", "Introduce un número de móvil de 11 dígitos."));
      return;
    }
    if (!/^\d{10}$/.test(normalizedNationalId)) {
      setError(t("کد ملی باید دقیقاً ۱۰ رقم باشد.", "National id must be exactly 10 digits.", "الرقم الوطني يجب أن يكون 10 أرقام.", "El código nacional debe tener exactamente 10 dígitos."));
      return;
    }
    if (!birth || birth > todayCanonical()) {
      setError(t("تاریخ تولد معتبر وارد کنید.", "Enter a valid birth date.", "أدخل تاريخ ميلاد صحيحًا.", "Introduce una fecha de nacimiento válida."));
      return;
    }

    const username = user?.username ?? normalizedMobile;
    setBusy(true);
    try {
      const created = await CustomerApi.register({
        customerCode: username,
        customerType: "Individual",
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        displayName: `${firstName.trim()} ${lastName.trim()}`.trim(),
        primaryMobile: normalizedMobile,
        primaryPhone: phone.trim() ? normalizeTarget(phone).trim() : null,
        primaryEmail: email.trim(),
        nationalId: normalizedNationalId,
        fatherName: fatherName.trim(),
        birthDate: birth,
        genderCode: gender,
        placeOfIssue: placeOfIssue.trim(),
        occupation: occupation.trim(),
      });

      // An invitation remembered from a ?ref= link is attached once, right after the profile exists
      const invite = await pendingReferral();
      if (invite && created?.id) {
        try {
          await CustomerApi.attachReferral(created.id, invite);
          await clearReferral();
        } catch {
          // The invitation is optional; a failed attach must not block the profile
        }
      }

      await refreshCustomer();
      router.replace(afterSignIn(true, returnUrl));
    } catch (err) {
      setError(pageError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <AppBar title={tk("Complete your profile")} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <AppText variant="h1">{tk("Complete your profile")}</AppText>
        <AppText variant="muted">{tk("To use the store you must complete this information; all fields are required.")}</AppText>
        {error ? <InlineAlert kind="error" message={error} /> : null}

        <Field label={tk("First name")} value={firstName} onChangeText={setFirstName} />
        <Field label={tk("Last name")} value={lastName} onChangeText={setLastName} />
        <Field label={tk("Mobile number")} value={mobile} onChangeText={setMobile} placeholder="0912 123 4567" keyboardType="phone-pad" autoComplete="tel" />
        <Field label={tk("National id")} value={nationalId} onChangeText={setNationalId} placeholder="0012345679" keyboardType="number-pad" maxLength={10} />
        <Field label={tk("Father's name")} value={fatherName} onChangeText={setFatherName} />
        <DateField label={`${tk("Birth date")} ${culture === "fa" ? tk("(Jalali)") : ""}`.trim()} value={birthDate} onChange={setBirthDate} culture={culture} />
        <View style={{ gap: 6 }}>
          <AppText variant="label">{tk("Gender")}</AppText>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {GENDERS.map((option) => (
              <Chip key={option.code} label={tk(option.label)} active={gender === option.code} onPress={() => setGender(option.code)} />
            ))}
          </View>
        </View>
        <Field label={tk("Place of issue")} value={placeOfIssue} onChangeText={setPlaceOfIssue} />
        <Field label={tk("Occupation")} value={occupation} onChangeText={setOccupation} />
        <Field label={tk("Landline phone")} value={phone} onChangeText={setPhone} placeholder="021 1234 5678" keyboardType="phone-pad" autoComplete="tel" />
        <Field label={tk("Email")} value={email} onChangeText={setEmail} placeholder="name@example.com" keyboardType="email-address" autoComplete="email" autoCapitalize="none" />
        <Button label={tk("Save and continue")} loading={busy} onPress={() => void submit()} />
      </ScrollView>
    </Screen>
  );
}
