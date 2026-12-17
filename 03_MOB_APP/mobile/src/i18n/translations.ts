import b2cBundle from "./b2c-bundle.json";
import overlay from "./overlay.json";
import type { CultureCode } from "./types";

type TranslationRow = Partial<Record<CultureCode, string>> & { fa: string; en: string };

export const BUNDLE = b2cBundle as Record<string, TranslationRow>;
/** B2C only ships de/nl/it/fr/pt for part of its texts; this fills the gaps and the app-only strings. */
export const OVERLAY = overlay as Record<string, Partial<Record<CultureCode, string>>>;

export const EXTRA_DICT: Record<string, TranslationRow> = {
  "Home": { fa: "خانه", en: "Home", ar: "الرئيسية", es: "Inicio", de: "Startseite", nl: "Home", it: "Home", fr: "Accueil", pt: "Início" },
  "Catalog": { fa: "کاتالوگ", en: "Catalog", ar: "الكتالوج", es: "Catálogo", de: "Katalog", nl: "Catalogus", it: "Catalogo", fr: "Catalogue", pt: "Catálogo" },
  "Design Studio": { fa: "استودیو طراحی", en: "Design Studio", ar: "استوديو التصميم", es: "Estudio de diseño", de: "Design-Studio", nl: "Ontwerpstudio", it: "Studio di design", fr: "Studio de design", pt: "Estúdio de design" },
  "Cart": { fa: "سبد خرید", en: "Cart", ar: "السلة", es: "Carrito", de: "Warenkorb", nl: "Winkelwagen", it: "Carrello", fr: "Panier", pt: "Carrinho" },
  "Account": { fa: "حساب کاربری", en: "Account", ar: "الحساب", es: "Cuenta", de: "Konto", nl: "Account", it: "Account", fr: "Compte", pt: "Conta" },
  "Search designs by concept, mood or keyword...": {
    fa: "جستجوی مفهومی طرح (مثلاً: گل، مینیمال، شیر، خطاطی)...",
    en: "Search designs by concept, mood or keyword...",
    ar: "ابحث بالمفهوم عن التصميم...",
    es: "Buscar diseños por concepto o palabra clave...",
    de: "Designs nach Konzept oder Stichwort suchen...",
    nl: "Zoek ontwerpen op concept of trefwoord...",
    it: "Cerca design per concetto o parola chiave...",
    fr: "Rechercher des designs par concept ou mot-clé...",
    pt: "Pesquisar designs por conceito ou palavra-chave...",
  },
  "Customize on T-Shirt": {
    fa: "طراحی و چاپ روی تیشرت",
    en: "Customize on T-Shirt",
    ar: "تصميم وطباعة على تيشيرت",
    es: "Personalizar en camiseta",
    de: "Auf T-Shirt anpassen",
    nl: "Aanpassen op T-shirt",
    it: "Personalizza su T-shirt",
    fr: "Personnaliser sur T-shirt",
    pt: "Personalizar na camiseta",
  },
  "Front": { fa: "جلو", en: "Front", ar: "الأمام", es: "Frente", de: "Vorderseite", nl: "Voorkant", it: "Fronte", fr: "Devant", pt: "Frente" },
  "Back": { fa: "پشت", en: "Back", ar: "الخلف", es: "Espalda", de: "Rückseite", nl: "Achterkant", it: "Retro", fr: "Dos", pt: "Costas" },
  "Above design": { fa: "بالای طرح", en: "Above design", ar: "فوق التصميم", es: "Encima del diseño", de: "Über dem Design", nl: "Boven ontwerp", it: "Sopra il design", fr: "Au-dessus du design", pt: "Acima do design" },
  "On design": { fa: "روی طرح", en: "On design", ar: "على التصميم", es: "Sobre el diseño", de: "Auf dem Design", nl: "Op het ontwerp", it: "Sul design", fr: "Sur le design", pt: "Sobre o design" },
  "Below design": { fa: "پایین طرح", en: "Below design", ar: "أسفل التصميم", es: "Debajo del diseño", de: "Unter dem Design", nl: "Onder ontwerp", it: "Sotto il design", fr: "Sous le design", pt: "Abaixo do design" },
  "Design Bank": { fa: "بانک طرح", en: "Design Bank", ar: "بنك التصاميم", es: "Banco de diseños", de: "Design-Bank", nl: "Ontwerpbank", it: "Banca design", fr: "Banque de designs", pt: "Banco de designs" },
  "Upload Design": { fa: "آپلود طرح من", en: "Upload Design", ar: "رفع تصميمي", es: "Subir diseño", de: "Design hochladen", nl: "Ontwerp uploaden", it: "Carica design", fr: "Téléverser un design", pt: "Enviar design" },
  "AI Design": { fa: "طرح هوش مصنوعی", en: "AI Design", ar: "تصميم بالذكاء الاصطناعي", es: "Diseño IA", de: "KI-Design", nl: "AI-ontwerp", it: "Design AI", fr: "Design IA", pt: "Design IA" },
  "Typography": { fa: "متن و تایپوگرافی", en: "Typography", ar: "النص والخط", es: "Tipografía", de: "Typografie", nl: "Typografie", it: "Tipografia", fr: "Typographie", pt: "Tipografia" },
  "Design Audit": { fa: "ممیزی طرح", en: "Design Audit", ar: "فحص جودة التصميم", es: "Auditoría de diseño", de: "Design-Prüfung", nl: "Ontwerpaudit", it: "Audit design", fr: "Audit du design", pt: "Auditoria de design" },
  "Layers": { fa: "لایه‌ها", en: "Layers", ar: "الطبقات", es: "Capas", de: "Ebenen", nl: "Lagen", it: "Livelli", fr: "Calques", pt: "Camadas" },
  "Product": { fa: "محصول و سایز", en: "Product", ar: "المنتج والمقاس", es: "Producto", de: "Produkt", nl: "Product", it: "Prodotto", fr: "Produit", pt: "Produto" },
  "Print Info": { fa: "مشخصات چاپ", en: "Print Info", ar: "معلومات الطباعة", es: "Info de impresión", de: "Druckinfo", nl: "Drukinfo", it: "Info stampa", fr: "Infos impression", pt: "Info de impressão" },
  "Persian Fonts (20)": { fa: "فونت‌های فارسی (۲۰)", en: "Persian Fonts (20)", ar: "الخطوط الفارسية (20)", es: "Fuentes persas (20)", de: "Persische Schriften (20)", nl: "Perzische lettertypen (20)", it: "Font persiani (20)", fr: "Polices persanes (20)", pt: "Fontes persas (20)" },
  "English Fonts (20)": { fa: "فونت‌های انگلیسی (۲۰)", en: "English Fonts (20)", ar: "الخطوط الإنجليزية (20)", es: "Fuentes inglesas (20)", de: "Englische Schriften (20)", nl: "Engelse lettertypen (20)", it: "Font inglesi (20)", fr: "Polices anglaises (20)", pt: "Fontes inglesas (20)" },
  "Server Connection": { fa: "اتصال به سرور VPS", en: "Server Connection", ar: "اتصال الخادم", es: "Conexión al servidor", de: "Serververbindung", nl: "Serververbinding", it: "Connessione server", fr: "Connexion serveur", pt: "Conexão ao servidor" },
  "Test Connection": { fa: "تست اتصال سرورها", en: "Test Connection", ar: "اختبار الاتصال", es: "Probar conexión", de: "Verbindung testen", nl: "Verbinding testen", it: "Testa connessione", fr: "Tester la connexion", pt: "Testar conexão" },
  "Pay All Atomically": { fa: "پرداخت یکجا از کیف پول", en: "Pay All Atomically", ar: "دفع الكل دفعة واحدة", es: "Pagar todo junto", de: "Alles zusammen bezahlen", nl: "Alles in één keer betalen", it: "Paga tutto insieme", fr: "Tout payer en une fois", pt: "Pagar tudo de uma vez" },
  "Production Pipeline (11 Stages)": { fa: "زنجیره ۱۱ مرحله‌ای تولید و ارسال", en: "Production Pipeline (11 Stages)", ar: "مسار الإنتاج (11 مرحلة)", es: "Proceso de producción (11 etapas)", de: "Produktionskette (11 Stufen)", nl: "Productiepijplijn (11 fasen)", it: "Filiera produttiva (11 fasi)", fr: "Chaîne de production (11 étapes)", pt: "Linha de produção (11 etapas)" },
  "Select Language": { fa: "انتخاب زبان (۹ زبان)", en: "Select Language (9 languages)", ar: "اختر اللغة (9 لغات)", es: "Seleccionar idioma", de: "Sprache wählen", nl: "Taal kiezen", it: "Seleziona lingua", fr: "Choisir la langue", pt: "Selecionar idioma" },
  "Store Assistant": { fa: "دستیار هوشمند فروشگاه", en: "Store Assistant", ar: "مساعد المتجر", es: "Asistente de tienda", de: "Shop-Assistent", nl: "Winkelassistent", it: "Assistente negozio", fr: "Assistant boutique", pt: "Assistente da loja" },
  "Official Invoice": { fa: "فاکتور رسمی", en: "Official Invoice", ar: "الفاتورة الرسمية", es: "Factura oficial", de: "Offizielle Rechnung", nl: "Officiële factuur", it: "Fattura ufficiale", fr: "Facture officielle", pt: "Fatura oficial" },
  "Similar Designs": { fa: "طرح‌های مشابه", en: "Similar Designs", ar: "تصاميم مشابهة", es: "Diseños similares", de: "Ähnliche Designs", nl: "Vergelijkbare ontwerpen", it: "Design simili", fr: "Designs similaires", pt: "Designs semelhantes" },
  "Featured Designs": { fa: "طرح‌های برگزیده", en: "Featured Designs", ar: "تصاميم مختارة", es: "Diseños destacados", de: "Ausgewählte Designs", nl: "Uitgelichte ontwerpen", it: "Design in evidenza", fr: "Designs en vedette", pt: "Designs em destaque" },
  "Categories": { fa: "دسته‌بندی‌ها", en: "Categories", ar: "الفئات", es: "Categorías", de: "Kategorien", nl: "Categorieën", it: "Categorie", fr: "Catégories", pt: "Categorias" },
  "All": { fa: "همه", en: "All", ar: "الكل", es: "Todo", de: "Alle", nl: "Alle", it: "Tutti", fr: "Tout", pt: "Todos" },
  "Blog": { fa: "وبلاگ", en: "Blog", ar: "المدونة", es: "Blog", de: "Blog", nl: "Blog", it: "Blog", fr: "Blog", pt: "Blog" },
  "FAQ": { fa: "سوالات متداول", en: "FAQ", ar: "الأسئلة الشائعة", es: "Preguntas frecuentes", de: "FAQ", nl: "Veelgestelde vragen", it: "FAQ", fr: "FAQ", pt: "Perguntas frequentes" },
  "About Us": { fa: "درباره ما", en: "About Us", ar: "من نحن", es: "Nosotros", de: "Über uns", nl: "Over ons", it: "Chi siamo", fr: "À propos", pt: "Sobre nós" },
  "Contact Us": { fa: "تماس با ما", en: "Contact Us", ar: "اتصل بنا", es: "Contacto", de: "Kontakt", nl: "Contact", it: "Contatti", fr: "Contact", pt: "Contato" },
  // Copy confirmation of B2C wwwroot/js/store.js
  "Copied": { fa: "کپی شد", en: "Copied", ar: "تم النسخ", es: "Copiado", de: "Kopiert", nl: "Gekopieerd", it: "Copiato", fr: "Copié", pt: "Copiado" },
};

