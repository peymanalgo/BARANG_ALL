import { Platform } from "react-native";
import { api, ApiError, currentBaseUrl } from "./http";
import { resolveMediaUrl, canvasSafeUrl, SERVER_CONFIG } from "../config/endpoints";
import { secureGet } from "../utils/storage";
import { forgetUpload, rememberUpload, uploadCacheKey, rememberedUpload } from "../utils/uploadCache";
import type { AuthorizedRequest } from "../utils/download";

// ───────────── Types (shapes returned by BARANG Core API, camelCase JSON) ─────────────

export interface AuthUser {
  id?: string;
  displayName?: string;
  username?: string;
}
export interface AuthResult {
  accessToken?: string;
  token?: string;
  expiresAtUtc?: string;
  user?: AuthUser;
}

export interface CatalogItem {
  id: string;
  code: string;
  title: string;
  description?: string;
  categoryCode?: string;
  categoryName?: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  fromPrice?: number;
  currencyCode?: string;
  artworkVersionId?: string;
}
export interface ConceptItem {
  id: string;
  title: string;
  code?: string;
  categoryName?: string;
  categoryCode?: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  score?: number;
}
export interface CategoryItem {
  code: string;
  displayName: string;
  count?: number;
}
export interface WizardVariant {
  id: string;
  productId?: string;
  sku?: string;
  displayName: string;
  sizeCode: string;
  colorCode: string;
  price?: number;
  stock?: number | null;
  imageUrl?: string | null;
}
export interface WizardProduct {
  id: string;
  name: string;
  code: string;
  salesPrice?: number;
  productTypeCode?: string;
  variants: WizardVariant[];
}
export interface WizardConfig {
  products: WizardProduct[];
  printSizes: { code: string; name: string; description?: string }[];
  packaging: { code: string; name: string; price?: number | null }[];
  colors: { code: string; name: string }[];
  shipping?: unknown;
  currencyCode?: string;
}
export interface AuditTextRect {
  cxPct: number;
  cyPct: number;
  wPct: number;
  hPct: number;
  hex: string;
}
export interface AuditRequest {
  printSizeCode: string;
  fabricHex: string;
  source: string;
  artworkId: string | null;
  designWidthPx: number | null;
  designHeightPx: number | null;
  culture: string;
  text?: AuditTextRect | null;
}
export interface AuditResult {
  code: string;
  title: string;
  message: string;
  passed: boolean;
  fixHint?: string;
}
export interface AuditResponse {
  passed: boolean;
  results: AuditResult[];
}

export interface SiteSettings {
  siteNameFa?: string;
  siteNameEn?: string;
  siteNameAr?: string;
  siteNameEs?: string;
  logoUrl?: string;
  faviconUrl?: string;
  sloganFa?: string;
  sloganEn?: string;
  sloganAr?: string;
  sloganEs?: string;
  contactEmail?: string;
  contactPhone?: string;
}
export interface SiteMenuItem {
  itemType: string;
  titleFa?: string;
  titleEn?: string;
  titleAr?: string;
  titleEs?: string;
  pageTitleFa?: string;
  pageTitleEn?: string;
  pageTitleAr?: string;
  pageTitleEs?: string;
  url?: string;
  pageSlug?: string;
  isPinned?: boolean;
}
export interface SiteFooterWidget {
  widgetType: string;
  columnIndex: number;
  titleFa?: string;
  titleEn?: string;
  titleAr?: string;
  titleEs?: string;
  text?: string;
  textFa?: string;
  textEn?: string;
  textAr?: string;
  textEs?: string;
  html?: string;
  imageUrl?: string;
  url?: string;
  pageSlug?: string;
}
export interface CmsPage {
  title: string;
  body: string;
  coverUrl?: string;
  seoDescription?: string;
  seoKeywords?: string;
}
export interface BlogPost {
  slug: string;
  /** Localized title and excerpt of the detail endpoint (`/public/site/blog/{slug}?culture=`) */
  title?: string;
  excerpt?: string;
  titleFa?: string;
  titleEn?: string;
  titleAr?: string;
  titleEs?: string;
  excerptFa?: string;
  excerptEn?: string;
  excerptAr?: string;
  excerptEs?: string;
  thumbnailUrl?: string;
  publishedAtUtc?: string;
  author?: string;
  category?: string;
  body?: string;
  seoDescription?: string;
  seoKeywords?: string;
}

