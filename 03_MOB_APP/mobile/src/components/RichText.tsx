import React, { useMemo } from "react";
import { Platform, Pressable, StyleProp, Text, TextStyle, View, ViewStyle } from "react-native";
import { COLORS, RADIUS } from "../config/theme";
import { useI18n } from "../i18n/I18nContext";
import { AppImage, AppText, useUiFont } from "../ui/primitives";
import { useOpenLink } from "../ui/hooks";
import { useSides } from "../ui/rtl";

interface Inline {
  text: string;
  bold?: boolean;
  italic?: boolean;
  href?: string;
}

type TextBlock = { type: "p" | "h1" | "h2" | "h3" | "li" | "quote"; inlines: Inline[]; ordered?: boolean; index?: number };
type Block =
  | TextBlock
  | { type: "img"; src: string; alt?: string }
  | { type: "hr" }
  | { type: "tr"; cells: Inline[][]; header: boolean }
  | { type: "embed"; src: string; kind: "video" | "audio" | "frame" };

const HEADING = /^h[1-6]$/;
const BLOCK = new Set(["p", "div", "section", "article", "header", "footer", "pre", "figure", "figcaption", "blockquote", "li"]);
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", laquo: "«", raquo: "»", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“" };

function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1] === "x" || entity[1] === "X" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[entity.toLowerCase()] ?? whole;
  });
}

function attribute(attrs: string, name: string): string {
  const match = new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(attrs);
  return match ? (match[2] ?? match[3] ?? match[4] ?? "") : "";
}

/** Turns CMS / blog HTML into a small block tree that renders with native Text and Image. */
export function parseHtml(html: string): Block[] {
  const blocks: Block[] = [];
  let current: TextBlock | null = null;
  let inlines: Inline[] = [];
  let bold = 0;
  let italic = 0;
  let href: string | null = null;
  let list: "ul" | "ol" | null = null;
  let itemIndex = 0;
  // Table state: the open row and the open cell
  let row: Inline[][] | null = null;
  let cell: Inline[] | null = null;
  let headerSection = false;
  let embed: { kind: "video" | "audio" | "frame"; src: string } | null = null;

  const flush = () => {
    if (current && inlines.length) blocks.push({ ...current, inlines });
    else if (inlines.length) blocks.push({ type: "p", inlines });
    current = null;
    inlines = [];
  };
  const closeCell = () => {
    if (cell && cell.length) (row ??= []).push(cell);
    cell = null;
  };
  const closeRow = () => {
    closeCell();
    if (row && row.length) blocks.push({ type: "tr", cells: row, header: headerSection });
    row = null;
  };
  const pushText = (raw: string) => {
    const text = decodeEntities(raw).replace(/[ \t\r\n]+/g, " ");
    if (!text.trim()) return;
    (cell ?? inlines).push({ text, bold: bold > 0, italic: italic > 0, href: href ?? undefined });
  };

  const tagPattern = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = tagPattern.exec(html)) !== null) {
    pushText(html.slice(last, match.index));
    last = tagPattern.lastIndex;
    const closing = match[1] === "/";
    const tag = match[2].toLowerCase();
    const attrs = match[3];

    if (tag === "br") {
      if (!closing) (cell ?? inlines).push({ text: "\n" });
    } else if (tag === "img") {
      if (!closing) {
        flush();
        const src = attribute(attrs, "src");
        if (src) blocks.push({ type: "img", src, alt: decodeEntities(attribute(attrs, "alt")) });
      }
    } else if (tag === "hr") {
      if (!closing) {
        flush();
        blocks.push({ type: "hr" });
      }
    } else if (tag === "b" || tag === "strong") {
      bold += closing ? -1 : 1;
    } else if (tag === "i" || tag === "em") {
      italic += closing ? -1 : 1;
    } else if (tag === "a") {
      href = closing ? null : attribute(attrs, "href") || null;
    } else if (tag === "ul" || tag === "ol") {
      flush();
      if (!closing) {
        list = tag;
        itemIndex = 0;
      } else {
        list = null;
      }
    } else if (tag === "li") {
      if (!closing) {
        flush();
        current = { type: "li", ordered: list === "ol", index: ++itemIndex, inlines: [] };
      } else {
        flush();
      }
    } else if (tag === "tr") {
      if (closing) closeRow();
      else {
        flush();
        closeCell();
        row = [];
      }
    } else if (tag === "td" || tag === "th") {
      closeCell();
      if (!closing) {
        flush();
        cell = [];
      }
    } else if (tag === "thead" || tag === "tbody" || tag === "tfoot") {
      headerSection = !closing && tag === "thead";
    } else if (tag === "iframe" || tag === "embed") {
      if (!closing) {
        flush();
        const src = attribute(attrs, "src") || attribute(attrs, "data");
        if (src) blocks.push({ type: "embed", src, kind: "frame" });
      }
    } else if (tag === "video" || tag === "audio") {
      if (closing) {
        if (embed?.src) blocks.push({ type: "embed", src: embed.src, kind: embed.kind });
        embed = null;
      } else {
        flush();
        embed = { kind: tag, src: attribute(attrs, "src") };
      }
    } else if (tag === "source") {
      if (embed && !embed.src) embed.src = attribute(attrs, "src");
    } else if (HEADING.test(tag)) {
      flush();
      if (!closing) current = { type: tag === "h1" ? "h1" : tag === "h2" ? "h2" : "h3", inlines: [] };
    } else if (BLOCK.has(tag)) {
      flush();
      if (!closing) current = { type: tag === "blockquote" ? "quote" : "p", inlines: [] };
    }
  }
  pushText(html.slice(last));
  closeRow();
  if (embed?.src) blocks.push({ type: "embed", src: embed.src, kind: embed.kind });
  flush();
  return blocks;
}

