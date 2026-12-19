import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS } from "../config/theme";
import { AiApi } from "../api";
import { useI18n } from "../i18n/I18nContext";
import { useAuth } from "../state/AuthContext";
import { useFeatures } from "../state/FeaturesContext";
import { AppText, useUiFont } from "../ui/primitives";
import { errorMessage } from "../ui/hooks";
import { toLocaleDigits } from "../utils/format";

interface Message {
  role: "user" | "assistant";
  content: string;
}

/** Suggestion chips of the B2C assistant: a short label that sends the full question. */
const SUGGESTIONS = [
  { label: "My orders", question: "What are my orders?" },
  { label: "My latest order status", question: "What is the status of my latest order?" },
  { label: "My wallet", question: "What is my wallet balance?" },
  { label: "My profile", question: "Show my profile information" },
];

/** Screens that carry the tab bar; the button is lifted above it there. */
const TAB_SCREENS = new Set(["/", "/catalog", "/orders", "/account"]);

/** Floating store assistant rendered on every storefront and account screen. */
export function AiAssistant() {
  const { t, tk, culture, mapError } = useI18n();
  const { signedIn, customerReady } = useAuth();
  const features = useFeatures();
  const font = useUiFont();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const params = useLocalSearchParams();
  const [wide, setWide] = useState(false);
  const [history, setHistory] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [quota, setQuota] = useState<{ used: number; limit: number } | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const canChat = signedIn && customerReady;

  const loadHistory = useCallback(async () => {
    try {
      const result = await AiApi.conversation();
      setHistory(
        (result?.history ?? [])
          .filter((m) => m && typeof m.content === "string")
          .map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }))
      );
      if (typeof result?.quotaLimit === "number") setQuota({ used: result.quotaUsed ?? 0, limit: result.quotaLimit });
    } catch {
      // History is optional; a new conversation can still be started
    } finally {
      setHistoryLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (open && canChat && !historyLoaded) void loadHistory();
  }, [open, canChat, historyLoaded, loadHistory]);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || sending) return;
    setInput("");
    setNotice(null);
    setHistory((h) => [...h, { role: "user", content: message }]);
    setSending(true);
    try {
      const reply = await AiApi.assistant(message, culture);
      const content = reply?.reply?.trim();
      // Core answers in the culture of the request; the fixed sentences are only its fallback (B2C _AiAssistant)
      if (reply?.featureDisabled || reply?.error === "feature_disabled") {
        setHistory((h) => [...h, { role: "assistant", content: content || tk("The AI assistant is currently disabled.") }]);
      } else if (reply?.notConfigured) {
        if (typeof reply.quotaLimit === "number") setQuota({ used: reply.quotaUsed ?? 0, limit: reply.quotaLimit });
        setHistory((h) => [...h, { role: "assistant", content: content || tk("The assistant is currently unavailable; please check back later.") }]);
      } else {
        if (typeof reply.quotaLimit === "number") setQuota({ used: reply.quotaUsed ?? 0, limit: reply.quotaLimit });
        setHistory((h) => [...h, { role: "assistant", content: content || tk("No reply received.") }]);
      }
    } catch (err) {
      // An API problem keeps its precise message; a request that never got an answer is a connection failure
      const failed = err as { status?: number; code?: string | null; detail?: string | null };
      setNotice(
        failed && typeof failed === "object" && "status" in failed && failed.status
          ? mapError(failed.code, failed.status, failed.detail ?? undefined)
          : tk("Connection failed; please try again.")
      );
    } finally {
      setSending(false);
    }
  };

  const newConversation = async () => {
    try {
      await AiApi.clearConversation();
    } catch {
      // The local view is cleared even when the server call fails
    }
    setHistory([]);
    setNotice(null);
  };

  // Sign-in and profile completion bring the user straight back to the page the assistant was opened on
  // (before the early returns below, so the same hooks run on every render)
  const here = useMemo(() => {
    const query = Object.entries(params)
      .filter(([, value]) => typeof value === "string")
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value as string)}`)
      .join("&");
    return query ? `${pathname}?${query}` : pathname;
  }, [pathname, params]);

  // The editor has no spare corner: its stage, dock and order bar fill the screen edge to edge.
  // Signing in, signing up and paying leave no question for the assistant either.
  if (!features.enabled("ai.assistant") || pathname === "/studio" || pathname.startsWith("/auth") || pathname.startsWith("/payment")) return null;

  if (!open) {
    // Docked in the bottom end corner, clear of the tab bar on the five tab screens and of nothing else
    const bottom = (TAB_SCREENS.has(pathname) ? 78 : 24) + insets.bottom;
    return (
      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom, alignItems: "flex-end", zIndex: 900 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tk("Store assistant")}
          onPress={() => setOpen(true)}
          style={({ pressed }) => ({
            marginHorizontal: 16,
            width: 52,
            height: 52,
            borderRadius: 26,
            overflow: "hidden",
            elevation: 8,
            shadowColor: "#9a3412",
            shadowOpacity: 0.32,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 6 },
            transform: [{ scale: pressed ? 0.94 : 1 }],
          })}
        >
          <LinearGradient colors={[COLORS.aiFrom, COLORS.aiMid, COLORS.aiTo]} style={StyleSheet.absoluteFill} />
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="chatbubble-ellipses" size={25} color="#ffffff" />
            <View
              style={{
                position: "absolute",
                top: 9,
                right: 9,
                width: 11,
                height: 11,
                borderRadius: 6,
                backgroundColor: COLORS.aiOnline,
                borderWidth: 2,
                borderColor: "#ffffff",
              }}
            />
          </View>
        </Pressable>
      </View>
    );
  }

  const leaveTo = (path: "/auth/login" | "/auth/complete-profile") => {
    setOpen(false);
    router.push({ pathname: path, params: { returnUrl: here } });
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
      <View style={StyleSheet.absoluteFill}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(28,23,19,0.5)" }]} onPress={() => setOpen(false)} accessibilityLabel={tk("Close")} />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 14 }}
        >
          <View
            style={{
              // The card never exceeds the screen: on a phone it fills the width inside the margins
              width: "100%",
              maxWidth: wide ? 980 : 430,
              height: wide ? "88%" : "84%",
              maxHeight: "88%",
              borderRadius: 26,
              backgroundColor: COLORS.surface,
              overflow: "hidden",
              shadowColor: "#1c1208",
              shadowOpacity: 0.3,
              shadowRadius: 24,
              shadowOffset: { width: 0, height: 12 },
              elevation: 24,
            }}
          >
            <LinearGradient colors={[COLORS.aiFrom, COLORS.aiMid, COLORS.aiTo]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={{ padding: 14, flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.22)", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="chatbubble-ellipses" size={20} color="#ffffff" />
            </View>
            <View style={{ flex: 1 }}>
              <AppText bold color="#ffffff" style={{ fontSize: 15.5 }}>{tk("Store assistant")}</AppText>
              <AppText style={{ fontSize: 12, color: "rgba(255,255,255,0.9)" }}>
                {/* B2C replaces the subtitle with the quota once a question has been used */}
                {quota && quota.used > 0
                  ? tk("{0}/{1} questions left")
                      .replace("{0}", toLocaleDigits(Math.max(0, quota.limit - quota.used), culture))
                      .replace("{1}", toLocaleDigits(quota.limit, culture))
                  : tk("Answers from your own data")}
              </AppText>
            </View>
            <HeaderIcon name="add-circle-outline" label={tk("New conversation")} onPress={() => void newConversation()} />
            <HeaderIcon name={wide ? "contract-outline" : "expand-outline"} label={tk("Maximize")} onPress={() => setWide((w) => !w)} />
            <HeaderIcon name="close" label={tk("Close")} onPress={() => setOpen(false)} />
          </LinearGradient>

          <ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 14, gap: 10, flexGrow: 1 }}
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          >
            {!signedIn ? (
              <Gate text={tk("Please sign in to your account to chat with the assistant.")} action={tk("Sign in")} onAction={() => leaveTo("/auth/login")} />
            ) : !customerReady ? (
              <Gate text={tk("Complete your profile first to use the assistant.")} action={tk("Complete your profile")} onAction={() => leaveTo("/auth/complete-profile")} />
            ) : (
              <>
                {history.length === 0 && !notice ? <Bubble role="assistant">{tk("Hi! Ask about your orders, wallet, favorites or your profile.")}</Bubble> : null}
                {history.map((m, i) => (
                  <Bubble key={`${m.role}-${i}`} role={m.role}>{m.content}</Bubble>
                ))}
                {notice ? <Bubble role="error">{notice}</Bubble> : null}
                {sending ? <ActivityIndicator color={COLORS.primary} style={{ alignSelf: "flex-start", margin: 6 }} /> : null}
              </>
            )}
          </ScrollView>

          {canChat ? (
            <View style={{ gap: 10, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, borderTopWidth: 1, borderTopColor: COLORS.border }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {SUGGESTIONS.map((suggestion) => (
                  <Pressable
                    key={suggestion.label}
                    accessibilityRole="button"
                    onPress={() => void send(tk(suggestion.question))}
                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, backgroundColor: COLORS.primarySoft, opacity: pressed ? 0.7 : 1 })}
                  >
                    <Ionicons name="sparkles-outline" size={13} color={COLORS.primaryDark} />
                    <AppText style={{ fontSize: 12.5, fontWeight: "700", color: COLORS.primaryDark }}>{tk(suggestion.label)}</AppText>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
                <TextInput
                  value={input}
                  onChangeText={setInput}
                  maxLength={2000}
                  multiline
                  placeholder={tk("Type your question…")}
                  placeholderTextColor={COLORS.muted}
                  returnKeyType="send"
                  onSubmitEditing={() => void send(input)}
                  style={{
                    flex: 1,
                    minHeight: 48,
                    maxHeight: 110,
                    fontFamily: font,
                    fontSize: 14.5,
                    color: COLORS.text,
                    backgroundColor: COLORS.field,
                    borderRadius: 22,
                    paddingHorizontal: 16,
                    paddingVertical: Platform.OS === "web" ? 11 : 12,
                  }}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tk("Send")}
                  disabled={sending || !input.trim()}
                  onPress={() => void send(input)}
                  style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", overflow: "hidden", opacity: sending || !input.trim() ? 0.45 : pressed ? 0.8 : 1 })}
                >
                  <LinearGradient colors={[COLORS.aiFrom, COLORS.aiMid, COLORS.aiTo]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
                  <Ionicons name="arrow-up" size={22} color="#ffffff" />
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function HeaderIcon({ name, label, onPress }: { name: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.18)", opacity: pressed ? 0.7 : 1 })}>
      <Ionicons name={name} size={22} color="#ffffff" />
    </Pressable>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant" | "error"; children: React.ReactNode }) {
  const tone = role === "user" ? { bg: COLORS.primary, fg: "#ffffff" } : role === "error" ? { bg: COLORS.errSoft, fg: COLORS.err } : { bg: COLORS.surface2, fg: COLORS.text };
  return (
    <View
      style={{
        maxWidth: "86%",
        alignSelf: role === "user" ? "flex-end" : "flex-start",
        backgroundColor: tone.bg,
        // The corner next to the speaker stays tucked in, the others are round
        borderTopStartRadius: role === "user" ? 6 : 20,
        borderTopEndRadius: role === "user" ? 20 : 6,
        borderBottomStartRadius: 20,
        borderBottomEndRadius: 20,
        paddingHorizontal: 14,
        paddingVertical: 10,
      }}
    >
      <AppText style={{ fontSize: 14.5, color: tone.fg, lineHeight: 22 }}>{children}</AppText>
    </View>
  );
}

function Gate({ text, action, onAction }: { text: string; action: string; onAction: () => void }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 28, gap: 12 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="chatbubble-ellipses-outline" size={28} color={COLORS.primary} />
      </View>
      <AppText center style={{ fontSize: 14.5 }}>
        {text}
      </AppText>
      <Pressable accessibilityRole="button" onPress={onAction} style={({ pressed }) => ({ paddingHorizontal: 20, paddingVertical: 11, borderRadius: 999, backgroundColor: COLORS.primary, opacity: pressed ? 0.8 : 1 })}>
        <AppText color="#ffffff" bold>
          {action}
        </AppText>
      </Pressable>
    </View>
  );
}