export interface CustomerProfile {
  id: string;
  displayName?: string;
  customerCode?: string;
  version: number;
  primaryMobile?: string;
  primaryPhone?: string;
  primaryEmail?: string;
  individualProfile?: {
    firstName?: string;
    lastName?: string;
    nationalId?: string;
    fatherName?: string;
    birthDate?: string;
    genderCode?: string;
    placeOfIssue?: string;
    occupation?: string;
    version: number;
  };
}
export interface Address {
  id: string;
  addressTypeCode: string;
  title?: string;
  countryCode?: string;
  provinceCode?: string | null;
  cityCode?: string | null;
  district?: string;
  addressLine1: string;
  addressLine2?: string;
  postalCode?: string;
  recipientName?: string;
  recipientMobile?: string;
  recipientPhone?: string;
  isDefault?: boolean;
  isActive?: boolean;
  displayOrder?: number;
  version: number;
}
export interface AddressInput {
  addressTypeCode: string;
  title: string;
  countryCode: string;
  provinceCode?: string | null;
  cityCode?: string | null;
  district?: string;
  addressLine1: string;
  addressLine2?: string;
  postalCode?: string;
  recipientName?: string;
  recipientMobile?: string;
  recipientPhone?: string;
  isDefault: boolean;
  displayOrder: number;
  /** Row version; sent when an existing address is updated */
  version?: number;
}
export interface FavoriteItem {
  artworkId: string;
  title: string;
  thumbnailUrl?: string;
  createdAtUtc?: string;
}
export interface CustomDesignItem {
  id: string;
  title: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  createdAtUtc?: string;
}
export interface WalletTransaction {
  id: string;
  direction: string;
  amount: number;
  reasonCode: string;
  referenceNote?: string;
  createdAtUtc?: string;
}
export interface WalletSummary {
  balance: number;
  currencyCode?: string;
  transactions: WalletTransaction[];
}
export interface WalletTopUp {
  id: string;
  number?: string;
  amount: number;
  status: string;
  createdAtUtc?: string;
  version: number;
}
export interface FeedbackItem {
  id: string;
  feedbackTypeCode: string;
  subject: string;
  body: string;
  statusCode: string;
  createdAtUtc?: string;
}
export interface ReferralInfo {
  code: string;
  invitedCount: number;
  totalEarned: number;
}
export interface Invoice {
  invoiceNumber?: string;
  currencyCode?: string;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  finalTotal: number;
  items: { productName: string; variantSku: string; quantity: number; finalTotal: number }[];
}

