import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { COLORS } from "@/config/theme";
import { AuthApi } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { errorMessage } from "@/ui/hooks";
import { AppBar, AppText, Button, Field, InlineAlert, Screen } from "@/ui/primitives";
import { AUTH_INPUT, AuthShell } from "@/components/AuthShell";
import { isValidTarget, maskTarget, normalizeTarget, passwordMeetsPolicy } from "@/utils/validation";
import { afterSignIn, safeReturnUrl } from "@/utils/routes";
import { rememberReferral } from "@/utils/referral";

/** Two steps like B2C: name and email/mobile, then the verification code and a password. */
export default function RegisterScreen() {
  const { t, tk, mapError } = useI18n();
  const { signIn } = useAuth();
  const { returnUrl, inviteCode, ref } = useLocalSearchParams<{ returnUrl?: string; inviteCode?: string; ref?: string }>();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [target, setTarget] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [invite, setInvite] = useState(typeof inviteCode === "string" ? inviteCode : typeof ref === "string" ? ref : "");
  const [codeSent, setCodeSent] = useState(false);
  const [masked, setMasked] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"send" | "verify" | null>(null);

  const back = safeReturnUrl(returnUrl);
  const loginUrl = back ? `/auth/login?returnUrl=${encodeURIComponent(back)}` : "/auth/login";

  useEffect(() => {
    void rememberReferral(inviteCode ?? ref);
  }, [inviteCode, ref]);

  const sendCode = async () => {
    setError(null);
    if (!firstName.trim() || !lastName.trim()) {
      setError(t("نام و نام خانوادگی را وارد کنید.", "Enter your first and last name.", "أدخل الاسم والعائلة.", "Introduce tu nombre y apellido."));
      return;
    }
    if (!isValidTarget(target)) {
      setError(
        t(
          "یک ایمیل معتبر یا شماره موبایل ۱۱ رقمی (مثلاً ۰۹۱۲۱۲۳۴۵۶۷) وارد کنید.",
          "Enter a valid email address or 11-digit mobile number (e.g. 09121234567).",
          "أدخل بريدًا إلكترونيًا صحيحًا أو رقم هاتف مكوّنًا من 11 رقمًا.",
          "Introduce un correo válido o un número de móvil de 11 dígitos."
        )
      );
      return;
    }
    setBusy("send");
    try {
      await AuthApi.otpRequest(normalizeTarget(target));
      setMasked(maskTarget(normalizeTarget(target)));
      setCodeSent(true);
    } catch (err) {
      setError(errorMessage(err, mapError));
    } finally {
      setBusy(null);
    }
  };

  const verify = async () => {
    setError(null);
    if (!code.trim()) {
      setError(t("کد تأیید را وارد کنید.", "Enter the verification code.", "أدخل رمز التحقق.", "Introduce el código de verificación."));
      return;
    }
    if (!passwordMeetsPolicy(password)) {
      setError(
        password
          ? t("رمز عبور باید حداقل ۹ کاراکتر و شامل حرف بزرگ، حرف کوچک و رقم باشد.", "Password must be at least 9 characters and include an uppercase letter, a lowercase letter and a digit.", "يجب أن تكون كلمة المرور 9 أحرف على الأقل وتتضمن حرفًا كبيرًا وحرفًا صغيرًا ورقمًا.", "La contraseña debe tener al menos 9 caracteres e incluir una mayúscula, una minúscula y un dígito.")
          : t("رمز عبور الزامی است (حداقل ۹ کاراکتر با حروف بزرگ، حرف کوچک و رقم).", "The password is required (at least 9 characters with an uppercase letter, a lowercase letter and a digit).", "كلمة المرور مطلوبة (9 أحرف على الأقل مع حرف كبير وحرف صغير ورقم).", "La contraseña es obligatoria (al menos 9 caracteres con mayúscula, minúscula y un dígito).")
      );
      return;
    }
    if (confirm !== password) {
      setError(t("تکرار رمز عبور با رمز عبور یکسان نیست.", "The confirmation does not match the password.", "تأكيد كلمة المرور لا يطابق كلمة المرور.", "La confirmación no coincide con la contraseña."));
      return;
    }
    setBusy("verify");
    try {
      const result = await AuthApi.otpRegister({
        target: normalizeTarget(target),
        code: code.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        password,
      });
      const { customerReady } = await signIn(result, normalizeTarget(target));
      router.replace(afterSignIn(customerReady, returnUrl));
    } catch (err) {
      setError(errorMessage(err, mapError));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <AppBar title={tk("Create your account")} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <AuthShell title={tk("Sign up")}>
          <AppText variant="muted">{tk("Two steps: your name and email or mobile, then the verification code.")}</AppText>
          {error ? <InlineAlert kind="error" message={error} /> : null}

          {!codeSent ? (
            <>
              <Field label={tk("First name")} value={firstName} onChangeText={setFirstName} autoComplete="given-name" inputStyle={AUTH_INPUT} />
              <Field label={tk("Last name")} value={lastName} onChangeText={setLastName} autoComplete="family-name" inputStyle={AUTH_INPUT} />
              <Field label={tk("Email or mobile number")} value={target} onChangeText={setTarget} placeholder="09121234567" keyboardType="email-address" autoComplete="email" inputStyle={AUTH_INPUT} />
              <Field
                label={tk("Invitation code (optional)")}
                value={invite}
                onChangeText={(value) => {
                  setInvite(value);
                  void rememberReferral(value);
                }}
                placeholder="ABC123"
                autoCapitalize="characters"
                maxLength={20}
                inputStyle={AUTH_INPUT}
              />
              <Button label={tk("Send verification code")} loading={busy === "send"} onPress={() => void sendCode()} />
            </>
          ) : (
            <>
              <InlineAlert kind="ok" message={tk("A verification code was sent to {0}.").replace("{0}", masked)} />
              <Field label={tk("Verification code")} value={code} onChangeText={setCode} placeholder="1111" keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" inputStyle={AUTH_INPUT} />
              {__DEV__ ? <AppText variant="caption">{tk("Development environment: enter the fixed code 1111.")}</AppText> : null}
              <Field label={tk("Password")} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" hint={tk("Password: at least 9 characters with an uppercase letter, a lowercase letter and a digit — you can later sign in with it instead of the SMS code.")} inputStyle={AUTH_INPUT} />
              <Field label={tk("Confirm password")} value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" inputStyle={AUTH_INPUT} />
              <Button label={tk("Verify and create account")} loading={busy === "verify"} onPress={() => void verify()} />
              <Button variant="ghost" label={tk("Change email/mobile")} onPress={() => setCodeSent(false)} />
            </>
          )}
        </AuthShell>

        <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 }}>
          <AppText variant="muted">{tk("Already have an account?")}</AppText>
          <Pressable accessibilityRole="link" onPress={() => router.replace(loginUrl)} hitSlop={8}>
            <AppText color={COLORS.primaryDark} bold>{tk("Sign in")}</AppText>
          </Pressable>
        </View>
      </ScrollView>
    </Screen>
  );
}
