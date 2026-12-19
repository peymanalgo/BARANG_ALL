import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import ViewShot, { type ViewShotRef } from "react-native-view-shot";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/config/theme";
import { STUDIO_FONTS } from "@/config/studioFonts";
import { CatalogApi, CustomerApi, WizardApi } from "@/api";
import type { Address, AuditRequest, AuditResponse, CatalogItem, PricingPreview, UploadAsset, WizardConfig } from "@/api";
import type { CultureCode } from "@/i18n/types";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { useCart } from "@/state/CartContext";
import { useFeatures } from "@/state/FeaturesContext";
import { useAsync, errorMessage, useRequireAuth } from "@/ui/hooks";
import { AppBar, Screen, ScreenLoader, useToast } from "@/ui/primitives";
import { appStorageDelete, appStorageGet, appStorageSet } from "@/utils/storage";
import { cleanDesignTitle, formatMoney, toLocaleDigits } from "@/utils/format";
import { auditTextRect, fabricHex, printSizeCodeOf, stageLayout, szCm, teeKey, ZOOM_LEVELS, type Dims, type PrintOrientation, type PrintSide, type TextPos } from "@/studio/layout";
import { bankTextSpec, compositeAsset, mockupSpec, renderCompositeBlob, type CompositeSpec, type TextInput } from "@/studio/composite";
import { checkoutProblemMessage, createWizardOrder, payOrder, type PayMethod } from "@/studio/checkout";
import { Stage } from "@/components/studio/Stage";
import { CompositeView } from "@/components/studio/CompositeView";
import { AiPanel, AuditPanel, BankPanel, InfoPanel, LayersPanel, ProductPanel, StudioSheet, TextPanel, UploadPanel, maxQuantity, type AuditStatus, type PickedFile } from "@/components/studio/StudioPanels";
import { DoneView, GatewayDialog, PaymentPhase, ReviewPhase, ShippingPhase, type ReviewRow, type ShippingChoice } from "@/components/studio/StudioPhases";

type Panel = "bank" | "upload" | "ai" | "text" | "product" | "audit" | "layers" | "info" | null;
type Phase = 1 | 2 | 3 | 4 | "done";

interface StudioState {
  mode: "bank" | "upload" | null;
  design: { id: string; code: string | null; title: string; previewUrl: string | null } | null;
  file: PickedFile | null;
  /** Natural size of whatever design is on the stage, measured when it loads */
  designDims: Dims | null;
  text: string;
  textPos: TextPos;
  font: string;
  textColor: string;
  textSize: number;
  productId: string | null;
  productVariantId: string | null;
  colorCode: string | null;
  quantity: number;
  printSizeCode: string;
  /** Landscape turns the print area (its sides swap); the text stays upright and keeps its size */
  printOrientation: PrintOrientation;
  side: PrintSide;
}

/** What B2C keeps in sessionStorage under the same key: the design, the phase and the shipping choices */
type SavedWizard = StudioState & {
  phase: number;
  packagingTypeCode: string | null;
  addressId: string | null;
  newAddress: boolean;
  gift: boolean;
  orderId: string | null;
};

const STORAGE_KEY = "wz.state";

const INITIAL: StudioState = {
  mode: null,
  design: null,
  file: null,
  designDims: null,
  text: "",
  textPos: "middle",
  font: "WD Vazirmatn",
  textColor: "#1c1917",
  textSize: 100,
  productId: null,
  productVariantId: null,
  colorCode: null,
  quantity: 1,
  printSizeCode: "A4",
  printOrientation: "portrait",
  side: "FRONT",
};

const EMPTY_SHIPPING: ShippingChoice = { packagingTypeCode: null, addressId: null, newAddress: null, gift: null };

// Bundled shirt photos; only black, white, red and blue exist (as in B2C)
const TEE = {
  black: { FRONT: require("../../assets/images/tee/black-front.jpg"), BACK: require("../../assets/images/tee/black-back.jpg") },
  white: { FRONT: require("../../assets/images/tee/white-front.jpg"), BACK: require("../../assets/images/tee/white-back.jpg") },
  red: { FRONT: require("../../assets/images/tee/red-front.jpg"), BACK: require("../../assets/images/tee/red-back.jpg") },
  blue: { FRONT: require("../../assets/images/tee/blue-front.jpg"), BACK: require("../../assets/images/tee/blue-back.jpg") },
};

type IconName = keyof typeof Ionicons.glyphMap;

const C = {
  panel: COLORS.studioPanel,
  panel2: COLORS.studioPanel2,
  ink: COLORS.studioInk,
  sub: COLORS.studioSub,
  acc: COLORS.studioAcc,
  ok: COLORS.studioOk,
  bad: COLORS.studioBad,
  border: COLORS.studioBorder,
};
const ACCENT_SOFT = "rgba(246,178,60,0.16)";

// Colour names of the B2C wizard (fa/ar/en/es), used when the config returns the bare code
const FALLBACK_COLOR_NAMES: Record<string, Record<string, string>> = {
  black: { fa: "\u0645\u0634\u06a9\u06cc", ar: "\u0623\u0633\u0648\u062f", en: "Black", es: "Negro" },
  blue: { fa: "\u0622\u0628\u06cc", ar: "\u0623\u0632\u0631\u0642", en: "Blue", es: "Azul" },
  red: { fa: "\u0642\u0631\u0645\u0632", ar: "\u0623\u062d\u0645\u0631", en: "Red", es: "Rojo" },
  white: { fa: "\u0633\u0641\u06cc\u062f", ar: "\u0623\u0628\u064a\u0636", en: "White", es: "Blanco" },
  cream: { fa: "\u0634\u06cc\u0631\u06cc", ar: "\u0643\u0631\u064a\u0645\u064a", en: "Cream", es: "Crema" },
  green: { fa: "\u0633\u0628\u0632", ar: "\u0623\u062e\u0636\u0631", en: "Green", es: "Verde" },
  yellow: { fa: "\u0632\u0631\u062f", ar: "\u0623\u0635\u0641\u0631", en: "Yellow", es: "Amarillo" },
  orange: { fa: "\u0646\u0627\u0631\u0646\u062c\u06cc", ar: "\u0628\u0631\u062a\u0642\u0627\u0644\u064a", en: "Orange", es: "Naranja" },
  gray: { fa: "\u062e\u0627\u06a9\u0633\u062a\u0631\u06cc", ar: "\u0631\u0645\u0627\u062f\u064a", en: "Gray", es: "Gris" },
  grey: { fa: "\u062e\u0627\u06a9\u0633\u062a\u0631\u06cc", ar: "\u0631\u0645\u0627\u062f\u064a", en: "Gray", es: "Gris" },
  pink: { fa: "\u0635\u0648\u0631\u062a\u06cc", ar: "\u0648\u0631\u062f\u064a", en: "Pink", es: "Rosa" },
  purple: { fa: "\u0628\u0646\u0641\u0634", ar: "\u0628\u0646\u0641\u0633\u062c\u064a", en: "Purple", es: "Morado" },
};