export interface PrintOperation {
  id?: string;
  sequence?: number;
  printPositionCode: string;
  printMethodCode: string;
  width?: number;
  height?: number;
  artworkVersionId?: string | null;
  fileVersionId?: string | null;
  notes?: string;
  isActive?: boolean;
}
export interface OrderItem {
  id: string;
  lineNumber: number;
  quantity: number;
  notes?: string;
  isActive?: boolean;
  productVariantId?: string;
  productName?: string;
  variantSku?: string;
  snapshot?: {
    productName?: string;
    productCode?: string;
    variantDisplayName?: string;
    variantSku?: string;
    sizeCode?: string;
    colorCode?: string;
    uomCode?: string;
  };
  printOperations: PrintOperation[];
}
export interface OrderSummary {
  id: string;
  orderNumber?: string;
  status: string;
  orderDate?: string;
  createdAtUtc?: string;
}
export interface OrderDetail extends OrderSummary {
  version: number;
  requestedDeliveryDate?: string;
  submittedAtUtc?: string;
  customer?: { displayName?: string };
  shippingAddress?: {
    recipientName?: string;
    recipientMobile?: string;
    recipientPhone?: string;
    province?: string;
    city?: string;
    district?: string;
    addressLine1?: string;
    addressLine2?: string;
    postalCode?: string;
    title?: string;
  };
  items: OrderItem[];
}
export interface PricingPreview {
  rawProductTotal: number;
  printTotal: number;
  packagingTotal: number;
  shippingTotal: number;
  discountTotal: number;
  taxTotal: number;
  subtotal: number;
  finalTotal: number;
}
export interface TrackingInfo {
  shipments: {
    shipmentNumber?: string;
    carrierCode?: string;
    trackingCode?: string;
    status?: string;
    shippedAtUtc?: string;
    deliveredAtUtc?: string;
  }[];
  events: { type: string; occurredAtUtc: string }[];
}
export interface WalletPaymentStatus {
  orderNumber?: string;
  orderStatus?: string;
  currencyCode?: string;
  total: number;
  paid: number;
  remaining: number;
  walletBalance: number;
  fullyPaid: boolean;
}
export interface OrderDesignFile {
  sourceType: string;
  printPositionCode: string;
  orderItemId?: string;
  fileId: string;
  fileVersionId: string;
  fileName?: string;
  mediaType?: string;
}
export interface LookupOption {
  code: string;
  displayName: string;
}
export interface NotificationItem {
  id: string;
  templateCode: string;
  payload?: string | Record<string, unknown> | null;
  category?: string;
  status?: string;
  version: number;
  createdAtUtc?: string;
}
export interface UploadAsset {
  uri: string;
  name?: string;
  type?: string;
}

/** Resolves API-returned media URLs for display (same-origin media proxy on web, absolute elsewhere). */
export function mediaUrl(url?: string | null): string | null {
  return resolveMediaUrl(url, "");
}

function str(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}

// ───────────── Auth ─────────────
export const AuthApi = {
  otpRequest: (target: string) => api.post<{ sent: boolean; expiresInMinutes: number }>("/auth/otp/request", { target }),
  otpLogin: (target: string, code: string) => api.post<AuthResult>("/auth/otp/login", { target, code }),
  otpRegister: (input: { target: string; code: string; firstName: string; lastName: string; password?: string }) =>
    api.post<AuthResult>("/auth/otp/register", input),
  loginPassword: (target: string, password: string) => api.post<AuthResult>("/auth/login-password", { target, password }),
  me: () => api.get<AuthUser>("/auth/me"),
  logout: () => api.post<void>("/auth/logout", {}),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post<void>("/auth/change-password", { currentPassword, newPassword }),
};

// ───────────── Public catalog, wizard, audit ─────────────
export const CatalogApi = {
  list: (p: { page?: number; pageSize?: number; search?: string; categoryCode?: string; culture: string }) =>
    api.get<{ items: CatalogItem[]; total: number }>("/public/catalog", p),
  categories: (culture: string) => api.get<CategoryItem[]>("/public/catalog/categories", { culture }),
  conceptSearch: (q: string, culture: string, limit = 18) =>
    api.get<ConceptItem[]>("/public/catalog/concept-search", { q, limit, culture }),
  item: (id: string, culture: string) => api.get<CatalogItem>(`/public/catalog/${id}`, { culture }),
};

export const WizardApi = {
  config: (culture: string) => api.get<WizardConfig>("/public/wizard/config", { culture }),
  quote: (body: { productVariantId: string; printSizeCode?: string; printPosition?: string; packagingTypeCode?: string; quantity: number }) =>
    api.post<{ total: number }>("/public/wizard/quote", body),
  audit: (body: AuditRequest) => api.post<AuditResponse>("/public/design-audit/evaluate", body, { idempotent: true }),
};

