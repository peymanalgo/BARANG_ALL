import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams, usePathname } from "expo-router";
import { COLORS } from "../config/theme";
import { AiApi } from "../api";
import { useI18n } from "../i18n/I18nContext";
import { useAuth } from "../state/AuthContext";
import { useFeatures } from "../state/FeaturesContext";
import { AppText, useUiFont } from "../ui/primitives";
import { errorMessage } from "../ui/hooks";
import { useSides } from "../ui/rtl";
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

/** Floating store assistant rendered on every storefront and account screen. */
export function AiAssistant() {
  const { t, tk, culture, mapError } = useI18n();
  const { signedIn, customerReady } = useAuth();
  const features = useFeatures();
  const font = useUiFont();
  const sides = useSides();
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

  if (!features.enabled("ai.assistant")) return null;

  if (!open) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tk("Store assistant")}
        onPress={() => setOpen(true)}
        style={{
          position: "absolute",
          top: "52%",
          [sides.end]: 14,
          width: 56,
          height: 56,
          borderRadius: 28,
          overflow: "hidden",
          elevation: 8,
          shadowColor: "#000",
          shadowOpacity: 0.22,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 5 },
          zIndex: 900,
        }}
      >
        <LinearGradient colors={[COLORS.aiFrom, COLORS.aiMid, COLORS.aiTo]} style={StyleSheet.absoluteFill} />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="chatbubble-ellipses" size={25} color="#ffffff" />
          <View
            style={{
              position: "absolute",
              top: 12,
              [sides.start === "right" ? "left" : "right"]: 12,
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: COLORS.aiOnline,
              borderWidth: 2,
              borderColor: "#ffffff",
            }}
          />
        </View>
      </Pressable>
    );
  }

  // Sign-in and profile completion bring the user straight back to the page the assistant was opened on
  const here = useMemo(() => {
    const query = Object.entries(params)
      .filter(([, value]) => typeof value === "string")
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value as string)}`)
      .join("&");
    return query ? `${pathname}?${query}` : pathname;
  }, [pathname, params]);
  const leaveTo = (path: "/auth/login" | "/auth/complete-profile") => {
    setOpen(false);
    router.push({ pathname: path, params: { returnUrl: here } });
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel={tk("Close")} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        pointerEvents="box-none"
        style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, justifyContent: "center", alignItems: "center" }}
      >
        <View
          style={{
            width: wide ? "96%" : 386,
            maxWidth: 980,
            height: wide ? "84%" : 560,
            maxHeight: "86%",
            borderRadius: 20,
            backgroundColor: "rgba(255,253,250,0.97)",
            overflow: "hidden",
            shadowColor: "#000",
            shadowOpacity: 0.28,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: 12 },
            elevation: 16,
          }}
        >
          <LinearGradient colors={[COLORS.aiFrom, COLORS.aiMid, COLORS.aiTo]} style={{ padding: 14, flexDirection: "row", alignItems: "center", gap: 10 }}>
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
                    style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border }}
                  >
                    <AppText style={{ fontSize: 12.5, fontWeight: "600", color: COLORS.primaryDark }}>{tk(suggestion.label)}</AppText>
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
                    minHeight: 46,
                    maxHeight: 110,
                    fontFamily: font,
                    fontSize: 14.5,
                    color: COLORS.text,
                    backgroundColor: COLORS.surface,
                    borderWidth: 1,
                    borderColor: COLORS.border,
                    borderRadius: 14,
                    paddingHorizontal: 14,
                    paddingVertical: Platform.OS === "web" ? 10 : 11,
                  }}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tk("Send")}
                  disabled={sending || !input.trim()}
                  onPress={() => void send(input)}
                  style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", opacity: sending || !input.trim() ? 0.5 : 1 }}
                >
                  <Ionicons name="arrow-up" size={22} color="#ffffff" />
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function HeaderIcon({ name, label, onPress }: { name: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={name} size={22} color="#ffffff" />
    </Pressable>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant" | "error"; children: React.ReactNode }) {
  const tone = role === "user" ? { bg: COLORS.primary, fg: "#ffffff" } : role === "error" ? { bg: COLORS.errSoft, fg: COLORS.err } : { bg: COLORS.surface2, fg: COLORS.text };
  return (
    <View
      style={{
        maxWidth: "88%",
        alignSelf: role === "user" ? "flex-end" : "flex-start",
        backgroundColor: tone.bg,
        borderRadius: 16,
        paddingHorizontal: 14,
        paddingVertical: 10,
      }}
    >
      <AppText style={{ fontSize: 14.5, color: tone.fg }}>{children}</AppText>
    </View>
  );
}

function Gate({ text, action, onAction }: { text: string; action: string; onAction: () => void }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 28, gap: 12 }}>
      <AppText center style={{ fontSize: 14.5 }}>{text}</AppText>
      <Pressable accessibilityRole="button" onPress={onAction} style={{ paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: COLORS.primary }}>
        <AppText color="#ffffff" bold>{action}</AppText>
      </Pressable>
    </View>
  );
}
