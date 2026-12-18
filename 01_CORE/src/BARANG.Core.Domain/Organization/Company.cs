using BARANG.Core.Domain.Common;

namespace BARANG.Core.Domain.Organization;

public sealed class Company
{
    private Company() { }

    public Guid Id { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string DisplayName { get; private set; } = string.Empty;
    public string? PrimaryPhone { get; private set; }
    public string? PrimaryEmail { get; private set; }
    public string? Website { get; private set; }
    public string? AddressLine { get; private set; }
    public string? City { get; private set; }
    public string? EconomicCode { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public long Version { get; private set; }

    public static Result<Company> Create(Guid id, string code, string displayName, DateTimeOffset utcNow, string? phone = null, string? email = null, string? website = null, string? addressLine = null, string? city = null, string? economicCode = null)
    {
        string? normalizedCode = OrganizationText.NormalizeCode(code);
        if (id == Guid.Empty || normalizedCode is null)
        {
            return Result.Failure<Company>(OrganizationErrors.InvalidCode);
        }

        string? normalizedName = OrganizationText.NormalizeName(displayName);
        if (normalizedName is null)
        {
            return Result.Failure<Company>(OrganizationErrors.InvalidName);
        }

        return Result.Success(new Company
        {
            Id = id, Code = normalizedCode, DisplayName = normalizedName, IsActive = true,
            CreatedAtUtc = utcNow, UpdatedAtUtc = utcNow, Version = 1
        });
    }

    public Result UpdateProfile(string displayName, DateTimeOffset utcNow, string? phone = null, string? email = null, string? website = null, string? addressLine = null, string? city = null, string? economicCode = null)
    {
        string? normalizedName = OrganizationText.NormalizeName(displayName);
        if (normalizedName is null) return Result.Failure(OrganizationErrors.InvalidName);
        DisplayName = normalizedName;
        PrimaryPhone = OrganizationText.NormalizeOptional(phone);
        PrimaryEmail = OrganizationText.NormalizeOptional(email);
        Website = OrganizationText.NormalizeOptional(website);
        AddressLine = OrganizationText.NormalizeOptional(addressLine);
        City = OrganizationText.NormalizeOptional(city);
        EconomicCode = OrganizationText.NormalizeOptional(economicCode);
        Touch(utcNow);
        return Result.Success();
    }

    public void Activate(DateTimeOffset utcNow) { if (!IsActive) { IsActive = true; Touch(utcNow); } }
    public void Deactivate(DateTimeOffset utcNow) { if (IsActive) { IsActive = false; Touch(utcNow); } }
    private void Touch(DateTimeOffset utcNow) { UpdatedAtUtc = utcNow; Version++; }
}
