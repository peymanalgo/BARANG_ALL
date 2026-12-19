import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { COLORS } from "@/config/theme";
import type { AuthResult } from "@/api";
import { AuthApi } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { errorMessage } from "@/ui/hooks";
import { AppBar, AppText, Button, Field, InlineAlert, Screen } from "@/ui/primitives";
import { AUTH_INPUT, AuthShell } from "@/components/AuthShell";
import { isValidTarget, maskTarget, normalizeTarget } from "@/utils/validation";
import { afterSignIn, routeTarget, safeReturnUrl } from "@/utils/routes";

export default function LoginScreen() {
  const { t, tk, mapError } = useI18n();
  const { signIn, signedIn, ready } = useAuth();
  // B2C deep links: ?LoginMethod=password (query names are matched case-insensitively there) and ?target=
  const { returnUrl, LoginMethod, loginMethod, target: targetParam } = useLocalSearchParams<{ returnUrl?: string; LoginMethod?: string; loginMethod?: string; target?: string }>();
  const [method, setMethod] = useState<"otp" | "password">((LoginMethod ?? loginMethod)?.toLowerCase() === "password" ? "password" : "otp");
  const [target, setTarget] = useState(typeof targetParam === "string" ? targetParam : "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [masked, setMasked] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"send" | "verify" | "password" | null>(null);

  const back = safeReturnUrl(returnUrl);
  const registerUrl = back ? `/auth/register?returnUrl=${encodeURIComponent(back)}` : "/auth/register";

  useEffect(() => {
    if (ready && signedIn) router.replace(back ?? "/account");
  }, [ready, signedIn, back]);

  const finish = async (result: AuthResult) => {
    const { customerReady } = await signIn(result, normalizeTarget(target));
    router.replace(afterSignIn(customerReady, returnUrl));
  };

  const sendCode = async () => {
    setError(null);
    const normalized = normalizeTarget(target);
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
      await AuthApi.otpRequest(normalized);
      setCodeSent(true);
      setMasked(maskTarget(normalized));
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
    setBusy("verify");
    try {
      await finish(await AuthApi.otpLogin(normalizeTarget(target), code.trim()));
    } catch (err) {
      setError(errorMessage(err, mapError));
    } finally {
      setBusy(null);
    }
  };

  const loginWithPassword = async () => {
    setError(null);
    if (!isValidTarget(target) || !password) {
      setError(t("ایمیل/موبایل و رمز عبور را وارد کنید.", "Enter your email/mobile and password.", "أدخل البريد/الهاتف وكلمة المرور.", "Introduce tu correo/móvil y contraseña."));
      return;
    }
    setBusy("password");
    try {
      await finish(await AuthApi.loginPassword(normalizeTarget(target), password));
    } catch (err) {
      setError(errorMessage(err, mapError));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <AppBar title={tk("Customer sign in")} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <AuthShell title={tk("Customer sign in")}>
          <View style={{ flexDirection: "row", backgroundColor: COLORS.bg, borderRadius: 12, padding: 4 }}>
            <MethodTab active={method === "otp"} label={tk("OTP code")} onPress={() => { setMethod("otp"); setError(null); }} />
            <MethodTab active={method === "password"} label={tk("Password")} onPress={() => { setMethod("password"); setError(null); }} />
          </View>

          {error ? <InlineAlert kind="error" message={error} /> : null}

          <Field
            label={tk("Email or mobile number")}
            value={target}
            onChangeText={(text) => { setTarget(text); setCodeSent(false); }}
            placeholder="09121234567"
            autoComplete="username"
            keyboardType="email-address"
            editable={method === "otp" && codeSent ? false : true}
            inputStyle={AUTH_INPUT}
          />

          {method === "otp" ? (
            codeSent ? (
              <>
                <InlineAlert kind="ok" message={tk("A sign-in code was sent to {0}.").replace("{0}", masked)} />
                <Field label={tk("Verification code")} value={code} onChangeText={setCode} placeholder="1111" keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" inputStyle={AUTH_INPUT} />
                {__DEV__ ? <AppText variant="caption">{tk("Development environment: enter the fixed code 1111.")}</AppText> : null}
                <Button label={tk("Sign in")} loading={busy === "verify"} onPress={() => void verify()} />
                <Button variant="ghost" label={tk("Change email/mobile")} onPress={() => setCodeSent(false)} />
              </>
            ) : (
              <>
                <AppText variant="muted">{tk("Sign in with your email or mobile; we'll send you a verification code.")}</AppText>
                <Button label={tk("Send sign-in code")} loading={busy === "send"} onPress={() => void sendCode()} />
              </>
            )
          ) : (
            <>
              <AppText variant="muted">{tk("Sign in with your email/mobile and password.")}</AppText>
              <Field label={tk("Password")} value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" inputStyle={AUTH_INPUT} />
              <AppText variant="caption">{tk("No password yet? Use the OTP method or set one during sign-up.")}</AppText>
              <Button label={tk("Sign in")} loading={busy === "password"} onPress={() => void loginWithPassword()} />
            </>
          )}
        </AuthShell>

        <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 }}>
          <AppText variant="muted">{tk("No account yet?")}</AppText>
          <Pressable accessibilityRole="link" onPress={() => router.push(registerUrl)} hitSlop={8}>
            <AppText color={COLORS.primaryDark} bold>{tk("Create one")}</AppText>
          </Pressable>
        </View>
      </ScrollView>
    </Screen>
  );
}

function MethodTab({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 42,
        borderRadius: 9,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: active ? COLORS.surface : pressed ? "rgba(25,21,18,0.05)" : "transparent",
        // The selected method is the raised half of the switch
        shadowColor: "#8a5a2b",
        shadowOpacity: active ? 0.16 : 0,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
        elevation: active ? 2 : 0,
      })}
    >
      <AppText bold color={active ? COLORS.text : COLORS.text2}>{label}</AppText>
    </Pressable>
  );
}