const nonBlank = (value: string | undefined): string | null => (value && value.trim() ? value : null);
/** B2C sometimes repeats the English text in an ar/es cell; that is no translation, so the next source gets its turn. */
const b2cText = (en: string, value: string | undefined): string | null => {
  const text = nonBlank(value);
  return text === null || text === en ? null : text;
};

/**
 * Text shown for an English string in `culture`, or null when no source has it:
 * call-site text (fa/ar/es) → EXTRA_DICT → B2C bundle → overlay.
 */
export function lookup(
  culture: CultureCode,
  en: string,
  inline?: { fa?: string; ar?: string; es?: string }
): string | null {
  if (culture === "fa") return nonBlank(inline?.fa) || nonBlank(EXTRA_DICT[en]?.fa) || nonBlank(BUNDLE[en]?.fa) || nonBlank(OVERLAY[en]?.fa);
  if (culture === "en") return en;
  const row = EXTRA_DICT[en] || BUNDLE[en];
  const fromBundle = (value: string | undefined) => (row === EXTRA_DICT[en] ? nonBlank(value) : b2cText(en, value));
  if (culture === "ar") return b2cText(en, inline?.ar) || fromBundle(row?.ar) || nonBlank(OVERLAY[en]?.ar);
  if (culture === "es") return b2cText(en, inline?.es) || fromBundle(row?.es) || nonBlank(OVERLAY[en]?.es);
  return fromBundle(row?.[culture]) || nonBlank(OVERLAY[en]?.[culture]);
}

export function translateKey(
  culture: CultureCode,
  enKey: string,
  faFallback?: string
): string {
  const found = lookup(culture, enKey);
  if (found !== null) return found;
  if (culture === "fa" && faFallback) return faFallback;
  return enKey;
}

/**
 * Direct 4-arg helper matching B2C T(fa, en, ar, es) + automatic lookup of de/nl/it/fr/pt in b2c-bundle.json.
 */
export function translateInline(
  culture: CultureCode,
  fa: string,
  en: string,
  ar?: string,
  es?: string
): string {
  return lookup(culture, en, { fa, ar, es }) ?? en;
}
