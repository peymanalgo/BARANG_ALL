using System.Globalization;
using System.Text.Json;
using BARANG.B2C.Web.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using System.Text.RegularExpressions;

namespace BARANG.B2C.Web.Pages.Account;

// Mandatory second step of self registration: after OTP sign-up the visitor
// must complete the full individual profile (national id, father name,
// birth date, gender, certificate number, place of issue, occupation,
// landline, email) before using the store. Everything is written to the Core
// database in one call via POST /client/customers/register.
[Authorize(Policy = "LoggedIn")]
public sealed class CompleteProfileModel(CoreApiClient core, CustomerContext customers) : PageModel
{
    private static readonly Regex NationalIdPattern = new(@"^\d{10}$", RegexOptions.Compiled);
    private static readonly Regex EmailPattern = new(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", RegexOptions.Compiled);

    [BindProperty] public string FirstName { get; set; } = "";
    [BindProperty] public string LastName { get; set; } = "";
    [BindProperty] public string Mobile { get; set; } = "";
    [BindProperty] public string NationalId { get; set; } = "";
    [BindProperty] public string FatherName { get; set; } = "";
    [BindProperty] public string BirthDate { get; set; } = "";
    [BindProperty] public string Gender { get; set; } = "";
    [BindProperty] public string PlaceOfIssue { get; set; } = "";
    [BindProperty] public string Occupation { get; set; } = "";
    [BindProperty] public string Phone { get; set; } = "";
    [BindProperty] public string Email { get; set; } = "";

    public string? Error { get; private set; }
    [BindProperty(SupportsGet = true)] public string? ReturnUrl { get; set; }
    public bool Saved { get; private set; }
    public bool IsJalali { get; private set; }
    public string? BirthPlaceholder { get; private set; }

    public async Task<IActionResult> OnGetAsync()
    {
        IsJalali = AppDate.IsJalali(AppDate.Culture());
        BirthPlaceholder = IsJalali ? "1370/05/12" : "1991/08/03";
        if (await customers.CurrentAsync() is not null) return RedirectToPage("/Account/Index");
        string displayName = User.Identity?.Name ?? "";
        string[] parts = displayName.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length > 0 && string.IsNullOrWhiteSpace(FirstName)) FirstName = parts[0];
        if (parts.Length > 1 && string.IsNullOrWhiteSpace(LastName)) LastName = string.Join(' ', parts[1..]);
        string? username = User.FindFirst("barang:username")?.Value;
        if (!string.IsNullOrWhiteSpace(username) && Regex.IsMatch(username, @"^0\d{10}$")) Mobile = username;
        return Page();
    }

