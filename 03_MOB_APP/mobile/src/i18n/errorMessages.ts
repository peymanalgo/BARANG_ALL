import type { CultureCode } from "./types";
import { translateInline } from "./translations";

/**
 * Maps every BARANG Core API problem code to an explicit, unambiguous user message in all 9 languages.
 * Rule: No vague or generic error message is allowed when a problem code or HTTP status is known.
 */
export function mapProblemCodeToMessage(
  code: string | undefined | null,
  status: number | undefined,
  culture: CultureCode,
  fallbackDetail?: string
): string {
  const t = (fa: string, en: string, ar?: string, es?: string) =>
    translateInline(culture, fa, en, ar, es);

  const normalized = (code || "").trim().toLowerCase();

  switch (normalized) {
    // Authentication & Security
    case "auth.user_not_found":
      return t(
        "حساب کاربری با این شماره موبایل یا ایمیل یافت نشد. لطفاً ابتدا ثبت‌نام کنید.",
        "No account was found with this mobile number or email. Please register first.",
        "لم يتم العثور على حساب بهذا الرقم أو البريد الإلكتروني. يرجى التسجيل أولاً.",
        "No se encontró ninguna cuenta con este móvil o correo. Regístrate primero."
      );
    case "auth.already_registered":
      return t(
        "این شماره موبایل یا ایمیل قبلاً ثبت‌نام شده است. از صفحه ورود اقدام کنید.",
        "This mobile number or email is already registered. Please sign in instead.",
        "هذا الرقم أو البريد مسجل بالفعل. يرجى تسجيل الدخول.",
        "Este móvil o correo ya está registrado. Inicia sesión."
      );
    case "auth.password_policy":
    case "security.password.invalid":
      return t(
        "رمز عبور باید حداقل ۹ کاراکتر شامل حروف بزرگ، حروف کوچک و عدد باشد.",
        "Password must be at least 9 characters and include uppercase, lowercase, and a digit.",
        "يجب أن تحتوي كلمة المرور على 9 أحرف على الأقل مع حرف كبير وصغير ورقم.",
        "La contraseña debe tener al menos 9 caracteres con mayúsculas, minúsculas y un número."
      );
    case "auth.invalid_credentials":
    case "invalid_credentials":
    case "security.login.invalid_credentials":
      return t(
        "شماره موبایل/ایمیل یا رمز عبور اشتباه است.",
        "The mobile/email or password you entered is incorrect.",
        "رقم الجوال أو البريد الإلكتروني أو كلمة المرور غير صحيحة.",
        "El móvil/correo o la contraseña son incorrectos."
      );
    case "auth.otp_invalid":
    case "otp_invalid":
      return t(
        "کد تأیید واردشده نامعتبر یا منقضی شده است.",
        "The verification code is invalid or has expired.",
        "رمز التحقق غير صالح أو منتهي الصلاحية.",
        "El código de verificación no es válido o ha expirado."
      );
    case "otp_request_failed":
      return t(
        "ارسال کد تأیید انجام نشد. لطفاً چند لحظه بعد دوباره تلاش کنید.",
        "Could not send the verification code. Please try again shortly.",
        "تعذر إرسال رمز التحقق. يرجى المحاولة بعد قليل.",
        "No se pudo enviar el código de verificación. Inténtalo de nuevo."
      );
    case "security.authentication.required":
      return t(
        "نشست شما منقضی شده است. لطفاً دوباره وارد حساب کاربری شوید.",
        "Your session has expired. Please sign in again.",
        "انتهت جلستك. يرجى تسجيل الدخول مرة أخرى.",
        "Tu sesión ha expirado. Inicia sesión de nuevo."
      );
    case "security.company_access.denied":
      return t(
        "دسترسی شما به این شرکت مجاز نیست.",
        "You do not have access to this company.",
        "ليس لديك صلاحية الوصول إلى هذه الشركة.",
        "No tienes acceso a esta empresa."
      );

    // Customer & Profile
    case "customer.duplicate_code":
      return t(
        "پروفایل مشتری برای این حساب کاربری قبلاً ایجاد شده است.",
        "A customer profile already exists for this account.",
        "ملف العميل موجود بالفعل لهذا الحساب.",
        "Ya existe un perfil de cliente para esta cuenta."
      );
    case "customer.duplicate_identifier":
      return t(
        "کد ملی، موبایل یا ایمیل واردشده قبلاً برای مشتری دیگری ثبت شده است.",
        "The national ID, mobile, or email is already registered to another customer.",
        "الرقم الوطني أو الجوال أو البريد مسجل لعميل آخر بالفعل.",
        "El documento, móvil o correo ya está registrado por otro cliente."
      );
    case "customer.invalid_email":
      return t("فرمت ایمیل واردشده معتبر نیست.", "The email address format is invalid.");
    case "customer.invalid_phone":
      return t("شماره تلفن ثابت واردشده معتبر نیست.", "The landline phone number is invalid.");
    case "customer.invalid_mobile":
      return t("شماره موبایل واردشده معتبر نیست (مثال: 09120000001).", "The mobile number is invalid.");
    case "customer.invalid_code":
      return t("کد مشتری نامعتبر است.", "The customer code is invalid.");
    case "customer.invalid_data":
    case "customer.invalid_profile":
      return t(
        "اطلاعات پروفایل ناقص یا نامعتبر است. تمام فیلدهای اجباری را بررسی کنید.",
        "Profile information is incomplete or invalid. Please check all required fields."
      );
    case "customer.not_found":
      return t(
        "پروفایل مشتری یافت نشد. لطفاً ابتدا پروفایل خود را تکمیل کنید.",
        "Customer profile not found. Please complete your profile first."
      );
    case "customer.version_conflict":
    case "core.database.concurrency_conflict":
    case "order.concurrency_conflict":
      return t(
        "این رکورد هم‌زمان در جای دیگری تغییر کرده است. صفحه را تازه‌سازی کنید و دوباره تلاش کنید.",
        "This record was updated concurrently elsewhere. Please refresh and try again."
      );

    // Wallet & Payment
    case "wallet.below_minimum":
      return t(
        "مبلغ شارژ کیف پول کمتر از حداقل مجاز (۱۰٬۰۰۰ تومان) است.",
        "Top-up amount is below the minimum allowed (10,000 Toman)."
      );
    case "wallet.invalid_amount":
      return t("مبلغ واردشده نامعتبر است.", "The entered amount is invalid.");
    case "wallet.insufficient_balance":
      return t(
        "موجودی کیف پول برای پرداخت کافی نیست. لطفاً ابتدا کیف پول را شارژ کنید.",
        "Insufficient wallet balance. Please top up your wallet first.",
        "رصيد المحفظة غير كافٍ. يرجى شحن المحفظة أولاً.",
        "Saldo insuficiente en la billetera. Recarga primero."
      );

    // Orders & Files
    case "order.invalid_transition":
      return t(
        "در وضعیت فعلی سفارش، انجام این عملیات ممکن نیست.",
        "This action is not allowed in the current order status."
      );
    case "order.not_draft":
      return t(
        "این سفارش دیگر در حالت پیش‌نویس نیست و قابل ویرایش نمی‌باشد.",
        "This order is no longer a draft and cannot be modified."
      );
    case "order.cancellation_reason_required":
      return t(
        "انتخاب دلیل لغو سفارش الزامی است.",
        "Please select a cancellation reason."
      );
    case "files.not_found":
      return t("فایل طرح مورد نظر در سرور یافت نشد.", "The requested design file was not found.");
    case "api.idempotency_key.required":
      return t(
        "کلید یکتای تراکنش ارسال نشد. لطفاً دوباره تلاش کنید.",
        "Transaction idempotency key was missing. Please retry."
      );

    // AI, Feature Flags, Validation & Gateway
    case "ai.access_denied":
      return t(
        "دسترسی شما به سرویس هوش مصنوعی فعال نیست یا سهمیه روزانه به پایان رسیده است.",
        "AI service access is denied or your daily quota has been reached."
      );
    case "feature.disabled":
    case "feature_disabled":
      return t(
        "این قابلیت در حال حاضر از سمت مدیریت فروشگاه غیرفعال است.",
        "This feature is currently disabled by store administration."
      );
    case "validation.failed":
      return t(
        "مقادیر واردشده با قوانین اعتبارسنجی مطابقت ندارد. فیلدها را بررسی کنید.",
        "The submitted values failed validation. Please review your input."
      );
    case "core.company_context.invalid":
    case "core.company_context.not_found":
      return t(
        "شناسه شرکت (X-Company-ID) در درخواست معتبر نیست.",
        "The company context header (X-Company-ID) is invalid or not found."
      );
    case "gateway.upstream_unreachable":
      return t(
        "ارتباط با سرور ERP پی‌رنگ (erp-barang.ir / 94.184.41.49) برقرار نشد. اینترنت یا تنظیمات سرور را بررسی کنید.",
        "Could not reach BARANG ERP server (erp-barang.ir / 94.184.41.49). Check network or server settings."
      );

    // ── every other Core problem code a customer can run into ──
    // Files
    case "file.empty":
      return t("فایل بارگذاری‌شده خالی است.", "The uploaded file is empty.", "الملف المرفوع فارغ.", "El archivo subido está vacío.");
    case "file.invalid":
    case "file.invalid_data":
      return t(
        "فایل بارگذاری‌شده تصویر معتبر نیست؛ از فایل PNG، JPG یا WEBP استفاده کنید.",
        "The uploaded file is not a valid image; use a PNG, JPG or WEBP file.",
        "الملف المرفوع ليس صورة صالحة؛ استخدم ملف PNG أو JPG أو WEBP.",
        "El archivo subido no es una imagen válida; usa un archivo PNG, JPG o WEBP."
      );
    case "file.unsupported_content":
      return t(
        "این نوع فایل پشتیبانی نمی‌شود؛ تصویر PNG، JPG یا WEBP بارگذاری کنید.",
        "This file type is not supported; upload a PNG, JPG or WEBP image.",
        "نوع الملف غير مدعوم؛ ارفع صورة PNG أو JPG أو WEBP.",
        "Este tipo de archivo no es compatible; sube una imagen PNG, JPG o WEBP."
      );
    case "file.too_large":
      return t("حجم فایل بیشتر از حد مجاز (۱۵ مگابایت) است.", "The file is larger than the 15 MB limit.", "حجم الملف أكبر من الحد المسموح (15 ميجابايت).", "El archivo supera el límite de 15 MB.");
    case "file.duplicate_content":
      return t(
        "این فایل دقیقاً قبلاً بارگذاری شده است؛ کمی تغییرش بدهید و دوباره بارگذاری کنید.",
        "This exact file was uploaded before; change it slightly and upload it again.",
        "هذا الملف رُفع نفسه من قبل؛ عدّله قليلًا وارفعه مرة أخرى.",
        "Este mismo archivo ya se subió antes; cámbialo un poco y súbelo de nuevo."
      );
    case "file.not_found":
      return t("فایل مورد نظر در سرور یافت نشد.", "The requested file was not found on the server.", "لم يتم العثور على الملف المطلوب على الخادم.", "El archivo solicitado no se encontró en el servidor.");
    case "file.archived":
      return t(
        "این فایل بایگانی شده و دیگر قابل استفاده نیست؛ دوباره بارگذاری کنید.",
        "This file is archived and can no longer be used; upload it again.",
        "هذا الملف مؤرشف ولم يعد صالحًا للاستخدام؛ ارفعه مرة أخرى.",
        "Este archivo está archivado y ya no se puede usar; súbelo de nuevo."
      );

    // Orders
    case "order.not_found":
      return t("سفارش پیدا نشد؛ ممکن است حذف شده باشد.", "The order was not found; it may have been removed.", "لم يتم العثور على الطلب؛ ربما حُذف.", "El pedido no se encontró; puede que se haya eliminado.");
    case "order.invalid_customer":
      return t("این سفارش متعلق به مشتری دیگری است.", "This order belongs to another customer.", "هذا الطلب يخص عميلًا آخر.", "Este pedido pertenece a otro cliente.");
    case "order.invalid_product":
    case "order.invalid_variant":
    case "inventory.variant_not_found":
      return t(
        "محصول یا سایز انتخاب‌شده دیگر موجود نیست؛ گزینه دیگری انتخاب کنید.",
        "The selected product or size is no longer available; choose another one.",
        "المنتج أو المقاس المختار لم يعد متاحًا؛ اختر غيره.",
        "El producto o la talla elegida ya no está disponible; elige otro."
      );
    case "order.invalid_print_method":
      return t(
        "اندازه چاپ انتخاب‌شده در دسترس نیست؛ اندازه دیگری انتخاب کنید.",
        "The selected print size is not available; choose another one.",
        "مقاس الطباعة المختار غير متاح؛ اختر مقاسًا آخر.",
        "El tamaño de impresión elegido no está disponible; elige otro."
      );
    case "order.invalid_artwork_version":
      return t("طرح انتخاب‌شده دیگر در دسترس نیست؛ دوباره انتخابش کنید.", "The selected design is no longer available; pick it again.", "التصميم المختار لم يعد متاحًا؛ اختره مرة أخرى.", "El diseño elegido ya no está disponible; vuelve a elegirlo.");
    case "order.invalid_file_version":
      return t(
        "فایل طرح بارگذاری‌شده روی سرور پیدا نشد؛ دوباره بارگذاری کنید.",
        "The uploaded design file was not found on the server; upload it again.",
        "لم يتم العثور على ملف التصميم المرفوع على الخادم؛ ارفعه مرة أخرى.",
        "El archivo de diseño subido no se encontró en el servidor; súbelo de nuevo."
      );
    case "order.invalid_shipping_address":
      return t(
        "نشانی تحویل کامل نیست؛ نشانی را بررسی کنید و دوباره تلاش کنید.",
        "The delivery address is incomplete; check the address and try again.",
        "عنوان التسليم غير مكتمل؛ تحقق من العنوان وحاول مجدداً.",
        "La dirección de entrega está incompleta; revísala y vuelve a intentarlo."
      );
    case "order.incomplete":
      return t(
        "سفارش کامل نیست: طرح، محصول، تعداد و نشانی تحویل را بررسی کنید.",
        "The order is incomplete: check the design, product, quantity and delivery address.",
        "الطلب غير مكتمل: تحقق من التصميم والمنتج والكمية وعنوان التسليم.",
        "El pedido está incompleto: revisa el diseño, el producto, la cantidad y la dirección de entrega."
      );
    case "order.item_required":
      return t("سفارش هنوز قلمی ندارد.", "The order has no items yet.", "لا يحتوي الطلب على أي صنف بعد.", "El pedido todavía no tiene artículos.");
    case "order.invalid_data":
      return t(
        "بخشی از اطلاعات سفارش معتبر نیست؛ آن را بررسی کنید و دوباره تلاش کنید.",
        "Some order information is invalid; review it and try again.",
        "بعض بيانات الطلب غير صالحة؛ راجعها وحاول مجدداً.",
        "Algunos datos del pedido no son válidos; revísalos y vuelve a intentarlo."
      );
    case "order.invalid_status_transition":
      return t(
        "در وضعیت فعلی سفارش، انجام این عملیات ممکن نیست.",
        "This action is not allowed in the current order status."
      );
    case "order.already_submitted":
      return t(
        "این سفارش قبلاً ثبت شده است؛ نمی‌توان دوباره پرداخت یا تغییرش داد.",
        "This order was already submitted; it cannot be paid or changed again.",
        "تم إرسال هذا الطلب من قبل؛ لا يمكن دفعه أو تغييره مرة أخرى.",
        "Este pedido ya fue enviado; no se puede pagar ni cambiar de nuevo."
      );
    case "order.cancel.escalation_required":
      return t(
        "این سفارش دیگر به‌صورت آنلاین قابل لغو نیست؛ با پشتیبانی تماس بگیرید.",
        "This order can no longer be cancelled online; please contact support.",
        "لم يعد هذا الطلب قابلًا للإلغاء عبر الإنترنت؛ تواصل مع الدعم.",
        "Este pedido ya no se puede cancelar en línea; contacta con el soporte."
      );
    case "inventory.insufficient_stock":
      return t(
        "تعداد درخواستی بیشتر از موجودی انبار است؛ تعداد را کم کنید.",
        "The requested quantity is more than the available stock; reduce the quantity.",
        "الكمية المطلوبة أكثر من المخزون المتاح؛ قلّل الكمية.",
        "La cantidad pedida supera las existencias disponibles; reduce la cantidad."
      );

    // Wallet
    case "wallet.customer_not_found":
      return t("پروفایل مشتری شما پیدا نشد؛ ابتدا پروفایل را تکمیل کنید.", "Your customer profile was not found; complete your profile first.", "لم يتم العثور على ملفك كعميل؛ أكمل ملفك أولاً.", "No se encontró tu perfil de cliente; completa tu perfil primero.");
    case "wallet.order_already_paid":
      return t("این سفارش قبلاً پرداخت شده است.", "This order is already paid.", "تم دفع هذا الطلب من قبل.", "Este pedido ya está pagado.");
    case "wallet.order_not_eligible":
      return t(
        "این سفارش در وضعیت فعلی از کیف پول قابل پرداخت نیست.",
        "This order cannot be paid from the wallet in its current status.",
        "لا يمكن دفع هذا الطلب من المحفظة في حالته الحالية.",
        "Este pedido no se puede pagar con billetera en su estado actual."
      );
    case "wallet.pricing_required":
      return t(
        "قیمت سفارش هنوز محاسبه نشده است؛ به مرحله پیش‌نمایش سفارش برگردید.",
        "The order price is not calculated yet; go back to the order review step.",
        "لم يُحسب سعر الطلب بعد؛ عد إلى خطوة مراجعة الطلب.",
        "El precio del pedido aún no se calculó; vuelve al paso de revisión del pedido."
      );
    case "wallet.concurrency":
      return t(
        "کیف پول هم‌زمان با درخواست دیگری استفاده شد؛ صفحه را تازه کنید و دوباره تلاش کنید.",
        "The wallet was used by another request at the same moment; refresh and try again.",
        "استُخدمت المحفظة في طلب آخر في اللحظة نفسها؛ حدّث الصفحة وحاول مجدداً.",
        "La billetera se usó en otra petición al mismo tiempo; actualiza y vuelve a intentarlo."
      );
    case "wallet.currency_mismatch":
      return t(
        "ارز کیف پول با ارز سفارش یکسان نیست؛ با پشتیبانی تماس بگیرید.",
        "The wallet currency does not match the order currency; please contact support.",
        "عملة المحفظة لا تطابق عملة الطلب؛ تواصل مع الدعم.",
        "La moneda de la billetera no coincide con la del pedido; contacta con el soporte."
      );
    case "wallet.topup_not_found":
      return t("درخواست شارژ پیدا نشد؛ ممکن است حذف شده باشد.", "The top-up request was not found; it may have been removed.", "لم يتم العثور على طلب الشحن؛ ربما حُذف.", "La solicitud de recarga no se encontró; puede que se haya eliminado.");
    case "wallet.topup_not_pending":
      return t("این درخواست شارژ قبلاً بسته شده و قابل تغییر نیست.", "This top-up request is already closed and cannot be changed.", "طلب الشحن هذا مغلق بالفعل ولا يمكن تغييره.", "Esta solicitud de recarga ya está cerrada y no se puede cambiar.");
    case "wallet.topup_already_processed":
      return t("این درخواست شارژ قبلاً پردازش شده است.", "This top-up request was already processed.", "تمت معالجة طلب الشحن هذا من قبل.", "Esta solicitud de recarga ya fue procesada.");

    // Customer records
    case "customer.invalid_reference":
      return t(
        "یکی از مقادیر انتخاب‌شده در فرم (مثلاً نوع نشانی) برای این شرکت تعریف نشده است؛ مقدار دیگری انتخاب کنید یا با پشتیبانی تماس بگیرید.",
        "A value chosen in the form (for example the address type) is not defined for this company; choose another value or contact support.",
        "إحدى القيم المختارة في النموذج (مثل نوع العنوان) غير معرّفة لهذه الشركة؛ اختر قيمة أخرى أو تواصل مع الدعم.",
        "Un valor del formulario (por ejemplo, el tipo de dirección) no está definido para esta empresa; elige otro valor o contacta con el soporte."
      );
    case "customer.address_not_found":
      return t("نشانی پیدا نشد؛ ممکن است حذف شده باشد.", "The address was not found; it may have been removed.", "لم يتم العثور على العنوان؛ ربما حُذف.", "La dirección no se encontró; puede que se haya eliminado.");
    case "customer.referenced":
      return t("این مورد در سفارش‌های موجود استفاده شده و قابل حذف نیست.", "This record is used by existing orders and cannot be removed.", "هذا السجل مستخدم في طلبات قائمة ولا يمكن حذفه.", "Este registro lo usan pedidos existentes y no se puede eliminar.");
    case "customer.type_immutable":
      return t("نوع مشتری قابل تغییر نیست.", "The customer type cannot be changed.", "لا يمكن تغيير نوع العميل.", "El tipo de cliente no se puede cambiar.");
    case "customer.primary_conflict":
      return t("مورد دیگری از همین نوع قبلاً به‌عنوان اصلی مشخص شده است.", "Another record of the same type is already marked as primary.", "سجل آخر من النوع نفسه معلّم كأساسي بالفعل.", "Otro registro del mismo tipo ya está marcado como principal.");
    case "customer.invalid_status":
      return t("وضعیت این مورد اجازهٔ این تغییر را نمی‌دهد.", "The status of this record does not allow this change.", "حالة هذا السجل لا تسمح به هذا التغيير.", "El estado de este registro no permite este cambio.");
    case "customer.invalid_pagination":
      return t("صفحهٔ درخواستی وجود ندارد.", "The requested page does not exist.", "الصفحة المطلوبة غير موجودة.", "La página solicitada no existe.");

    // Invitations
    case "referral.invalid_code":
    case "referral.code_not_found":
      return t("کد دعوت معتبر نیست.", "The invitation code is not valid.", "رمز الدعوة غير صالح.", "El código de invitación no es válido.");
    case "referral.already_referred":
      return t("برای این حساب قبلاً از یک کد دعوت استفاده شده است.", "An invitation code was already used for this account.", "استُخدم رمز دعوة لهذا الحساب من قبل.", "Ya se usó un código de invitación para esta cuenta.");
    case "referral.self_referral":
      return t("نمی‌توانید کد دعوت خودتان را وارد کنید.", "You cannot enter your own invitation code.", "لا يمكنك إدخال رمز الدعوة الخاص بك.", "No puedes introducir tu propio código de invitación.");
    case "referral.not_eligible":
      return t("این حساب امکان استفاده از کد دعوت را ندارد.", "This account cannot use an invitation code.", "لا يمكن لهذا الحساب استخدام رمز دعوة.", "Esta cuenta no puede usar un código de invitación.");

    // AI
    case "ai.settings_invalid":
    case "ai.settings_not_found":
      return t("سرویس هوش مصنوعی هنوز تنظیم نشده است؛ بعداً دوباره تلاش کنید.", "The AI service is not configured yet; please try again later.", "خدمة الذكاء الاصطناعي غير مهيأة بعد؛ حاول لاحقًا.", "El servicio de IA aún no está configurado; inténtalo más tarde.");
    case "ai.provider_error":
      return t("سرویس هوش مصنوعی پاسخ نداد؛ دوباره تلاش کنید.", "The AI service did not answer; please try again.", "لم يجب خدمة الذكاء الاصطناعي؛ حاول مرة أخرى.", "El servicio de IA no respondió; inténtalo de nuevo.");
    case "ai.design_quota_exceeded":
      return t("سهمیهٔ طراحی با هوش مصنوعی برای امروز تمام شده است.", "Today's AI design quota is used up.", "انتهت حصة تصميم الذكاء الاصطناعي لليوم.", "El cupo de diseño con IA de hoy se agotó.");

    // Account and server setup
    case "auth.otp_target_required":
      return t("ابتدا ایمیل یا شماره موبایل را وارد کنید.", "Enter your email or mobile number first.", "أدخل بريدك الإلكتروني أو رقم هاتفك أولاً.", "Introduce primero tu correo o número de móvil.");
    case "auth.public_company_missing":
      return t("فروشگاه روی سرور تنظیم نشده است؛ با پشتیبانی تماس بگیرید.", "The store is not configured on the server; please contact support.", "المتجر غير مهيأ على الخادم؛ تواصل مع الدعم.", "La tienda no está configurada en el servidor; contacta con el soporte.");
    case "wizard.company_not_configured":
      return t(
        "ویزارد چاپ هنوز روی سرور تنظیم نشده است؛ با پشتیبانی تماس بگیرید.",
        "The print wizard is not configured on the server yet; please contact support.",
        "معالج الطباعة غير مهيأ على الخادم بعد؛ تواصل مع الدعم.",
        "El asistente de impresión aún no está configurado en el servidor; contacta con el soporte."
      );
    case "pricing.tariff.missing":
      return t("برای این محصول هنوز قیمت تعریف نشده است؛ با پشتیبانی تماس بگیرید.", "No price is defined for this product yet; please contact support.", "لم يُحدد سعر لهذا المنتج بعد؛ تواصل مع الدعم.", "Todavía no hay un precio definido para este producto; contacta con el soporte.");
    case "pricing.currency_mismatch":
    case "finance.currency_mismatch":
      return t(
        "ارز سفارش با ارز تنظیم‌شده یکسان نیست؛ با پشتیبانی تماس بگیرید.",
        "The order currency does not match the configured currency; please contact support.",
        "عملة الطلب لا تطابق العملة المهيأة؛ تواصل مع الدعم.",
        "La moneda del pedido no coincide con la moneda configurada; contacta con el soporte."
      );
    case "pricing.concurrency_conflict":
      return t(
        "این رکورد هم‌زمان در جای دیگری تغییر کرده است. صفحه را تازه‌سازی کنید و دوباره تلاش کنید.",
        "This record was updated concurrently elsewhere. Please refresh and try again."
      );
    case "pricing.order.not_draft":
      return t(
        "این سفارش دیگر در حالت پیش‌نویس نیست و قابل ویرایش نمی‌باشد.",
        "This order is no longer a draft and cannot be modified."
      );
    case "core.database.unique_conflict":
      return t("این رکورد قبلاً ثبت شده است.", "This record already exists.", "هذا السجل موجود بالفعل.", "Este registro ya existe.");
  }

  // A known code that has no wording of its own still tells the customer exactly what the server said
  if (normalized) {
    return t(
      "سرور این درخواست را رد کرد (کد: {0}). دوباره تلاش کنید؛ اگر ادامه داشت با پشتیبانی تماس بگیرید و این کد را بگویید.",
      "The server rejected the request (code: {0}). Try again; if it continues, contact support with this code.",
      "رفض الخادم هذا الطلب (الرمز: {0}). حاول مرة أخرى؛ إذا تكرر تواصل مع الدعم واذكر هذا الرمز.",
      "El servidor rechazó la solicitud (código: {0}). Vuelve a intentarlo; si continúa, contacta con el soporte e indica este código."
    ).replace("{0}", normalized);
  }

  // Fallback by HTTP status (explicit, never vague)
  if (status === 400 || status === 422) {
    return t(
      "داده‌های ارسالی معتبر نیست؛ فرم را بررسی کنید و دوباره تلاش کنید.",
      "The sent data is invalid; check the form and try again.",
      "البيانات المرسلة غير صالحة؛ تحقق من النموذج وحاول مجدداً.",
      "Los datos enviados no son válidos; revisa el formulario y vuelve a intentarlo."
    );
  }
  if (status === 413) {
    return t("فایل بارگذاری‌شده بیشتر از حد مجاز سرور است.", "The uploaded file is larger than the server allows.", "الملف المرفوع أكبر مما يسمح به الخادم.", "El archivo subido supera lo que permite el servidor.");
  }
  if (status === 415) {
    return t("نوع فایل بارگذاری‌شده پشتیبانی نمی‌شود.", "The uploaded file type is not supported.", "نوع الملف المرفوع غير مدعوم.", "El tipo de archivo subido no es compatible.");
  }
  if (status === 408 || status === 504) {
    return t("سرور به‌موقع پاسخ نداد؛ دوباره تلاش کنید.", "The server took too long to answer; please try again.", "استغرق الخادم وقتًا طويلًا للإجابة؛ حاول مرة أخرى.", "El servidor tardó demasiado en responder; inténtalo de nuevo.");
  }
  if (status === 502) {
    return t("سرور در حال حاضر در دسترس نیست؛ چند لحظه بعد دوباره تلاش کنید.", "The server is not reachable at the moment; please try again shortly.", "الخادم غير متاح حاليًا؛ حاول بعد قليل.", "El servidor no está disponible en este momento; inténtalo de nuevo pronto.");
  }
  if (status === 401) {
    return t(
      "نشست کاربری منقضی شده است (کد ۴۰۱). لطفاً دوباره وارد شوید.",
      "Session expired (401). Please sign in again."
    );
  }
  if (status === 403) {
    return t(
      "شما مجوز انجام این عملیات را ندارید (کد ۴۰۳).",
      "You do not have permission to perform this action (403)."
    );
  }
  if (status === 404) {
    return t(
      "منبع یا سرویس درخواستی در سرور یافت نشد (کد ۴۰۴).",
      "The requested resource or API endpoint was not found on the server (404)."
    );
  }
  if (status === 409) {
    return t(
      "تداخل نسخه یا داده تکراری رخ داده است (کد ۴۰۹). صفحه را تازه‌سازی کنید.",
      "Data conflict or duplicate entry occurred (409). Please refresh."
    );
  }
  if (status === 429) {
    return t(
      "تعداد درخواست‌ها بیش از حد مجاز است (کد ۴۲۹). یک دقیقه صبر کرده و دوباره تلاش کنید.",
      "Too many requests (429). Please wait one minute and try again."
    );
  }
  if (status === 503) {
    return t(
      "سرویس موقتاً غیرفعال یا در حال نگهداری است (کد ۵۰۳).",
      "Service temporarily unavailable or disabled (503)."
    );
  }
  if (status && status >= 500) {
    return t(
      `خطای داخلی سرور رخ داد (کد ${status}). لطفاً دقایقی دیگر تلاش کنید.`,
      `Internal server error (${status}). Please try again later.`
    );
  }
  if (status === 0) {
    return t(
      "خطای اتصال به شبکه. لطفاً دسترسی به اینترنت یا سرور را بررسی کنید.",
      "Network connection error. Please check your internet or server reachability."
    );
  }

  if (fallbackDetail && fallbackDetail.trim()) {
    return fallbackDetail;
  }

  return t(
    "درخواست انجام نشد. لطفاً جزئیات فرم را بررسی و دوباره تلاش کنید.",
    "The request could not be completed. Please verify your inputs and retry."
  );
}
