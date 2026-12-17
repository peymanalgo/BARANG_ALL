import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { COLORS } from "@/config/theme";
import { CustomerApi, type FeedbackItem } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { errorMessage, useAsync, useFeatureGate, useRequireAuth } from "@/ui/hooks";
import { AppText, Button, Card, ErrorState, Field, InlineAlert, Screen, ScreenLoader, ScrollBody } from "@/ui/primitives";
import { AccountAppBar } from "@/components/AccountMenu";
import { formatAppDateTime } from "@/utils/jalali";

const FEEDBACK_TYPES = ["suggestion", "complaint", "review", "other"] as const;
type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export default function FeedbackScreen() {
  const { culture, tk, t, mapError } = useI18n();
  const { customerId } = useAuth();
  // B2C: "Create your customer profile in 'Complete your profile' first" — here the customer is taken there directly
  const auth = useRequireAuth();
  const blocked = useFeatureGate("feedback");

  const list = useAsync(() => (customerId ? CustomerApi.feedback(customerId) : Promise.resolve([] as FeedbackItem[])), [customerId]);

  const [type, setType] = useState<FeedbackType>("suggestion");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  const typeLabels: Record<FeedbackType, string> = {
    suggestion: tk("Suggestion"),
    complaint: tk("Complaint"),
    review: tk("Review"),
    other: tk("Other"),
  };

  const statusLabel = (code: string | undefined): string => {
    switch ((code || "").toLowerCase()) {
      case "new":
        return tk("New");
      case "in review":
      case "inreview":
      case "in_review":
        return tk("In review");
      case "resolved":
        return tk("Resolved");
      default:
        return code || "—";
    }
  };

  const submit = async () => {
    if (!customerId) return;
    setFormError(null);
    setSent(false);
    const cleanSubject = subject.trim();
    const cleanBody = body.trim();
    if (cleanSubject.length < 3 || cleanSubject.length > 120 || cleanBody.length < 10 || cleanBody.length > 2000) {
      setFormError(tk("Subject (min 3 chars) and body (min 10 chars) are required."));
      return;
    }
    setSending(true);
    try {
      await CustomerApi.submitFeedback(customerId, { feedbackTypeCode: type, subject: cleanSubject, body: cleanBody });
      setSent(true);
      setSubject("");
      setBody("");
      await list.reload();
    } catch (err) {
      setFormError(errorMessage(err, mapError));
    } finally {
      setSending(false);
    }
  };

  if (blocked || !auth.ok) {
    return (
      <Screen>
        <AccountAppBar title={tk("Feedback & suggestions")} />
        <ScreenLoader />
      </Screen>
    );
  }

  const items = list.data ?? [];

  return (
    <Screen>
      <AccountAppBar title={tk("Feedback & suggestions")} />
      <ScrollBody keyboard contentStyle={{ gap: 14 }}>
        <AppText variant="muted">{tk("Your opinion matters; tell us about your experience.")}</AppText>

        <Card style={{ gap: 12 }}>
          <AppText variant="h3">{tk("New feedback")}</AppText>
          {sent ? <InlineAlert kind="ok" message={tk("Your feedback was received; thank you!")} /> : null}
          {formError ? <InlineAlert kind="error" message={formError} /> : null}

          <AppText variant="label">{tk("Type")}</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {FEEDBACK_TYPES.map((code) => {
              const active = type === code;
              return (
                <Pressable
                  key={code}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => setType(code)}
                  style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: active ? COLORS.primary : COLORS.border, backgroundColor: active ? COLORS.primary : COLORS.surface }}
                >
                  <AppText bold color={active ? "#ffffff" : COLORS.text}>{typeLabels[code]}</AppText>
                </Pressable>
              );
            })}
          </View>
          <Field label={tk("Subject")} value={subject} onChangeText={setSubject} maxLength={120} />
          <Field label={tk("Message")} value={body} onChangeText={setBody} multiline maxLength={2000} />
          <Button label={tk("Send")} icon="send-outline" loading={sending} onPress={() => void submit()} />
        </Card>

        {/* B2C shows the history card only once there is feedback */}
        {items.length > 0 ? (
          <Card style={{ gap: 12 }}>
            <AppText variant="h3">{tk("My feedback")}</AppText>
            {list.loading ? (
              <ScreenLoader />
            ) : list.error ? (
              <ErrorState message={errorMessage(list.error, mapError)} onRetry={() => list.reload()} />
            ) : (
              items.map((item) => (
                <View key={item.id} style={{ gap: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.border }}>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                    <AppText variant="title" style={{ flex: 1 }}>{item.subject}</AppText>
                    <AppText variant="caption" bold>{typeLabels[item.feedbackTypeCode as FeedbackType] ?? item.feedbackTypeCode}</AppText>
                    <AppText variant="caption" bold color={COLORS.primaryDark}>{statusLabel(item.statusCode)}</AppText>
                  </View>
                  <AppText variant="muted">{item.body}</AppText>
                  <AppText variant="caption">{formatAppDateTime(item.createdAtUtc, culture)}</AppText>
                </View>
              ))
            )}
          </Card>
        ) : list.error ? (
          <ErrorState message={errorMessage(list.error, mapError)} onRetry={() => list.reload()} />
        ) : null}
      </ScrollBody>
    </Screen>
  );
}