    public async Task<IActionResult> OnPostAsync()
    {
        IsJalali = AppDate.IsJalali(AppDate.Culture());
        BirthPlaceholder = IsJalali ? "1370/05/12" : "1991/08/03";
        string culture = AppDate.Culture();
        if (new[] { FirstName, LastName, Mobile, NationalId, FatherName, BirthDate, Gender, PlaceOfIssue, Occupation }.Any(string.IsNullOrWhiteSpace)
            || !EmailPattern.IsMatch(Email.Trim()))
        {
            Error = culture switch
            {
                "en" => "Please fill all the fields below (with a valid email).",
                "ar" => "يرجى إدخال جميع الحقول (مع بريد إلكتروني صحيح).", "es" => "Rellena todos los campos (con un correo válido).",
                _ => "لطفاً همه فیلدها را (با ایمیل معتبر) کامل کنید."
            };
            return Page();
        }
        string mobile = NormalizeDigits(Mobile).Trim();
        if (!Regex.IsMatch(mobile, @"^0\d{10}$"))
        {
            Error = culture switch { "en" => "Enter an 11-digit mobile number (e.g. 09121234567).", "ar" => "أدخل رقم هاتف مكونًا من 11 رقمًا.", "es" => "Introduce un número de móvil de 11 dígitos (p. ej. 09121234567).", _ => "شماره موبایل ۱۱ رقمی وارد کنید." };
            return Page();
        }
        if (!NationalIdPattern.IsMatch(NormalizeDigits(NationalId).Trim()))
        {
            Error = culture switch { "en" => "National id must be exactly 10 digits.", "ar" => "الرقم الوطني يجب أن يكون 10 أرقام.", "es" => "El código nacional debe tener exactamente 10 dígitos.", _ => "کد ملی باید ۱۰ رقم باشد." };
            return Page();
        }
        DateOnly? birth = ParseDate(BirthDate.Trim(), IsJalali);
        if (birth is null || birth.Value > DateOnly.FromDateTime(DateTime.UtcNow))
        {
            Error = culture switch { "en" => "Enter a valid birth date.", "ar" => "أدخل تاريخ ميلاد صحيحًا.", "es" => "Introduce una fecha de nacimiento válida.", _ => "تاریخ تولد معتبر وارد کنید." };
            return Page();
        }
        string first = FirstName.Trim(), last = LastName.Trim();
        string username = User.FindFirst("barang:username")?.Value ?? mobile;
        (bool ok, JsonElement? value, string? problem) = await core.PostRawWithBodyAsync("api/v1/client/customers/register", new
        {
            customerCode = username,
            customerType = "Individual",
            firstName = first,
            lastName = last,
            displayName = $"{first} {last}".Trim(),
            primaryMobile = mobile,
            primaryPhone = string.IsNullOrWhiteSpace(Phone) ? null : NormalizeDigits(Phone).Trim(),
            primaryEmail = string.IsNullOrWhiteSpace(Email) ? null : Email.Trim(),
            nationalId = NormalizeDigits(NationalId).Trim(),
            fatherName = FatherName.Trim(),
            birthDate = birth.Value.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            genderCode = Gender,
            placeOfIssue = PlaceOfIssue.Trim(),
            occupation = Occupation.Trim()
        });
        if (!ok)
        {
            // پیام باید دقیقاً بگوید چه موردی ایراد دارد — نگاشت کدهای واقعی Core
            Error = problem switch
            {
                "customer.duplicate_code" => Msg(culture,
                    "برای این حساب قبلاً پروفایل ساخته شده است. وارد حساب شوید؛ اگر مشکل داشتید با پشتیبانی تماس بگیرید.",
                    "A profile for this account already exists. Sign in instead; contact support if it persists.",
                    "يوجد ملف لهذا الحساب بالفعل. سجّل الدخول أو تواصل مع الدعم.",
                    "Ya existe un perfil para esta cuenta. Inicia sesión; si persiste, contacta a soporte."),
                "customer.duplicate_identifier" => Msg(culture,
                    "این کد ملی قبلاً برای مشتری دیگری ثبت شده است. کد ملی را بررسی کنید یا با پشتیبانی تماس بگیرید.",
                    "This national id is already registered to another customer. Check the id or contact support.",
                    "هذا الرقم الوطني مسجل لعميل آخر. تحقق منه أو تواصل مع الدعم.",
                    "Este código nacional ya está registrado por otro cliente. Verifícalo o contacta a soporte."),
                "customer.invalid_email" => Msg(culture,
                    "ایمیل واردشده معتبر نیست؛ آن را اصلاح کنید.",
                    "The email address is not valid; please fix it.",
                    "البريد الإلكتروني غير صالح؛ صحّحه.",
                    "El correo electrónico no es válido; corrígelo."),
                "customer.invalid_phone" => Msg(culture,
                    "شماره تلفن ثابت معتبر نیست (مثال صحیح: 02112345678).",
                    "The landline number is not valid (e.g. 02112345678).",
                    "رقم الهاتف الثابت غير صالح (مثال: 02112345678).",
                    "El teléfono fijo no es válido (p. ej. 02112345678)."),
                "customer.invalid_code" => Msg(culture,
                    "شماره موبایل حساب معتبر نیست.",
                    "The account mobile number is not valid.",
                    "رقم الهاتف للحساب غير صالح.",
                    "El número de móvil de la cuenta no es válido."),
                "customer.invalid_data" or "customer.invalid_profile" => Msg(culture,
                    "یکی از مقادیر (نام، کد ملی، تاریخ تولد یا جنسیت) معتبر نیست؛ فیلدها را دوباره بررسی کنید.",
                    "One of the values (name, national id, birth date or gender) is invalid; review the fields.",
                    "أحد القيم (الاسم، الرقم الوطني، تاريخ الميلاد أو الجنس) غير صالح؛ راجع الحقول.",
                    "Alguno de los valores (nombre, código nacional, fecha o género) no es válido; revisa los campos."),
                _ => Msg(culture,
                    $"ذخیره پروفایل ناموفق بود (کد خطا: {problem ?? "نامشخص"}). مقادیر را بررسی و دوباره تلاش کنید.",
                    $"Saving the profile failed (code: {problem ?? "unknown"}). Review the values and retry.",
                    $"فشل حفظ الملف (الرمز: {problem ?? "غير معروف"}). راجع القيم وأعد المحاولة.",
                    $"Error al guardar el perfil (código: {problem ?? "desconocido"}). Revisa los valores e inténtalo de nuevo."),
            };
            return Page();
        }
        if (value is JsonElement created && created.TryGetProperty("id", out JsonElement id))
        {
            string? refCode = Request.Cookies["barang.ref"];
            if (!string.IsNullOrWhiteSpace(refCode))
            {
                await core.PostRawAsync($"api/v1/client/customers/{id.GetString()}/referrals/attach", new { code = refCode.Trim() });
                Response.Cookies.Delete("barang.ref");
            }
        }
        // پس از تکمیل اطلاعات، ادامه همان مسیری که کاربر در آن بود
        return LocalRedirect(SafeReturnUrl() ?? "/account");
    }