/** Localised colour name from the wizard config, falling back to the B2C colour table. */
function colorLabel(config: WizardConfig | null, code: string | null, culture: string): string {
  if (!code) return "";
  const fromConfig = config?.colors.find((c) => c.code.toUpperCase() === code.toUpperCase())?.name?.trim();
  if (fromConfig && fromConfig.toUpperCase() !== code.toUpperCase()) return fromConfig;
  const table = FALLBACK_COLOR_NAMES[code.toLowerCase()];
  return table?.[culture] ?? table?.en ?? fromConfig ?? code;
}

interface CaptureJob {
  spec: CompositeSpec;
  name: string;
  resolve: (asset: UploadAsset | null) => void;
}

const EMPTY_CHECKOUT = { busy: false, error: null, orderId: null, pricing: null };
const PENDING_AUDIT: { status: AuditStatus; result: AuditResponse | null } = { status: "pending", result: null };
const sameLines = (a: { width: number; height: number }[], b: { width: number; height: number }[]) =>
  a.length === b.length && a.every((line, i) => line.width === b[i].width && line.height === b[i].height);

/** Design Studio v3.1: design, packaging & shipping, review, payment. */
export default function StudioScreen() {
  const { culture, tk, t, mapError } = useI18n();
  const { customerReady, customerId, user } = useAuth();
  useRequireAuth();
  const features = useFeatures();
  const cart = useCart();
  const toast = useToast();
  const params = useLocalSearchParams<{ design?: string; new?: string }>();

  const [state, setState] = useState<StudioState>(INITIAL);
  const [hydrated, setHydrated] = useState(false);
  const [phase, setPhase] = useState<Phase>(1);
  /** Set when a saved wizard is restored at the shipping step or beyond (B2C goPhase(W.phase)) */
  const [resume, setResume] = useState<{ phase: number } | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [bankQuery, setBankQuery] = useState("");
  const [zoomIndex, setZoomIndex] = useState(0);
  const [quote, setQuote] = useState<number | null>(null);
  const [quoteNonce, setQuoteNonce] = useState(0);
  const [audit, setAudit] = useState<{ status: AuditStatus; result: AuditResponse | null }>(PENDING_AUDIT);
  const [textLines, setTextLines] = useState<{ width: number; height: number }[]>([]);
  const [banner, setBanner] = useState<string | null>(null);
  const [shipping, setShipping] = useState<ShippingChoice>(EMPTY_SHIPPING);
  const [checkout, setCheckout] = useState<{ busy: boolean; error: string | null; orderId: string | null; pricing: PricingPreview | null }>(EMPTY_CHECKOUT);
  const [paying, setPaying] = useState<PayMethod | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [gatewayOpen, setGatewayOpen] = useState(false);
  const [done, setDone] = useState<{ orderId: string; orderNumber: string | null; total: number; paidWith: PayMethod } | null>(null);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [captureJob, setCaptureJob] = useState<CaptureJob | null>(null);
  const captureView = useRef<ViewShotRef>(null);
  const entryApplied = useRef("");

  const config = useAsync(() => WizardApi.config(culture), [culture]);
  const addresses = useAsync(() => (customerId ? CustomerApi.addresses(customerId) : Promise.resolve<Address[]>([])), [customerId]);

  /** Product, colour, print size and packaging defaults come from the wizard config */
  const applyConfigDefaults = useCallback((cfg: WizardConfig | null) => {
    if (!cfg?.products?.length) return;
    setState((current) => {
      const product = cfg.products.find((p) => p.id === current.productId) ?? cfg.products[0];
      const hasVariant = product.variants.some((v) => v.id === current.productVariantId);
      const match = hasVariant
        ? product.variants.find((v) => v.id === current.productVariantId)
        : product.variants.find((v) => v.sizeCode === "L" && v.colorCode === "BLACK") ?? product.variants[0];
      // The codes are compared the way the geometry knows them: Core may return them in lower case
      const currentSize = printSizeCodeOf(current.printSizeCode);
      const knownSize = cfg.printSizes.find((s) => printSizeCodeOf(s.code) === currentSize);
      const printSizeCode = knownSize ? current.printSizeCode : (printSizeCodeOf(cfg.printSizes[1]?.code) ?? printSizeCodeOf(cfg.printSizes[0]?.code) ?? current.printSizeCode);
      return { ...current, productId: product.id, productVariantId: match?.id ?? null, colorCode: match?.colorCode ?? current.colorCode, printSizeCode };
    });
    setShipping((current) => (current.packagingTypeCode ? current : { ...current, packagingTypeCode: cfg.packaging[0]?.code ?? null }));
  }, []);

  useEffect(() => {
    applyConfigDefaults(config.data);
  }, [config.data, applyConfigDefaults]);

  /** Back to the opening state of the wizard; product defaults are re-applied from the loaded config. */
  const resetWizard = useCallback(() => {
    setState(INITIAL);
    setAudit(PENDING_AUDIT);
    setCheckout(EMPTY_CHECKOUT);
    setPayError(null);
    setDone(null);
    setTextLines([]);
    setBanner(null);
    setBankQuery("");
    setZoomIndex(0);
    setShipping(EMPTY_SHIPPING);
    setResume(null);
    setPhase(1);
    setPanel(null);
    applyConfigDefaults(config.data);
  }, [config.data, applyConfigDefaults]);

  /**
   * The B2C wizard restores its autosaved state only when it is opened from a design page (?design=).
   * Any other entry — Start designing, New order, ?new=1 — starts a fresh wizard.
   */
  useEffect(() => {
    (async () => {
      const fromDesignPage = typeof params.design === "string" && params.design.length > 0;
      try {
        if (fromDesignPage) {
          const saved = JSON.parse((await appStorageGet(STORAGE_KEY)) ?? "null") as Partial<SavedWizard> | null;
          if (saved && typeof saved === "object") {
            // An uploaded file does not survive a restart (B2C loses it too): the customer uploads again
            const { phase: savedPhase, packagingTypeCode, addressId, newAddress, gift, file, designDims, ...design } = saved;
            setState((current) => ({ ...current, ...design, file: null, designDims: null }));
            // The text typed into the new-address and gift boxes is not kept (as in B2C): the boxes open empty
            setShipping({
              packagingTypeCode: packagingTypeCode ?? null,
              addressId: addressId ?? null,
              newAddress: newAddress ? { addressLine1: "", city: "", postalCode: "" } : null,
              gift: gift ? { name: "", phone: "", address: "", message: "" } : null,
            });
            if (typeof savedPhase === "number" && savedPhase >= 2 && savedPhase <= 4) setResume({ phase: savedPhase });
          }
        } else {
          await appStorageDelete(STORAGE_KEY);
        }
      } catch {
        // A corrupt saved state starts fresh
      }
      setHydrated(true);
    })();
    // Read once, when the screen mounts: the entry point decides between restore and fresh start
  }, []);

  // ?new=1 (New order buttons) starts over even while the studio tab is already mounted
  const startFresh = params.new === "1";
  useFocusEffect(
    useCallback(() => {
      if (!startFresh) return;
      resetWizard();
      void appStorageDelete(STORAGE_KEY);
      router.setParams({ new: undefined });
    }, [startFresh, resetWizard])
  );

  // B2C saves the whole wizard (design, phase and shipping choices) after every change;
  // an uploaded file is left out, because its local address does not survive a restart
  useEffect(() => {
    if (!hydrated) return;
    const { file, ...design } = state;
    const saved: SavedWizard = {
      ...design,
      file: null,
      designDims: state.mode === "bank" ? state.designDims : null,
      phase: phase === "done" ? 1 : phase,
      packagingTypeCode: shipping.packagingTypeCode,
      addressId: shipping.addressId,
      newAddress: shipping.newAddress !== null,
      gift: shipping.gift !== null,
      orderId: checkout.orderId,
    };
    void appStorageSet(STORAGE_KEY, JSON.stringify(saved));
  }, [state, hydrated, phase, shipping, checkout.orderId]);

  // A restored upload or gift is dropped when its feature switch has been turned off (B2C reads BOOT.flags the same way)
  const { loaded: featuresLoaded, enabled: featureEnabled } = features;
  useEffect(() => {
    if (!featuresLoaded) return;
    setState((current) => (current.mode === "upload" && !featureEnabled("wizard.upload") ? { ...current, mode: null, file: null, designDims: null } : current));
    setShipping((current) => (current.gift && !featureEnabled("wizard.gift") ? { ...current, gift: null } : current));
  }, [featuresLoaded, featureEnabled]);

  // ?design= preselects the design opened from its page, unless the restored state already has it
  useEffect(() => {
    const designId = typeof params.design === "string" ? params.design : "";
    if (!designId || !hydrated || entryApplied.current === designId) return;
    if (state.mode === "bank" && state.design?.id === designId) return;
    entryApplied.current = designId;
    CatalogApi.item(designId, culture)
      .then((item: CatalogItem) => {
        if (!item?.id) return;
        setState((current) => ({ ...current, mode: "bank", design: { id: item.id, code: item.code ?? null, title: item.title, previewUrl: item.previewUrl ?? item.thumbnailUrl ?? null }, file: null, designDims: null }));
        setAudit(PENDING_AUDIT);
        setBanner(tk("Entered from the design page — this design is preselected and placed on the shirt. Order it as is, pick another design, or switch to your own file or typography."));
      })
      .catch(() => undefined);
  }, [params.design, hydrated, culture, tk, state.mode, state.design?.id]);

  // ── derived ──
  const cfg = config.data ?? null;
  const product = cfg?.products.find((p) => p.id === state.productId) ?? cfg?.products[0] ?? null;
  const variant = product?.variants.find((v) => v.id === state.productVariantId) ?? product?.variants[0] ?? null;
  const colorName = colorLabel(cfg, state.colorCode, culture);
  const printSize = printSizeCodeOf(state.printSizeCode) ?? "A4";
  const orientation: PrintOrientation = state.printOrientation === "landscape" ? "landscape" : "portrait";
  const orientationLabel = orientation === "landscape" ? tk("Landscape") : tk("Portrait");
  const printSizeInfo = cfg?.printSizes.find((s) => printSizeCodeOf(s.code) === printSize) ?? null;
  const printSizeName = printSizeInfo?.name ?? printSize;
  const hasDesign = state.mode === "bank" ? !!state.design : state.mode === "upload" ? !!state.file : false;
  const hasText = state.text.trim().length > 0;
  const designSource = state.mode === "bank" ? (state.design?.previewUrl ?? null) : state.mode === "upload" ? (state.file?.uri ?? null) : null;
  const layout = stageLayout({ printSize, orientation, sizeCode: variant?.sizeCode, zoom: ZOOM_LEVELS[zoomIndex] ?? 1, designDims: hasDesign ? state.designDims : null, text: state.text, textPos: state.textPos, textSize: state.textSize });
  const textY = layout.text?.ratioY ?? 0.5;
  const fontWeight = Number(STUDIO_FONTS.find((f) => f.family === state.font)?.weight ?? 700);
  const fabric = fabricHex(colorName, state.colorCode);
  const key = teeKey(colorName, state.colorCode);
  const shirtUri: string | number | null =
    state.side === "FRONT" && variant?.imageUrl
      ? variant.imageUrl
      : key
        ? Platform.OS === "web"
          ? `/images/tee/${key}-${state.side.toLowerCase()}.jpg`
          : TEE[key][state.side]
        : null;
  const currency = cfg?.currencyCode;
  const printSizeCm = szCm(printSize, orientation);
  const frameLabel = `${printSize} · ${printSizeCm.w}×${printSizeCm.h} ${tk("cm")}`;
  // B2C designName(): the bank title in its short form, or "Your design" for an upload
  const designName = state.mode === "bank" ? cleanDesignTitle(state.design?.title ?? "", culture) : state.mode === "upload" && state.file ? tk("Your design") : "";
  const designTitle = designName || tk("Your design");

  // Live quote (320 ms debounce, like the B2C wizard)
  const packagingCode = shipping.packagingTypeCode;
  const variantId = variant?.id;
  const variantStock = variant?.stock;
  useEffect(() => {
    if (!variantId) {
      setQuote(null);
      return;
    }
    const timer = setTimeout(() => {
      WizardApi.quote({ productVariantId: variantId, printSizeCode: printSize, printPosition: state.side, packagingTypeCode: packagingCode ?? undefined, quantity: state.quantity })
        .then((result) => setQuote(typeof result?.total === "number" ? result.total : null))
        .catch(() => setQuote(null));
    }, 320);
    return () => clearTimeout(timer);
  }, [variantId, printSize, state.side, packagingCode, state.quantity, quoteNonce]);

  // B2C renderQty: the quantity never exceeds the stock of the variant, nor 999
  const quantityMax = maxQuantity(variantStock);
  useEffect(() => {
    if (state.quantity > quantityMax) setState((current) => ({ ...current, quantity: Math.max(1, Math.min(current.quantity, quantityMax)) }));
  }, [state.quantity, quantityMax]);

  useEffect(() => {
    if (phase !== 4 || !customerId) return;
    CustomerApi.wallet(customerId)
      .then((wallet) => setWalletBalance(typeof wallet?.balance === "number" ? wallet.balance : null))
      .catch(() => setWalletBalance(null));
  }, [phase, customerId]);

  // B2C loadAddresses: the default address (or the first one) is selected the first time the shipping step opens
  useEffect(() => {
    const list = (addresses.data ?? []).filter((address) => address.isActive !== false);
    if (phase !== 2 || addresses.loading || list.length === 0) return;
    setShipping((current) => (current.addressId || current.newAddress ? current : { ...current, addressId: (list.find((address) => address.isDefault) ?? list[0]).id }));
  }, [phase, addresses.data, addresses.loading]);

  // ── actions ──
  const update = useCallback((patch: Partial<StudioState>) => {
    setState((current) => ({ ...current, ...patch }));
    setAudit(PENDING_AUDIT);
  }, []);

  /** The design leaves the shirt (bank, own file or AI alike); the text stays. */
  const removeDesign = useCallback(() => {
    update({ mode: null, design: null, file: null, designDims: null });
    toast.show(tk("Design removed."), "ok");
  }, [update, toast, tk]);

  const buildAudit = (): AuditRequest => {
    const measured = textLines.length
      ? { width: Math.max(...textLines.map((line) => line.width)) / layout.scale, height: textLines.reduce((sum, line) => sum + line.height, 0) / layout.scale }
      : null;
    return {
      printSizeCode: printSize,
      fabricHex: fabric,
      source: state.mode ?? "",
      artworkId: state.mode === "bank" ? (state.design?.id ?? null) : null,
      designWidthPx: state.mode === "upload" ? (state.designDims?.width ?? null) : null,
      designHeightPx: state.mode === "upload" ? (state.designDims?.height ?? null) : null,
      culture,
      text: hasText ? auditTextRect(printSize, textY, state.textColor, measured, state.textSize, orientation) : null,
    };
  };

  /** True when the way forward is open: the audit passed, or it could not be run at all (B2C lets the customer continue then). */
  const runAudit = async (): Promise<boolean> => {
    if (!hasDesign && !hasText) {
      setAudit({ status: "empty", result: null });
      setPanel("audit");
      return false;
    }
    setAudit({ status: "running", result: null });
    try {
      const result = await WizardApi.audit(buildAudit());
      setAudit({ status: result.passed ? "passed" : "failed", result });
      if (!result.passed) setPanel("audit");
      return result.passed;
    } catch (err) {
      // B2C leaves the audit "not checked" when the call fails and does not block; the reason is still told
      setAudit(PENDING_AUDIT);
      toast.show(`${tk("Design audit")}: ${errorMessage(err, mapError)}`, "error");
      return true;
    }
  };

  /** Continue runs the audit automatically; a red result blocks the way forward. */
  const continueToShipping = async () => {
    if (!variantId) return;
    if (!hasDesign) {
      setPanel("bank");
      return;
    }
    const passed = audit.status === "passed" ? true : await runAudit();
    if (passed) setPhase(2);
  };

  // ── native composite capture ──
  const captureJobRef = useRef<CaptureJob | null>(null);
  captureJobRef.current = captureJob;
  const onCaptureReady = useCallback(async (ok: boolean) => {
    const job = captureJobRef.current;
    if (!job) return;
    try {
      if (!ok || !captureView.current) job.resolve(null);
      else {
        // Give expo-image a moment to paint the decoded frames before capturing
        await new Promise((resolve) => setTimeout(resolve, 400));
        const uri = await captureView.current.capture();
        job.resolve({ uri, name: job.name, type: "image/png" });
      }
    } catch {
      job.resolve(null);
    } finally {
      setCaptureJob(null);
    }
  }, []);

  const composite = useCallback(async (spec: CompositeSpec, name: string): Promise<UploadAsset | null> => {
    if (Platform.OS === "web") return compositeAsset(await renderCompositeBlob(spec), name);
    return new Promise<UploadAsset | null>((resolve) => setCaptureJob({ spec, name, resolve }));
  }, []);

  // ── checkout (phase 3 creates the Draft order) ──
  const startCheckout = async () => {
    if (!customerId || !variantId) return;
    setPhase(3);
    setCheckout({ ...EMPTY_CHECKOUT, busy: true });
    try {
      const textInput: TextInput = { text: state.text, fontFamily: state.font, fontWeight, textColor: state.textColor, textSize: state.textSize, textPos: state.textPos };
      let file: UploadAsset | null = null;
      if (state.mode === "upload" && state.file) {
        file = { uri: state.file.uri, name: state.file.name, type: state.file.type };
      } else if (state.mode === "bank" && hasText) {
        file = state.design?.previewUrl && state.designDims ? await composite(bankTextSpec(state.design.previewUrl, state.designDims, printSize, textInput, orientation), "bank-text-design.png") : null;
        if (!file) throw new Error(t("ساخت فایل چاپ ترکیبی ممکن نشد؛ دوباره تلاش کنید.", "The combined print file could not be generated; please try again.", "تعذر إنشاء ملف الطباعة المدمج؛ حاول مجدداً.", "No se pudo generar el archivo de impresión; inténtalo de nuevo."));
      }
      const filePreview =
        state.designDims && designSource ? await composite(mockupSpec({ shirtImage: shirtUri, fabricHex: fabric, printSize, orientation, designSource, designDims: state.designDims, text: textInput }), "shirt-mockup.png") : null;

      const result = await createWizardOrder(
        {
          mode: state.mode === "upload" ? "upload" : "bank",
          design: state.design ? { id: state.design.id, code: state.design.code, title: state.design.title } : null,
          font: state.font,
          textColor: state.textColor,
          textSize: state.textSize,
          productId: product?.id ?? null,
          productVariantId: variantId,
          quantity: state.quantity,
          printSizeCode: printSize,
          printSizeName,
          printOrientation: orientation,
          printPosition: state.side,
          shirtColorCode: state.colorCode,
          shirtColorName: colorName || null,
          productName: product?.name ?? null,
          packagingTypeCode: shipping.packagingTypeCode,
          addressId: shipping.addressId,
          newAddress: shipping.newAddress,
          gift: shipping.gift,
        },
        {
          customerId,
          customerName: user?.displayName ?? "",
          customerMobile: /^0\d{10}$/.test(user?.username ?? "") ? (user?.username ?? "") : "",
          giftEnabled: features.enabled("wizard.gift"),
          file,
          filePreview,
        }
      );
      if (result.ok) {
        setCheckout({ busy: false, error: null, orderId: result.orderId, pricing: result.pricing });
        void cart.refresh();
      } else {
        setCheckout({ ...EMPTY_CHECKOUT, error: checkoutProblemMessage(result.problem, result.error, tk, mapError) });
      }
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : errorMessage(err, mapError);
      setCheckout({ ...EMPTY_CHECKOUT, error: msg });
    }
  };
  // The resume logic below runs once the config and the restored design are in place
  const startCheckoutRef = useRef<() => Promise<void>>(async () => undefined);
  startCheckoutRef.current = startCheckout;

  /**
   * B2C goPhase(W.phase): a restored wizard re-opens at its saved step. The review and payment steps
   * go through checkout again, because the shown price is always the server's.
   */
  useEffect(() => {
    if (!resume || !hydrated || config.loading) return;
    const designReady = state.mode === "bank" && !!state.design;
    const shippingComplete = !!shipping.packagingTypeCode && !!shipping.addressId && !shipping.newAddress && !shipping.gift;
    setResume(null);
    if (!designReady) return;
    if (resume.phase >= 3 && shippingComplete) void startCheckoutRef.current();
    else setPhase(2);
  }, [resume, hydrated, config.loading, state.mode, state.design, shipping]);

  const pay = async (method: PayMethod) => {
    const orderId = checkout.orderId;
    if (!orderId) return;
    setPaying(method);
    setPayError(null);
    try {
      const result = await payOrder(orderId, method);
      if (result.ok) {
        setDone({ orderId, orderNumber: result.orderNumber, total: checkout.pricing?.finalTotal ?? 0, paidWith: result.paidWith });
        setPhase("done");
        void cart.refresh();
        void appStorageDelete(STORAGE_KEY);
      } else {
        setPayError(mapError(result.error.code, result.error.status, result.error.detail ?? undefined));
      }
    } finally {
      setPaying(null);
      setGatewayOpen(false);
    }
  };

  if (!customerReady) {
    return (
      <Screen style={{ backgroundColor: COLORS.studioBg1 }}>
        <AppBar dark title={tk("Custom print order")} />
        <ScreenLoader />
      </Screen>
    );
  }

  const activeAddresses = (addresses.data ?? []).filter((address) => address.isActive !== false);
  const sideLabel = state.side === "FRONT" ? tk("Front") : tk("Back");
  // Summary bar of B2C renderBar(): design · text · product · shirt size · colour · quantity (from 2)
  const summaryParts = [
    designName ? `${tk("Design")}: ${designName}` : "",
    hasText ? `${tk("Text")}: «${state.text.slice(0, 12)}»` : "",
    product ? `${tk("Product")}: ${product.name}` : "",
    variant?.sizeCode ? `${tk("Shirt size")}: ${variant.sizeCode}` : "",
    colorName ? `${tk("Color")}: ${colorName}` : "",
    state.quantity > 1 ? `${tk("Quantity")}: ${toLocaleDigits(state.quantity, culture)} ${tk("pcs")}` : "",
  ].filter(Boolean);
  const auditLabel = audit.status === "passed" ? tk("Audit passed") : audit.status === "failed" ? `${tk("Design has issues")} (${toLocaleDigits((audit.result?.results ?? []).filter((rule) => !rule.passed).length, culture)})` : audit.status === "running" ? tk("Loading…") : tk("Not checked");

  if (phase === "done" && done) {
    return (
      <Screen style={{ backgroundColor: COLORS.studioBg1 }}>
        <DoneView orderNumber={done.orderNumber} orderId={done.orderId} total={done.total} currency={currency} paidWith={done.paidWith} culture={culture} onNewOrder={resetWizard} />
      </Screen>
    );
  }

  if (phase === 2) {
    return (
      <Screen style={{ backgroundColor: COLORS.studioBg1 }}>
        <AppBar dark title={tk("2 · Packaging & shipping")} />
        <ShippingPhase
          config={cfg}
          addresses={activeAddresses}
          giftEnabled={features.enabled("wizard.gift")}
          value={shipping}
          onChange={(patch) => setShipping((current) => ({ ...current, ...patch }))}
          onBack={() => setPhase(1)}
          onContinue={() => void startCheckout()}
          culture={culture}
        />
      </Screen>
    );
  }

  if (phase === 3) {
    // B2C renderReview: the design line carries the overlay text between « »
    const designLine =
      state.mode === "bank"
        ? `${tk("Bank design")}: ${designName || "—"}${hasText ? ` + «${state.text}»` : ""}`
        : `${tk("Your own file")}${hasText ? ` + «${state.text}»` : ""}`;
    const rows: ReviewRow[] = [
      { label: tk("Design"), value: designLine },
      { label: tk("Print side"), value: sideLabel },
      {
        label: tk("Print size"),
        // The description of the config describes the portrait sheet; a turned area states its own centimetres
        value: `${printSizeName}${orientation === "landscape" ? ` · ${printSizeCm.w}×${printSizeCm.h} ${tk("cm")} · ${orientationLabel}` : printSizeInfo?.description ? ` · ${printSizeInfo.description}` : ""}`,
      },
      { label: tk("Product"), value: product?.name ?? "—" },
      { label: tk("Shirt size"), value: variant?.sizeCode || "—" },
      { label: tk("Color"), value: colorName || "—" },
      { label: tk("Packaging"), value: cfg?.packaging.find((option) => option.code === shipping.packagingTypeCode)?.name ?? "—" },
      { label: tk("Shipping time"), value: tk("3–5 business days") },
    ];
    if (shipping.gift) rows.push({ label: tk("Send to someone else (gift)"), value: tk("Gift recipient details") });
    if (state.quantity > 1) rows.push({ label: tk("Quantity"), value: `${toLocaleDigits(state.quantity, culture)} ${tk("pcs")}` });
    const reviewLayout = stageLayout({ printSize, orientation, sizeCode: variant?.sizeCode, zoom: 1, designDims: hasDesign ? state.designDims : null, text: state.text, textPos: state.textPos, textSize: state.textSize });
    return (
      <Screen style={{ backgroundColor: COLORS.studioBg1 }}>
        <AppBar dark title={tk("3 · Review")} />
        {captureJob ? (
          <View style={{ position: "absolute", left: 0, top: 0, zIndex: -1 }} pointerEvents="none" collapsable={false}>
            <ViewShot ref={captureView} options={{ format: "png", width: captureJob.spec.width, height: captureJob.spec.height, result: "tmpfile" }}>
              <CompositeView spec={captureJob.spec} onReady={onCaptureReady} />
            </ViewShot>
          </View>
        ) : null}
        <ReviewPhase
          rows={rows}
          pricing={checkout.pricing}
          currency={currency}
          error={checkout.error}
          onBack={() => setPhase(2)}
          onApprove={() => setPhase(4)}
          busy={checkout.busy}
          culture={culture}
          preview={
            <Stage
              layout={reviewLayout}
              shirtUri={shirtUri}
              fabricHex={fabric}
              designUri={hasDesign ? designSource : null}
              text={hasText ? state.text : ""}
              fontFamily={state.font}
              fontWeight={fontWeight}
              textColor={state.textColor}
              frameLabel={frameLabel}
            />
          }
        />
      </Screen>
    );
  }

  if (phase === 4) {
    return (
      <Screen style={{ backgroundColor: COLORS.studioBg1 }}>
        <AppBar dark title={tk("4 · Payment")} />
        <PaymentPhase
          total={checkout.pricing?.finalTotal ?? 0}
          currency={currency}
          walletBalance={walletBalance}
          method={paying}
          busy={paying !== null}
          culture={culture}
          summary={summaryParts}
          demo={__DEV__}
          onBack={() => setPhase(3)}
          onGateway={() => setGatewayOpen(true)}
          onWallet={() => void pay("wallet")}
        />
        {payError ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Text style={{ color: C.bad }}>{payError}</Text>
          </View>
        ) : null}
        <GatewayDialog
          visible={gatewayOpen}
          amount={checkout.pricing?.finalTotal ?? 0}
          currency={currency}
          culture={culture}
          demo={__DEV__}
          onClose={() => setGatewayOpen(false)}
          onPay={() => pay("gateway")}
        />
      </Screen>
    );
  }

  const continueBlocked = !hasDesign || !product || !variant || audit.status === "failed" || audit.status === "running" || audit.status === "empty";

  return (
    <Screen style={{ backgroundColor: COLORS.studioBg1 }}>
      <AppBar dark title={tk("Custom print order")} />
      {/* The eight tools stay within reach above the canvas; on a phone the canvas and the order bar leave no room below */}
      <ToolBar>
        <ToolButton icon="images-outline" label={tk("Design bank")} active={state.mode === "bank"} onPress={() => setPanel("bank")} />
        <ToolButton icon="cloud-upload-outline" label={tk("My own design")} active={state.mode === "upload"} onPress={() => setPanel("upload")} />
        <ToolButton icon="sparkles-outline" label={tk("AI design")} onPress={() => setPanel("ai")} />
        <ToolButton icon="text-outline" label={tk("Text")} active={hasText} onPress={() => setPanel("text")} />
        <ToolButton icon="shield-checkmark-outline" label={tk("Design audit")} active={audit.status === "passed"} onPress={() => setPanel("audit")} />
        <ToolButton icon="layers-outline" label={tk("Layers")} onPress={() => setPanel("layers")} />
        <ToolButton icon="shirt-outline" label={tk("Product")} onPress={() => setPanel("product")} />
        <ToolButton icon="information-circle-outline" label={tk("Info")} onPress={() => setPanel("info")} />
      </ToolBar>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 6, gap: 12, paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
        <StepPills labels={[tk("1 · Design"), tk("2 · Packaging & shipping"), tk("3 · Review"), tk("4 · Payment")].map(stepName)} current={1} culture={culture} />
        {banner ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 10, backgroundColor: "rgba(139,92,246,0.16)" }}>
            <Ionicons name="information-circle" size={18} color={COLORS.studioAcc2} />
            <Text style={{ color: C.ink, flex: 1, fontSize: 13 }}>{banner}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={tk("Close")} onPress={() => setBanner(null)} hitSlop={8}>
              <Ionicons name="close" size={18} color={C.sub} />
            </Pressable>
          </View>
        ) : null}

        <View style={{ alignItems: "center", paddingVertical: 14, borderRadius: 16, backgroundColor: C.panel, borderWidth: 1, borderColor: C.border }}>
          <Stage
            layout={layout}
            shirtUri={shirtUri}
            fabricHex={fabric}
            designUri={hasDesign ? designSource : null}
            text={state.text}
            fontFamily={state.font}
            fontWeight={fontWeight}
            textColor={state.textColor}
            frameLabel={frameLabel}
            onRemoveDesign={hasDesign ? removeDesign : undefined}
            onDesignLoad={(dims) => setState((current) => (current.designDims?.width === dims.width && current.designDims?.height === dims.height ? current : { ...current, designDims: dims }))}
            onTextLayout={(lines) => setTextLines((current) => (sameLines(current, lines) ? current : lines))}
          />
          {!hasDesign ? <Text style={{ color: C.sub, fontSize: 12.5, textAlign: "center", paddingHorizontal: 10, paddingBottom: 10 }}>{tk("Pick one of three paths: bank design, your file, or text — live preview updates here")}</Text> : null}
        </View>

        {/* The canvas comes first; what it shows is set right below it */}
        <View style={{ gap: 10, padding: 12, borderRadius: 16, backgroundColor: C.panel, borderWidth: 1, borderColor: C.border }}>
          <Segment label={tk("Print side")} options={[{ value: "FRONT", text: tk("Front") }, { value: "BACK", text: tk("Back") }]} value={state.side} onChange={(side) => update({ side })} />
          <Segment label={tk("Print area")} options={(cfg?.printSizes ?? []).map((option) => ({ value: printSizeCodeOf(option.code) ?? option.code, text: option.name || option.code }))} value={printSize} onChange={(printSizeCode) => update({ printSizeCode })} />
          <Segment
            label={tk("Print area orientation")}
            options={[
              { value: "portrait", text: tk("Portrait"), glyph: "portrait" as const },
              { value: "landscape", text: tk("Landscape"), glyph: "landscape" as const },
            ]}
            value={orientation}
            onChange={(printOrientation) => update({ printOrientation })}
          />
          <Segment label={tk("Zoom")} options={ZOOM_LEVELS.map((zoom) => ({ value: String(zoom), text: `${toLocaleDigits(zoom, culture)}×` }))} value={String(ZOOM_LEVELS[zoomIndex] ?? 1)} onChange={(value) => setZoomIndex(ZOOM_LEVELS.indexOf(Number(value)))} />
        </View>

        {summaryParts.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
            {summaryParts.map((part) => (
              <Chip key={part} text={part} />
            ))}
            <Chip text={tk("Autosaved ✓")} />
            <AuditPill status={audit.status} label={auditLabel} onPress={() => setPanel("audit")} />
          </View>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
            <Text style={{ color: C.sub, fontSize: 12.5, textAlign: "center" }}>{tk("No design yet")}</Text>
            <AuditPill status={audit.status} label={auditLabel} onPress={() => setPanel("audit")} />
          </View>
        )}
      </ScrollView>

      {/* The price and the way forward share the bar, so neither wraps on a phone */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.panel }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: C.sub, fontSize: 11.5 }}>{tk("Order total")}</Text>
          <Text style={{ color: C.ink, fontSize: 18, fontWeight: "800" }} numberOfLines={1}>{quote !== null ? formatMoney(quote, culture, currency, tk("Toman")) : "—"}</Text>
        </View>
        {quote === null && variantId ? (
          <Pressable accessibilityRole="button" onPress={() => setQuoteNonce((nonce) => nonce + 1)} hitSlop={6}>
            <Text style={{ color: C.acc, fontSize: 11.5 }}>{tk("Retry price")}</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          disabled={continueBlocked}
          onPress={() => void continueToShipping()}
          style={({ pressed }) => ({ flex: 1.2, minHeight: 50, paddingHorizontal: 14, borderRadius: 12, backgroundColor: C.acc, alignItems: "center", justifyContent: "center", opacity: continueBlocked ? 0.5 : pressed ? 0.86 : 1 })}
        >
          {audit.status === "running" ? <ActivityIndicator color="#1c1917" /> : <Text style={{ color: "#1c1917", fontWeight: "800", fontSize: 13.5, textAlign: "center", flexShrink: 1 }} numberOfLines={2}>{tk("Continue — packaging & shipping →")}</Text>}
        </Pressable>
      </View>

      <StudioSheet visible={panel !== null} onClose={() => setPanel(null)} title={panelTitle(panel, tk, sideLabel)}>
        {panel === "bank" ? (
          <BankPanel
            culture={culture}
            query={bankQuery}
            onQuery={setBankQuery}
            selectedId={state.design?.id ?? null}
            onPick={(item) =>
              // The bank stays open so another design can be picked, as in the B2C popover
              update({ mode: "bank", design: { id: item.id, code: item.code ?? null, title: item.title || item.code || "", previewUrl: item.previewUrl ?? item.thumbnailUrl ?? null }, file: null, designDims: null })
            }
          />
        ) : null}
        {panel === "upload" ? (
          <UploadPanel
            file={state.mode === "upload" ? state.file : null}
            dims={state.mode === "upload" ? state.designDims : null}
            onPicked={(file) => update({ mode: "upload", file, design: null, designDims: null })}
            onUseSize={(code) => update({ printSizeCode: code })}
          />
        ) : null}
        {panel === "ai" ? (
          // The image goes on the shirt as an upload whose size the stage measures when it loads
          <AiPanel
            onUse={(imageUrl) => {
              update({ mode: "upload", file: { uri: imageUrl, width: 0, height: 0, name: "ai-design.png", type: "image/png" }, design: null, designDims: null });
              setPanel(null);
            }}
          />
        ) : null}
        {panel === "text" ? (
          <TextPanel settings={{ text: state.text, textPos: state.textPos, font: state.font, textColor: state.textColor, textSize: state.textSize, printOrientation: orientation }} onChange={update} />
        ) : null}
        {panel === "product" ? (
          <ProductPanel config={cfg} settings={{ productId: state.productId, productVariantId: state.productVariantId, colorCode: state.colorCode, quantity: state.quantity }} onChange={update} />
        ) : null}
        {panel === "audit" ? (
          <AuditPanel
            status={audit.status}
            result={audit.result}
            onRun={() => void runAudit()}
            onFix={(code) => setPanel(/^(text|contrast)/.test(code) ? "text" : state.mode === "upload" ? "upload" : "bank")}
          />
        ) : null}
        {panel === "layers" ? (
          <LayersPanel
            hasDesign={hasDesign}
            hasText={hasText}
            designTitle={designTitle}
            text={state.text}
            onRemoveDesign={removeDesign}
            onRemoveText={() => update({ text: "" })}
          />
        ) : null}
        {panel === "info" ? <InfoPanel /> : null}
      </StudioSheet>
    </Screen>
  );
}

