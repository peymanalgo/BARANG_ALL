/**
 * Order creation of the design studio, ported step by step from B2C Pages/Order/Wizard.cshtml.cs
 * (OnPostCheckoutAsync and OnPostPayAsync). The server is the only place prices and rules are decided;
 * this module only performs the same sequence of Core calls.
 */
import { CatalogApi, CustomerApi, FileApi, LookupApi, OrderApi } from "../api";
import type { Address, AddressInput, PricingPreview, UploadAsset } from "../api";
import { ApiError } from "../api/http";
import { isInsufficientBalance } from "../ui/hooks";
import { randomIdempotencyKey } from "../utils/format";
import { printSizeCm, printSizeCodeOf, type PrintOrientation } from "./layout";

export interface StudioOrderState {
  mode: "bank" | "upload";
  design: { id: string; code: string | null; title: string } | null;
  font: string;
  textColor: string;
  textSize: number;
  productId: string | null;
  productVariantId: string | null;
  quantity: number;
  printSizeCode: string;
  printSizeName: string;
  /** "landscape" turns the print area (its sides are swapped on the print operation); anything else is portrait */
  printOrientation?: PrintOrientation;
  printPosition: "FRONT" | "BACK";
  shirtColorCode: string | null;
  shirtColorName: string | null;
  productName: string | null;
  packagingTypeCode: string | null;
  addressId: string | null;
  newAddress: { addressLine1: string; city: string; postalCode: string } | null;
  gift: { name: string; phone: string; address: string; message: string } | null;
}

export interface CheckoutContext {
  customerId: string;
  customerName: string;
  customerMobile: string;
  giftEnabled: boolean;
  /** Print file for the upload path, or the bank-design-plus-text composite */
  file: UploadAsset | null;
  /** Shirt mockup sent for the ERP workbench; optional */
  filePreview: UploadAsset | null;
}

/**
 * Core has a dedicated `Mobile` order source, so orders placed from the app are distinguishable
 * from web orders in the ERP.
 */
const ORDER_SOURCE = "Mobile";

export type CheckoutFailure = { ok: false; problem: string; error?: ApiError };
export type CheckoutSuccess = { ok: true; orderId: string; pricing: PricingPreview; designCode: string };

/**
 * Message for a checkout problem code. The four problems the B2C wizard names get their texts;
 * anything else is a Core problem, shown through its own code when one is known.
 */
export function checkoutProblemMessage(
  problem: string,
  error: ApiError | undefined,
  tk: (key: string) => string,
  mapError: (code?: string | null, status?: number, fallback?: string) => string
): string {
  switch (problem) {
    case "invalid":
      return tk("Order info is incomplete or invalid (e.g. missing address or print size).");
    case "unavailable":
      return tk("The service is temporarily unavailable; try again shortly.");
    case "file-required":
      return tk("Pick a design file first.");
    case "address-required":
      return tk("No delivery address selected; go back to the packaging step and pick one.");
    default:
      return error ? mapError(error.code, error.status, error.detail ?? undefined) : `${tk("Something went wrong; try again.")} (${problem})`;
  }
}

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const active = (address: Address) => address.isActive !== false;
const version = async (orderId: string): Promise<number> => {
  const order = await OrderApi.get(orderId);
  return typeof order?.version === "number" ? order.version : 0;
};
const abandon = async (orderId: string) => {
  try {
    await OrderApi.cancel(orderId, "customer-change", "ویزارد ناتمام", await version(orderId));
  } catch {
    // The empty draft stays behind and is cleaned up from the cart
  }
};
const fail = (problem: string, error: unknown): CheckoutFailure => ({ ok: false, problem, error: error as ApiError });

