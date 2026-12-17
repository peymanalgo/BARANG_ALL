import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/config/theme";
import { AuthApi } from "@/api";
import { CULTURES } from "@/i18n/types";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { errorWithOverrides, useRequireAuth } from "@/ui/hooks";
import { AppText, Button, Card, Field, InlineAlert, Screen, ScreenLoader } from "@/ui/primitives";
import { AccountAppBar } from "@/components/AccountMenu";
import { passwordMeetsPolicy } from "@/utils/validation";

/** Account, security and store language settings, matching B2C Account/Settings.cshtml. */
export default function SettingsScreen() {
  const { culture, tk, setCulture, mapError } = useI18n();
  const { customerReady, signOut } = useAuth();
  useRequireAuth();
  const router = useRouter();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [changing, setChanging] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const changePassword = async () => {
    setPasswordError(null);
    if (!currentPassword.trim() || !newPassword.trim()) {
      setPasswordError(tk("Both passwords are required."));
      return;
    }
    if (!passwordMeetsPolicy(newPassword)) {
      setPasswordError(tk("The new password doesn't meet the rules: at least 9 characters with an uppercase letter, a lowercase letter and a digit."));
      return;
    }
    setChanging(true);
    try {
      await AuthApi.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      // All sessions are revoked server-side; drop the local one too and send the customer back to sign-in
      await signOut();
      router.replace("/auth/login?returnUrl=%2Faccount");
    } catch (err) {
      // The B2C ChangePassword page words these codes for the password form
      setPasswordError(
        errorWithOverrides(err, mapError, {
          "security.login.invalid_credentials": tk("The current password is incorrect."),
          "security.password.invalid": tk("The new password doesn't meet the rules: at least 9 characters with an uppercase letter, a lowercase letter and a digit."),
        })
      );
    } finally {
      setChanging(false);
    }
  };

  const rows: { icon: keyof typeof Ionicons.glyphMap; title: string; caption: string; route: string }[] = [
    { icon: "person-outline", title: tk("Account info"), caption: tk("Name, mobile and contact info."), route: "/account/profile" },
    { icon: "location-outline", title: tk("Addresses"), caption: tk("Shipping addresses and the default one."), route: "/account/addresses" },
  ];

  return (
    <Screen>
      <AccountAppBar title={tk("Settings")} />
      {!customerReady ? (
        <ScreenLoader />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <AppText variant="muted">{tk("Manage your account, security and store language here.")}</AppText>

          <Card style={{ padding: 0, overflow: "hidden" }}>
            {rows.map((row, idx) => (
              <View key={row.route} style={{ borderTopWidth: idx > 0 ? 1 : 0, borderTopColor: COLORS.border }}>
                <Button variant="ghost" icon={row.icon} label={row.title} onPress={() => router.push(row.route)} style={{ alignSelf: "stretch", justifyContent: "flex-start" }} />
                <AppText variant="caption" style={{ paddingHorizontal: 16, paddingBottom: 10 }}>{row.caption}</AppText>
              </View>
            ))}
          </Card>

          <Card style={{ gap: 12 }}>
            <AppText variant="h3">{tk("Change password")}</AppText>
            {passwordError ? <InlineAlert kind="error" message={passwordError} /> : null}
            <Field label={tk("Current password")} value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry autoCapitalize="none" />
            <Field label={tk("New password")} value={newPassword} onChangeText={setNewPassword} secureTextEntry autoCapitalize="none" />
            <Button label={tk("Change password")} loading={changing} onPress={() => void changePassword()} />
            <AppText variant="caption">{tk("All sessions are revoked after the change and you sign in again.")}</AppText>
          </Card>

          <Card style={{ gap: 10 }}>
            <AppText variant="h3">{tk("Store language")}</AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {CULTURES.map((option) => {
                const active = option.code === culture;
                return (
                  <Button
                    key={option.code}
                    compact
                    variant={active ? "primary" : "secondary"}
                    label={`${option.flag} ${option.nativeName}`}
                    disabled={active}
                    onPress={() => void setCulture(option.code)}
                  />
                );
              })}
            </ScrollView>
          </Card>

          <Button
            variant="secondary"
            icon="log-out-outline"
            label={tk("Sign out")}
            onPress={() => {
              void signOut();
              router.replace("/");
            }}
          />
        </ScrollView>
      )}
    </Screen>
  );
}