function panelTitle(panel: Panel, tk: (key: string) => string, sideLabel: string): string {
  const titles: Record<string, string> = {
    bank: tk("Design bank"),
    upload: tk("My own design"),
    ai: tk("AI design"),
    // B2C titles the text popover "Text on design" and the layers popover with the active side
    text: tk("Text on design"),
    product: tk("Product"),
    audit: tk("Design audit"),
    layers: `${tk("Layers")} — ${sideLabel}`,
    info: tk("Info"),
  };
  return panel ? (titles[panel] ?? "") : "";
}

const STEP_NUMBER = /^[0-9\u0660-\u0669\u06F0-\u06F9]+\s*·\s*/;
/** The step's name without its number: the same title the later phases show in their app bar. */
function stepName(title: string) {
  const name = title.replace(STEP_NUMBER, "").trim();
  return name || title;
}

/** The four steps of the order as numbered pills; the pill shows the number itself. */
function StepPills({ labels, current, culture }: { labels: string[]; current: number; culture: CultureCode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
      {labels.map((label, index) => {
        const active = index + 1 === current;
        return (
          <View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: active ? C.acc : C.border, backgroundColor: active ? ACCENT_SOFT : C.panel }}>
            <View style={{ width: 16, height: 16, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: active ? C.acc : C.panel2 }}>
              <Text style={{ color: active ? "#1c1917" : C.sub, fontSize: 10, fontWeight: "800" }}>{toLocaleDigits(index + 1, culture)}</Text>
            </View>
            <Text style={{ color: active ? C.acc : C.sub, fontSize: 11.5, fontWeight: "700" }}>{label}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

function Segment<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; text: string; glyph?: "portrait" | "landscape" }[]; value: T; onChange: (value: T) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Text style={{ color: C.sub, fontSize: 12, fontWeight: "700", minWidth: 72, flexShrink: 1 }}>{label}</Text>
      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", flexShrink: 0 }}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => onChange(option.value)} style={({ pressed }) => ({ paddingVertical: 7, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: active ? C.acc : C.border, backgroundColor: active ? ACCENT_SOFT : C.panel2, flexDirection: "row", alignItems: "center", gap: 7, opacity: pressed ? 0.75 : 1 })}>
              {option.glyph ? <OrientationGlyph shape={option.glyph} color={active ? C.acc : C.ink} /> : null}
              <Text style={{ color: active ? C.acc : C.ink, fontWeight: "700", fontSize: 12.5 }}>{option.text}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A small sheet outline: tall for portrait, wide for landscape. */
function OrientationGlyph({ shape, color }: { shape: "portrait" | "landscape"; color: string }) {
  return <View style={{ width: shape === "portrait" ? 9 : 13, height: shape === "portrait" ? 13 : 9, borderRadius: 2.5, borderWidth: 1.5, borderColor: color }} />;
}

/** One row of tools; it scrolls sideways when the labels are long or the phone is narrow. */
function ToolBar({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0, backgroundColor: C.panel, borderTopWidth: 1, borderTopColor: C.border }} contentContainerStyle={{ flexDirection: "row", gap: 2, paddingHorizontal: 8, paddingVertical: 2 }}>
      {children}
    </ScrollView>
  );
}

function ToolButton({ icon, label, active, onPress }: { icon: IconName; label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      onPress={onPress}
      style={({ pressed }) => ({ width: 76, alignItems: "center", gap: 2, paddingVertical: 4, borderRadius: 12, backgroundColor: active ? ACCENT_SOFT : pressed ? C.panel2 : "transparent" })}
    >
      <Ionicons name={icon} size={22} color={active ? C.acc : C.ink} />
      {/* Two lines of room keep every cell the same height in every language */}
      <View style={{ height: 26, justifyContent: "center" }}>
        <Text style={{ color: active ? C.acc : C.sub, fontSize: 10.5, fontWeight: active ? "700" : "600", textAlign: "center" }} numberOfLines={2}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

function Chip({ text }: { text: string }) {
  return (
    <View style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: C.panel2, borderWidth: 1, borderColor: C.border }}>
      <Text style={{ color: C.sub, fontSize: 11.5, fontWeight: "600" }}>{text}</Text>
    </View>
  );
}

/** State of the print check: not checked, passed, or with issues. Opens the audit panel. */
function AuditPill({ status, label, onPress }: { status: AuditStatus; label: string; onPress: () => void }) {
  const tone = status === "passed" ? C.ok : status === "failed" ? C.bad : C.sub;
  const background = status === "passed" ? "rgba(52,211,153,0.15)" : status === "failed" ? "rgba(248,113,113,0.16)" : C.panel2;
  const icon = status === "passed" ? "shield-checkmark" : status === "failed" ? "alert-circle" : "shield-outline";
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: background, borderWidth: 1, borderColor: status === "pending" ? C.border : "transparent", opacity: pressed ? 0.8 : 1 })}
    >
      <Ionicons name={icon} size={14} color={tone} />
      <Text style={{ color: tone, fontSize: 11.5, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}
