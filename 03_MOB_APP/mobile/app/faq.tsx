import { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/config/theme";
import { useI18n } from "@/i18n/I18nContext";
import { AppBar, AppText, Button, Screen, ScrollBody } from "@/ui/primitives";
import { SiteFooter } from "@/components/SiteFooter";

/** The six hard-coded questions of the B2C `/faq` page. */
const QUESTIONS = [
  { question: "What fabrics do you print on?", answer: "100% cotton t-shirts, 180–220 GSM; polo and special fabrics on request." },
  { question: "Which print methods do you use?", answer: "DTG digital for full-color, silkscreen for bulk, sublimation for polos." },
  { question: "What is the delivery time?", answer: "Standard orders 3–5 business days; bulk by agreement." },
  { question: "Shipping cost?", answer: "Post or Tipax; cost calculated at checkout by city and weight." },
  { question: "Can I cancel an order?", answer: "Cancelable from your panel before production; refunds go to your wallet." },
  { question: "How to submit my own design?", answer: "Upload a high-quality PNG from the 'My custom designs' section of your panel." },
];

/** FAQ page (B2C Pages/Faq.cshtml): every answer starts open and each one folds on its own. */
export default function FaqScreen() {
  const { tk } = useI18n();
  const router = useRouter();
  const [closed, setClosed] = useState<number[]>([]);

  const toggle = (index: number) => setClosed((current) => (current.includes(index) ? current.filter((i) => i !== index) : [...current, index]));

  return (
    <Screen>
      <AppBar title={tk("FAQ")} right={<Button compact label={tk("Browse designs")} onPress={() => router.push("/catalog")} />} />
      <ScrollBody>
        <AppText variant="h1">{tk("Frequently asked questions")}</AppText>
        <AppText variant="muted" style={{ marginTop: 6, marginBottom: 16 }}>{tk("Answers to the most common printing and ordering questions.")}</AppText>
        <View style={{ gap: 10 }}>
          {QUESTIONS.map((item, index) => {
            const expanded = !closed.includes(index);
            return (
              <Pressable
                key={item.question}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => toggle(index)}
                style={{ backgroundColor: COLORS.surface, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, padding: 14, gap: 8 }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <AppText variant="title" bold style={{ flex: 1 }}>{tk(item.question)}</AppText>
                  <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={COLORS.primary} />
                </View>
                {expanded ? <AppText variant="muted">{tk(item.answer)}</AppText> : null}
              </Pressable>
            );
          })}
        </View>
        <SiteFooter />
      </ScrollBody>
    </Screen>
  );
}
