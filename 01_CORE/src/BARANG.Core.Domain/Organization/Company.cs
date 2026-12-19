using BARANG.Core.Domain.Common;

namespace BARANG.Core.Domain.Organization;

public sealed class Company
{
    private Company() { }

    public Guid Id { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string LegalName { get; private set; } = string.Empty;
    public string DisplayName { get; private set; } = string.Empty;
    public string? NationalId { get; private set; }
    public string? RegistrationNumber { get; private set; }
    public string? EconomicCode { get; private set; }
    public string? TaxId { get; private set; }
    public string? Phone { get; private set; }
    public string? Mobile { get; private set; }
    public string? Email { get; private set; }
    public string? Website { get; private set; }
    public string? CountryCode { get; private set; }
    public string? Province { get; private set; }
    public string? City { get; private set; }
    public string? Address { get; private set; }
    public string? PostalCode { get; private set; }
    public string? DefaultCurrencyCode { get; private set; }
    public string? Notes { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public long Version { get; private set; }

    public static Result<Company> Create(Guid id, string code, string displayName, DateTimeOffset utcNow, string? legalName = null, string? nationalId = null, string? registrationNumber = null, string? economicCode = null, string? taxId = null, string? phone = null, string? mobile = null, string? email = null, string? website = null, string? countryCode = null, string? province = null, string? city = null, string? address = null, string? postalCode = null, string? defaultCurrencyCode = null, string? notes = null)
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
            Id = id,
            Code = normalizedCode,
            LegalName = OrganizationText.NormalizeOptional(legalName) ?? normalizedName,
            DisplayName = normalizedName,
            NationalId = OrganizationText.NormalizeOptional(nationalId),
            RegistrationNumber = OrganizationText.NormalizeOptional(registrationNumber),
            EconomicCode = OrganizationText.NormalizeOptional(economicCode),
            TaxId = OrganizationText.NormalizeOptional(taxId),
            Phone = OrganizationText.NormalizeOptional(phone),
            Mobile = OrganizationText.NormalizeOptional(mobile),
            Email = OrganizationText.NormalizeOptional(email),
            Website = OrganizationText.NormalizeOptional(website),
            CountryCode = OrganizationText.NormalizeOptional(countryCode),
            Province = OrganizationText.NormalizeOptional(province),
            City = OrganizationText.NormalizeOptional(city),
            Address = OrganizationText.NormalizeOptional(address),
            PostalCode = OrganizationText.NormalizeOptional(postalCode),
            DefaultCurrencyCode = OrganizationText.NormalizeOptional(defaultCurrencyCode),
            Notes = OrganizationText.NormalizeOptional(notes),
            IsActive = true,
            CreatedAtUtc = utcNow,
            UpdatedAtUtc = utcNow,
            Version = 1
        });
    }

    public Result UpdateProfile(string displayName, DateTimeOffset utcNow, string? legalName = null, string? nationalId = null, string? registrationNumber = null, string? economicCode = null, string? taxId = null, string? phone = null, string? mobile = null, string? email = null, string? website = null, string? countryCode = null, string? province = null, string? city = null, string? address = null, string? postalCode = null, string? defaultCurrencyCode = null, string? notes = null)
    {
        string? normalizedName = OrganizationText.NormalizeName(displayName);
        if (normalizedName is null) return Result.Failure(OrganizationErrors.InvalidName);
        DisplayName = normalizedName;
        if (legalName is not null) LegalName = OrganizationText.NormalizeOptional(legalName) ?? normalizedName;
        NationalId = OrganizationText.NormalizeOptional(nationalId);
        RegistrationNumber = OrganizationText.NormalizeOptional(registrationNumber);
        EconomicCode = OrganizationText.NormalizeOptional(economicCode);
        TaxId = OrganizationText.NormalizeOptional(taxId);
        Phone = OrganizationText.NormalizeOptional(phone);
        Mobile = OrganizationText.NormalizeOptional(mobile);
        Email = OrganizationText.NormalizeOptional(email);
        Website = OrganizationText.NormalizeOptional(website);
        CountryCode = OrganizationText.NormalizeOptional(countryCode);
        Province = OrganizationText.NormalizeOptional(province);
        City = OrganizationText.NormalizeOptional(city);
        Address = OrganizationText.NormalizeOptional(address);
        PostalCode = OrganizationText.NormalizeOptional(postalCode);
        DefaultCurrencyCode = OrganizationText.NormalizeOptional(defaultCurrencyCode);
        Notes = OrganizationText.NormalizeOptional(notes);
        Touch(utcNow);
        return Result.Success();
    }

    public void Activate(DateTimeOffset utcNow) { if (!IsActive) { IsActive = true; Touch(utcNow); } }
    public void Deactivate(DateTimeOffset utcNow) { if (IsActive) { IsActive = false; Touch(utcNow); } }
    private void Touch(DateTimeOffset utcNow) { UpdatedAtUtc = utcNow; Version++; }
}