/** One wizard approval creates one Draft order line; it is paid in the payment phase or from the cart. */
export async function createWizardOrder(state: StudioOrderState, ctx: CheckoutContext): Promise<CheckoutSuccess | CheckoutFailure> {
  // Core takes the file as-is, exactly as the B2C wizard sends it
  let fileVersionId: string | null = null;
  let fileKey: string | null = null;
  if (ctx.file) {
    try {
      fileKey = await FileApi.keyOf(ctx.file);
      fileVersionId = (await FileApi.upload(ctx.file, undefined, fileKey))?.fileVersionId ?? null;
    } catch (error) {
      return fail("upload-failed", error);
    }
  }

  // A shirt mockup goes with the order so the ERP workbenches can show it; not attaching it is not fatal
  let mockupVersionId: string | null = null;
  if (ctx.filePreview) {
    try {
      mockupVersionId = (await FileApi.upload(ctx.filePreview))?.fileVersionId ?? null;
    } catch {
      mockupVersionId = null;
    }
  }

  // A bank design prints from its original file version; the server measures it for the audit
  let artworkVersionId: string | null = null;
  if (state.mode === "bank" && state.design) {
    try {
      artworkVersionId = (await CatalogApi.item(state.design.id, "fa"))?.artworkVersionId ?? null;
    } catch {
      artworkVersionId = null;
    }
  }

  // Recipient address: a saved one, or a new one registered for this order
  const customerId = ctx.customerId;
  let addresses: Address[] = [];
  try {
    addresses = (await CustomerApi.addresses(customerId)) ?? [];
  } catch (error) {
    return fail("address-failed", error);
  }
  let selected: Address | null = null;
  let isNew = false;
  if (state.newAddress) {
    const line = state.newAddress.addressLine1.trim();
    const city = state.newAddress.city.trim();
    isNew = true;
    const input: AddressInput = {
      addressTypeCode: "shipping",
      title: city || "نشانی ویزارد",
      countryCode: "IR",
      cityCode: null,
      addressLine1: city ? `${city}، ${line}` : line,
      postalCode: state.newAddress.postalCode.trim(),
      isDefault: false,
      displayOrder: 1,
      version: 0,
    };
    try {
      await CustomerApi.addAddress(customerId, input);
      addresses = (await CustomerApi.addresses(customerId)) ?? [];
    } catch (error) {
      return fail("address-failed", error);
    }
    selected = addresses.find((a) => active(a) && a.addressLine1.includes(line)) ?? null;
  } else {
    selected = addresses.find((a) => active(a) && a.id === state.addressId) ?? null;
    if (!selected) selected = addresses.find((a) => active(a) && a.isDefault) ?? null;
  }
  if (!selected && !isNew) return { ok: false, problem: "address-required" };

  const customerName = ctx.customerName || "مشتری";
  const baseCity = selected ? text(selected.cityCode) || null : state.newAddress?.city.trim() || null;
  const basePostal = selected ? text(selected.postalCode) || null : state.newAddress?.postalCode.trim() || null;
  const baseLine = selected ? text(selected.addressLine1) : state.newAddress?.addressLine1.trim() ?? "";
  const basePhone = selected ? text(selected.recipientMobile) : ctx.customerMobile;

  let shippingAddress: Record<string, unknown>;
  // Core's order address (AddressCommand) reads the recipient phone, province and city from these names;
  // B2C only sends recipientMobile/provinceCode/cityCode, which the order address silently ignores
  if (selected) {
    shippingAddress = {
      addressTypeCode: "shipping",
      title: text(selected.title),
      countryCode: text(selected.countryCode) || "IR",
      provinceCode: text(selected.provinceCode) || null,
      cityCode: text(selected.cityCode) || null,
      province: text(selected.provinceCode) || null,
      city: text(selected.cityCode) || null,
      district: text(selected.district),
      addressLine1: baseLine,
      addressLine2: text(selected.addressLine2) || null,
      postalCode: basePostal,
      recipientName: text(selected.recipientName) || customerName,
      recipientMobile: basePhone,
      recipientPhone: basePhone || text(selected.recipientPhone) || null,
      isDefault: false,
      displayOrder: 1,
      version: 0,
    };
  } else {
    shippingAddress = {
      addressTypeCode: "shipping",
      title: "نشانی ویزارد",
      countryCode: "IR",
      provinceCode: null,
      cityCode: baseCity,
      province: null,
      city: baseCity,
      district: null,
      addressLine1: baseLine,
      addressLine2: null,
      postalCode: basePostal,
      recipientName: customerName,
      recipientMobile: basePhone,
      recipientPhone: basePhone || null,
      isDefault: false,
      displayOrder: 1,
      version: 0,
    };
  }

  // Order notes follow the B2C format (" | " separated); the cart reads the item title from "طرح: "
  const notes: string[] = [];

  // A gift replaces the address with the recipient's and is recorded in the notes
  if (ctx.giftEnabled && state.gift && state.gift.name.trim()) {
    const giftAddress = state.gift.address.trim();
    shippingAddress = {
      addressTypeCode: "shipping",
      title: "هدیه",
      countryCode: "IR",
      provinceCode: null,
      cityCode: baseCity,
      province: null,
      city: baseCity,
      district: null,
      addressLine1: giftAddress || baseLine,
      addressLine2: null,
      postalCode: basePostal,
      recipientName: state.gift.name.trim(),
      recipientMobile: state.gift.phone.trim(),
      recipientPhone: state.gift.phone.trim() || null,
      isDefault: false,
      displayOrder: 1,
      version: 0,
    };
    notes.push(`ارسال برای دیگران: ${state.gift.name.trim()}`);
    if (state.gift.message.trim()) notes.push(`پیام کارت هدیه: ${state.gift.message.trim()}`);
  }
  // Design display title, never the technical ABFA-... code
  if (state.design?.title) notes.push(`طرح: ${state.design.title}`);
  if (state.shirtColorName) notes.push(`رنگ تیشرت: ${state.shirtColorName}`);
  if (mockupVersionId) notes.push(`mockup-fv:${mockupVersionId}`);
  notes.push(`mockup-pos:${state.printPosition}`);
  if (state.quantity !== 1) notes.push(`تعداد: ${state.quantity}`);
  const itemNotes = notes.join(" | ");

  // First branch is the sales branch; B2C sends Guid.Empty when the company has no branch
  const NO_BRANCH = "00000000-0000-0000-0000-000000000000";
  let branchId = NO_BRANCH;
  try {
    branchId = (await LookupApi.branches())?.[0]?.id || NO_BRANCH;
  } catch {
    branchId = NO_BRANCH;
  }

  // B2C: DateTimeOffset.UtcNow.ToString("yyyy-MM-dd")
  const today = new Date();
  const orderDate = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, "0")}-${String(today.getUTCDate()).padStart(2, "0")}`;
  // One key for the draft and its first item, so a retried request cannot create a second draft
  const idempotencyKey = randomIdempotencyKey("wizard");
  let orderId: string;
  try {
    const draft = await OrderApi.createDraft({ branchId, customerId, source: ORDER_SOURCE, orderDate, shippingAddress }, idempotencyKey);
    if (!draft?.id) throw new Error("Draft response had no id");
    orderId = draft.id;
  } catch (error) {
    return fail("draft-failed", error);
  }

  let itemId: string;
  try {
    const item = await OrderApi.addItem(
      orderId,
      { productId: state.productId, productVariantId: state.productVariantId, quantity: state.quantity, notes: itemNotes, version: await version(orderId) },
      idempotencyKey
    );
    if (!item?.id) throw new Error("Item response had no id");
    itemId = item.id;
  } catch (error) {
    await abandon(orderId);
    return fail("item-failed", error);
  }

  const code = printSizeCodeOf(state.printSizeCode) ?? "A4";
  const landscape = state.printOrientation === "landscape";
  const size = printSizeCm(code, landscape ? "landscape" : "portrait");
  const printOperation = {
    sequence: 1,
    printPositionCode: state.printPosition,
    // B2C records the print size in printMethodCode
    printMethodCode: code,
    width: size.width,
    height: size.height,
    artworkVersionId,
    fileVersionId,
    notes: `اندازه چاپ ${code}${landscape ? " (افقی)" : ""} · ${state.printSizeName}`,
  };
  try {
    await OrderApi.addPrintOperation(orderId, itemId, { ...printOperation, version: await version(orderId) });
  } catch (error) {
    const code = (error as { code?: string | null } | null)?.code;
    // A reused file version may have been archived meanwhile: it is forgotten, so the next attempt uploads again
    if (code === "order.invalid_file_version") await FileApi.forget(fileKey);
    // Core may accept only its own print-method codes there (order.invalid_print_method). The size is
    // recorded anyway through width, height and the notes, so the operation is sent once more without the code.
    if (code !== "order.invalid_print_method") {
      await abandon(orderId);
      return fail("print-failed", error);
    }
    try {
      await OrderApi.addPrintOperation(orderId, itemId, { ...printOperation, printMethodCode: null, version: await version(orderId) });
    } catch (retryError) {
      await abandon(orderId);
      return fail("print-failed", retryError);
    }
  }

  try {
    await OrderApi.updateBusinessProfile(orderId, {
      shippingMethodCode: null,
      packagingTypeCode: state.packagingTypeCode || null,
      includeInvoiceInPackage: false,
      orderTypeCode: null,
      notes: itemNotes,
      version: await version(orderId),
    });
  } catch {
    // Business profile is supplementary; the pricing preview below still validates the order
  }

  try {
    const pricing = await OrderApi.pricingPreview(orderId, await version(orderId));
    return { ok: true, orderId, pricing, designCode: state.design?.code ?? "" };
  } catch (error) {
    await abandon(orderId);
    return fail("pricing-failed", error);
  }
}

export type PayMethod = "wallet" | "gateway";

/**
 * Pays one Draft order. Like B2C OnPostPayAsync, a wallet payment with an insufficient balance is completed
 * through the gateway instead; that relies on the sandbox gateway, which accepts every payment.
 */
export async function payOrder(
  orderId: string,
  method: PayMethod
): Promise<{ ok: true; paidWith: PayMethod; orderNumber: string | null } | { ok: false; error: ApiError }> {
  try {
    if (method === "wallet") {
      try {
        await OrderApi.checkoutWallet(orderId, await version(orderId));
        return { ok: true, paidWith: "wallet", orderNumber: (await OrderApi.get(orderId)).orderNumber ?? null };
      } catch (error) {
        if (!isInsufficientBalance(error)) throw error;
      }
    }
    const result = await OrderApi.checkoutGatewayMock(orderId, await version(orderId));
    return { ok: true, paidWith: "gateway", orderNumber: result?.order?.orderNumber ?? (await OrderApi.get(orderId)).orderNumber ?? null };
  } catch (error) {
    return { ok: false, error: error as ApiError };
  }
}