// ───────────── Site / CMS / features ─────────────
export const SiteApi = {
  settings: () => api.get<SiteSettings>("/public/site/settings"),
  menu: (culture: string) => api.get<SiteMenuItem[]>("/public/site/menu", { culture }),
  footer: (culture: string) => api.get<SiteFooterWidget[]>("/public/site/footer", { culture }),
  page: (slug: string, culture: string) => api.get<CmsPage>(`/public/site/pages/${encodeURIComponent(slug)}`, { culture }),
  blog: (page: number, pageSize: number, culture: string) =>
    api.get<{ totalCount: number; items: BlogPost[] }>("/public/site/blog", { page, pageSize, culture }),
  blogPost: (slug: string, culture: string) => api.get<BlogPost>(`/public/site/blog/${encodeURIComponent(slug)}`, { culture }),
  features: () => api.get<{ featureCode: string; isEnabled: boolean }[]>("/public/features/store"),
  topUp: (token: string) => api.get<{ number: string; amount: number; currencyCode?: string; status: string }>(`/public/wallet/topups/${token}`),
  topUpMockCallback: (token: string, success: boolean, gatewayReference?: string) =>
    api.post<void>(`/public/wallet/topups/${token}/mock-callback`, { success, gatewayReference: gatewayReference ?? `MOCK-${Date.now()}` }),
};

// ───────────── Customers ─────────────
const customer = (id: string) => `/client/customers/${id}`;

export const CustomerApi = {
  byCode: (code: string) => api.get<CustomerProfile>(`/client/customers/by-code/${encodeURIComponent(code)}`),
  get: (id: string) => api.get<CustomerProfile>(customer(id)),
  register: (input: Record<string, unknown>) => api.post<{ id: string }>("/client/customers/register", input),
  update: (id: string, input: Record<string, unknown>) => api.put<void>(customer(id), input),
  addresses: (id: string) => api.get<Address[]>(`${customer(id)}/addresses`),
  addAddress: (id: string, input: AddressInput) => api.post<void | { id: string }>(`${customer(id)}/addresses`, input),
  updateAddress: (id: string, addressId: string, input: AddressInput) => api.put<void>(`${customer(id)}/addresses/${addressId}`, input),
  setDefaultAddress: (id: string, addressId: string, version: number) =>
    api.post<void>(`${customer(id)}/addresses/${addressId}/default`, { version }),
  removeAddress: (id: string, addressId: string, version: number) =>
    api.post<void>(`${customer(id)}/addresses/${addressId}/remove`, { version }),
  favorites: (id: string, culture: string) => api.get<FavoriteItem[]>(`${customer(id)}/favorites`, { culture }),
  addFavorite: (id: string, artworkId: string) => api.put<void>(`${customer(id)}/favorites/${artworkId}`, {}),
  removeFavorite: (id: string, artworkId: string) => api.del<void>(`${customer(id)}/favorites/${artworkId}`),
  wallet: (id: string) => api.get<WalletSummary>(`${customer(id)}/wallet`),
  topUps: (id: string, pageSize = 20) => api.get<WalletTopUp[]>(`${customer(id)}/wallet/topups`, { pageSize }),
  createTopUp: (id: string, amount: number) =>
    api.post<{ paymentToken: string }>(`${customer(id)}/wallet/topups`, { amount }, { idempotent: true }),
  cancelTopUp: (id: string, topUpId: string, version: number) =>
    api.post<void>(`${customer(id)}/wallet/topups/${topUpId}/cancel`, { version }),
  customDesigns: (id: string) => api.get<CustomDesignItem[]>(`${customer(id)}/custom-designs`),
  uploadCustomDesign: async (id: string, asset: UploadAsset, title: string) => {
    const form = await uploadForm(asset, title);
    return api.post<void>(`${customer(id)}/custom-designs`, form, { idempotent: true });
  },
  deleteCustomDesign: (id: string, designId: string) => api.del<void>(`${customer(id)}/custom-designs/${designId}`),
  feedback: (id: string) => api.get<FeedbackItem[]>(`${customer(id)}/feedback`),
  submitFeedback: (id: string, input: { feedbackTypeCode: string; subject: string; body: string }) =>
    api.post<void>(`${customer(id)}/feedback`, input),
  referral: (id: string) => api.get<ReferralInfo>(`${customer(id)}/referral`),
  attachReferral: (id: string, code: string) => api.post<void>(`${customer(id)}/referrals/attach`, { code }),
  invoice: (id: string, orderId: string) => api.get<Invoice>(`${customer(id)}/orders/${orderId}/invoice`),
};

// ───────────── Orders ─────────────
const order = (id: string) => `/client/orders/${id}`;