const BLOCK_STYLE: Record<TextBlock["type"], { size: number; weight: TextStyle["fontWeight"]; color: string; gapBefore: number }> = {
  h1: { size: 24, weight: "800", color: COLORS.text, gapBefore: 18 },
  h2: { size: 20, weight: "700", color: COLORS.text, gapBefore: 16 },
  h3: { size: 17, weight: "700", color: COLORS.text, gapBefore: 14 },
  p: { size: 15.5, weight: "400", color: COLORS.text, gapBefore: 10 },
  li: { size: 15.5, weight: "400", color: COLORS.text, gapBefore: 6 },
  quote: { size: 15.5, weight: "400", color: COLORS.text2, gapBefore: 12 },
};

export function RichText({ html, style }: { html?: string | null; style?: StyleProp<ViewStyle> }) {
  const { t } = useI18n();
  const font = useUiFont();
  const sides = useSides();
  const openLink = useOpenLink();
  const blocks = useMemo(() => parseHtml(html ?? ""), [html]);

  const runs = (part: Inline[], size: number, weight: TextStyle["fontWeight"], color: string) =>
    part.map((inline, j) =>
      inline.href ? (
        <Text
          key={j}
          onPress={() => openLink(inline.href as string)}
          style={{ color: COLORS.primaryDark, textDecorationLine: "underline", fontWeight: inline.bold ? "700" : weight, fontStyle: inline.italic ? "italic" : "normal" }}
        >
          {inline.text}
        </Text>
      ) : (
        <Text key={j} style={{ fontWeight: inline.bold ? "700" : weight, fontStyle: inline.italic ? "italic" : "normal" }}>
          {inline.text}
        </Text>
      )
    );

  return (
    <View style={style}>
      {blocks.map((block, i) => {
        if (block.type === "hr") return <View key={i} style={{ height: 1, backgroundColor: COLORS.border, marginVertical: 14 }} />;
        if (block.type === "img") {
          return (
            <View key={i} style={{ borderRadius: RADIUS.md, overflow: "hidden", marginVertical: 12, backgroundColor: COLORS.surface2 }}>
              <AppImage uri={block.src} style={{ width: "100%", aspectRatio: 16 / 9 }} />
            </View>
          );
        }
        if (block.type === "embed") {
          // The web build shows frames and media in place; a phone has no frame view, so it opens them outside
          if (Platform.OS === "web") {
            const element = block.kind === "frame" ? "iframe" : block.kind;
            return (
              <View key={i} style={{ marginTop: 12, borderRadius: RADIUS.md, overflow: "hidden", ...(block.kind === "audio" ? null : { aspectRatio: 16 / 9, backgroundColor: "#000000" }) }}>
                {React.createElement(element, {
                  src: block.src,
                  controls: element === "iframe" ? undefined : true,
                  allowFullScreen: element === "iframe" ? true : undefined,
                  style: { width: "100%", height: block.kind === "audio" ? 54 : "100%", border: 0, display: "block" },
                })}
              </View>
            );
          }
          const label =
            block.kind === "video" ? t("تماشای ویدیو", "Watch the video", "شاهد الفيديو", "Ver el vídeo")
            : block.kind === "audio" ? t("شنیدن فایل صوتی", "Listen to the audio", "استمع إلى الملف الصوتي", "Escuchar el audio")
            : t("مشاهدهٔ محتوای جاسازی‌شده", "Open the embedded content", "افتح المحتوى المضمّن", "Abrir el contenido insertado");
          return (
            <Pressable
              key={i}
              accessibilityRole="link"
              onPress={() => openLink(block.src)}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, marginTop: 12, borderRadius: RADIUS.md, backgroundColor: pressed ? COLORS.primarySoft : COLORS.surface2 })}
            >
              <AppText style={{ flex: 1, fontWeight: "600", color: COLORS.primaryDark }}>{label}</AppText>
              <AppText variant="caption" style={{ textAlign: "left" }} numberOfLines={1}>{block.src}</AppText>
            </Pressable>
          );
        }
        if (block.type === "tr") {
          return (
            <View key={i} style={{ flexDirection: "row", borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, overflow: "hidden", marginTop: block.header ? 12 : -1 }}>
              {block.cells.map((part, k) => (
                <View
                  key={k}
                  style={{
                    flex: 1,
                    minWidth: 96,
                    padding: 10,
                    [sides.start === "right" ? "borderLeftWidth" : "borderRightWidth"]: k < block.cells.length - 1 ? 1 : 0,
                    borderColor: COLORS.border,
                    backgroundColor: block.header ? COLORS.surface2 : COLORS.surface,
                  }}
                >
                  <Text style={{ fontFamily: font, fontSize: 14, fontWeight: block.header ? "700" : "400", color: COLORS.text, lineHeight: 21 }}>{runs(part, 14, block.header ? "700" : "400", COLORS.text)}</Text>
                </View>
              ))}
            </View>
          );
        }
        const spec = BLOCK_STYLE[block.type];
        return (
          <View
            key={i}
            style={
              block.type === "quote"
                ? [sides.start === "right" ? { borderRightWidth: 3, borderRightColor: COLORS.primary } : { borderLeftWidth: 3, borderLeftColor: COLORS.primary }, { paddingVertical: 2, paddingHorizontal: 12, marginTop: spec.gapBefore, backgroundColor: COLORS.surface2, borderRadius: RADIUS.sm }]
                : block.type === "li"
                  ? { flexDirection: "row", gap: 8, paddingTop: spec.gapBefore }
                  : { paddingTop: spec.gapBefore }
            }
          >
            {block.type === "li" ? <AppText color={COLORS.primary} bold>{block.ordered ? `${block.index}.` : "•"}</AppText> : null}
            <Text style={{ flex: 1, fontFamily: font, fontSize: spec.size, fontWeight: spec.weight, color: spec.color, lineHeight: spec.size * 1.7 }}>
              {runs(block.inlines, spec.size, spec.weight, spec.color)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