    private string? SafeReturnUrl() => Url.IsLocalUrl(ReturnUrl) ? ReturnUrl : null;

    // پیام چهارزبانه برای نگاشت کدهای خطا
    private static string Msg(string culture, string fa, string en, string ar, string es) => culture switch
    {
        "en" => en, "ar" => ar, "es" => es, _ => fa
    };

    // Accepts Jalali (fa) or Gregorian (en/ar) input in yyyy/MM/dd shape and
    // converts the Jalali one via the Persian calendar. Canonical values from
    // the date picker (yyyy-MM-dd, Gregorian) are recognized in every culture.
    private static DateOnly? ParseDate(string input, bool jalali)
    {
        string normalized = NormalizeDigits(input).Replace('-', '/');
        string[] parts = normalized.Split('/');
        if (parts.Length != 3) return null;
        if (!int.TryParse(parts[0], out int y) || !int.TryParse(parts[1], out int m) || !int.TryParse(parts[2], out int d)) return null;
        try
        {
            if (jalali)
            {
                if (y > 1600) return new DateOnly(y, m, d); // مقدار استاندارد تقویم همیشه میلادی است
                PersianCalendar pc = new();
                DateTime gregorian = pc.ToDateTime(y, m, d, 0, 0, 0, 0);
                return new DateOnly(gregorian.Year, gregorian.Month, gregorian.Day);
            }
            return new DateOnly(y, m, d);
        }
        catch (ArgumentOutOfRangeException) { return null; }
    }

    private static string NormalizeDigits(string value)
    {
        System.Text.StringBuilder sb = new(value.Length);
        foreach (char ch in value)
        {
            sb.Append(ch switch
            {
                >= '۰' and <= '۹' => (char)('0' + (ch - '۰')),
                >= '٠' and <= '٩' => (char)('0' + (ch - '٠')),
                _ => ch
            });
        }
        return sb.ToString();
    }
}