export const OrderApi = {
  list: (p: { customerId: string; status?: string; page?: number; pageSize?: number; search?: string }) =>
    api.get<{ totalCount: number; items: OrderSummary[] }>("/client/orders", p),
  get: (id: string) => api.get<OrderDetail>(order(id)),
  createDraft: (input: Record<string, unknown>, idempotencyKey: string) =>
    api.post<{ id: string }>("/client/orders/drafts", input, { headers: { "Idempotency-Key": idempotencyKey } }),
  addItem: (id: string, input: Record<string, unknown>, idempotencyKey: string) =>
    api.post<{ id: string }>(`${order(id)}/items`, input, { headers: { "Idempotency-Key": idempotencyKey } }),
  addPrintOperation: (id: string, itemId: string, input: Record<string, unknown>) =>
    api.post<void>(`${order(id)}/items/${itemId}/print-operations`, input),
  businessProfile: (id: string) => api.get<{ packagingTypeCode?: string }>(`${order(id)}/business-profile`),
  updateBusinessProfile: (id: string, input: Record<string, unknown>) => api.put<void>(`${order(id)}/business-profile`, input),
  pricingPreview: (id: string, version: number) => api.post<PricingPreview>(`${order(id)}/pricing/preview`, { version }),
  // B2C keys a payment by its order (wallet-{orderId} / gw-{orderId}), so Core treats a repeated "Pay" as the same payment
  checkoutWallet: (id: string, version: number) =>
    api.post<unknown>(`${order(id)}/checkout-wallet`, { version }, { headers: { "Idempotency-Key": `wallet-${id.replace(/-/g, "")}` } }),
  checkoutGatewayMock: (id: string, version: number) =>
    api.post<{ order?: { orderNumber?: string } }>(`${order(id)}/checkout-gateway-mock`, { version }, { headers: { "Idempotency-Key": `gw-${id.replace(/-/g, "")}` } }),
  cancel: (id: string, reasonCode: string, reasonText: string, version: number) =>
    api.post<void>(`${order(id)}/cancel`, { reasonCode, reasonText, version }),
  tracking: (id: string) => api.get<TrackingInfo>(`${order(id)}/tracking`),
  walletPayment: (id: string) => api.get<WalletPaymentStatus>(`${order(id)}/wallet-payment`),
  designs: (id: string) => api.get<OrderDesignFile[]>(`${order(id)}/designs`),

  /**
   * Core registers this route with a doubled segment (`/client/orders/orders/{id}/pay-with-wallet`);
   * the intended path returns 404. The intended path is tried first so the fallback stops being used
   * once Core is corrected.
   */
  payRemainingWithWallet: async (id: string, version: number) => {
    try {
      return await api.post<unknown>(`${order(id)}/pay-with-wallet`, { version }, { idempotent: true });
    } catch (err) {
      if (err instanceof Object && "status" in err && (err as ApiError).status === 404) {
        return api.post<unknown>(`/client/orders/orders/${id}/pay-with-wallet`, { version }, { idempotent: true });
      }
      throw err;
    }
  },
};

export const FileApi = {
  /** Content key of a file under which its uploaded version is remembered. */
  keyOf: (asset: UploadAsset) => uploadCacheKey(asset),
  /** A remembered version is dropped when Core reports it is no longer usable (order.invalid_file_version). */
  forget: (key: string | null) => forgetUpload(key),
  upload: async (asset: UploadAsset, title?: string, key?: string | null) => {
    // The same content is not sent twice: Core refuses it, and the stored version is used again
    const remembered = await rememberedUpload(key ?? (await uploadCacheKey(asset)));
    if (remembered) return { fileVersionId: remembered };
    const form = await uploadForm(asset, title);
    const result = await api.post<{ fileVersionId: string }>("/client/files/upload", form, { idempotent: true });
    await rememberUpload(key ?? (await uploadCacheKey(asset)), result?.fileVersionId ?? "");
    return result;
  },
};

