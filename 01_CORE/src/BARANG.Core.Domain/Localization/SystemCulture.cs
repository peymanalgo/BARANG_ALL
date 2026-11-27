namespace BARANG.Core.Domain.Localization;

// رجیستری زبان‌های سیستم — هر زبان یک سطر؛ فعال/پیش‌فرض از همین‌جا مدیریت می‌شود
public sealed class SystemCulture
{
    public Guid Id { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string NativeName { get; private set; } = string.Empty;
    public bool IsRtl { get; private set; }
    public bool IsEnabled { get; private set; }
    public bool IsDefault { get; private set; }
    public int DisplayOrder { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    private SystemCulture() { }
    public static SystemCulture Create(string code, string nativeName, bool isRtl, bool isEnabled, bool isDefault, int displayOrder, DateTimeOffset now)
    {
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(nativeName)) throw new ArgumentException("culture code/name required");
        return new SystemCulture { Id = Guid.NewGuid(), Code = code.Trim().ToLowerInvariant(), NativeName = nativeName.Trim(), IsRtl = isRtl, IsEnabled = isEnabled, IsDefault = isDefault, DisplayOrder = displayOrder, CreatedAtUtc = now, UpdatedAtUtc = now };
    }
    public void SetEnabled(bool enabled, DateTimeOffset now) { IsEnabled = enabled; UpdatedAtUtc = now; }
    public void SetDefault(DateTimeOffset now) { IsDefault = true; IsEnabled = true; UpdatedAtUtc = now; }
    public void ClearDefault(DateTimeOffset now) { IsDefault = false; UpdatedAtUtc = now; }
}