// درخواست مرجوعی مشتری‌سو — سرور مالکیت سفارش، مهلت ۷ روزه از تحویل و سقف مقدار را کنترل می‌کند
export const ReturnRequestApi = {
  list: (orderId: string, customerId: string) =>
    api.get<
      { id: string; status: string; decisionReason?: string; productTitle?: string; quantity: number }[]
    >(`/client/orders/${orderId}/return-requests`, { customerId }),
  create: (
    orderId: string,
    body: { customerId: string; orderItemId: string; quantity: number; reasonCode: string; reasonText?: string },
  ) => api.post<{ id: string; status: string }>(`/client/orders/${orderId}/return-requests`, body),
};

export const LookupApi = {
  // Core only publishes public-safe branch fields to storefront clients (no notes/manager/email)
  branches: () =>
    api.get<{ id: string; code?: string; displayName?: string; city?: string; address?: string; phone?: string }[]>(
      "/client/branches",
    ),
  cancellationReasons: (culture: string) =>
    api.get<LookupOption[]>("/client/lookups/order.cancellation.reason/options", { culture }),
};

// ───────────── AI ─────────────
export interface AiReply {
  ok?: boolean;
  reply?: string;
  error?: string;
  notConfigured?: boolean;
  featureDisabled?: boolean;
  problem?: string;
  quotaUsed?: number;
  quotaLimit?: number;
}
export const AiApi = {
  assistant: (message: string, culture: string, resetConversation = false) =>
    api.post<AiReply>("/client/ai/assistant", { message, culture, resetConversation }),
  conversation: () =>
    api.get<{ history: { role: string; content: string; direction?: string }[]; quotaUsed: number; quotaLimit: number }>("/client/ai/conversation"),
  clearConversation: () => api.post<void>("/client/ai/conversation/clear", {}),
  design: (prompt: string, culture: string) =>
    api.post<{
      ok: boolean;
      quotaExceeded?: boolean;
      imageUrl?: string;
      quotaUsed?: number;
      quotaLimit?: number;
      remaining?: number;
      message?: string;
      error?: string;
    }>("/client/ai/design", { prompt, culture }),
  designQuota: () => api.get<{ quotaUsed: number; quotaLimit: number; remaining: number }>("/client/ai/design/quota"),
};

// ───────────── Notifications ─────────────
export const NotificationApi = {
  mine: (page = 1, pageSize = 12, unread?: boolean) =>
    api.get<{ total: number; items: NotificationItem[] }>("/notifications/mine", { page, pageSize, unread }),
  markRead: (id: string, version: number) => api.post<void>(`/notifications/${id}/read`, { version }),
  markAllRead: () => api.post<void>("/notifications/read-all", {}),
};

// ───────────── Helpers ─────────────

async function uploadForm(asset: UploadAsset, title?: string): Promise<FormData> {
  const name = asset.name || `upload-${Date.now()}.${(asset.type || "image/png").split("/")[1] || "png"}`;
  const type = asset.type || "image/png";
  const form = new FormData();
  // Remote sources (for example an AI-generated image) are read first so the same path works everywhere
  if (Platform.OS === "web" || /^https?:/i.test(asset.uri)) {
    const blob = await (await fetch(Platform.OS === "web" ? canvasSafeUrl(asset.uri) : asset.uri)).blob();
    form.append("file", blob, name);
  } else {
    form.append("file", { uri: asset.uri, name, type } as unknown as Blob);
  }
  if (title) form.append("title", title);
  return form;
}

/** URL and headers that carry the current session to an order design file (or its server-rendered shirt composite). */
export async function authorizedFileRequest(
  orderId: string,
  fileVersionId: string,
  options: { kind?: "thumb" | "full"; composite?: boolean } = {}
): Promise<AuthorizedRequest> {
  const kind = options.kind ?? "thumb";
  return {
    url: `${currentBaseUrl()}/api/v1/client/orders/${orderId}/designs/${fileVersionId}${options.composite ? "/composite" : ""}${kind === "thumb" ? "?kind=thumb" : ""}`,
    headers: { "X-Company-ID": SERVER_CONFIG.COMPANY_ID },
    authenticated: true,
  };
}

export { ApiError };
export { str };
