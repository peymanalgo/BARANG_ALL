using BARANG.Core.Domain.Organization;

namespace BARANG.Core.Application.Organization;

public sealed record CompanyView(Guid Id, string Code, string LegalName, string DisplayName, string? NationalId, string? RegistrationNumber, string? EconomicCode, string? TaxId, string? Phone, string? Mobile, string? Email, string? Website, string? CountryCode, string? Province, string? City, string? Address, string? PostalCode, string? DefaultCurrencyCode, string? Notes, bool IsActive, DateTimeOffset CreatedAtUtc, DateTimeOffset UpdatedAtUtc, long Version);
public sealed record CompanySettingView(Guid Id, Guid CompanyId, string Key, string Value, CompanySettingValueType ValueType, bool IsActive, DateTimeOffset UpdatedAtUtc, long Version);
public sealed record BranchView(Guid Id, Guid CompanyId, string Code, string DisplayName, string? Phone, string? Mobile, string? Email, string? Province, string? City, string? Address, string? PostalCode, string? Notes, Guid? ManagerPersonId, bool IsActive, DateTimeOffset CreatedAtUtc, DateTimeOffset UpdatedAtUtc, long Version);
public sealed record OrganizationalUnitView(Guid Id, Guid CompanyId, Guid? BranchId, Guid? ParentId, string Code, string DisplayName, bool IsActive, DateTimeOffset CreatedAtUtc, DateTimeOffset UpdatedAtUtc, long Version);
public sealed record WarehouseView(Guid Id, Guid CompanyId, Guid? BranchId, string Code, string Name, WarehouseType Type, bool IsActive, DateTimeOffset CreatedAtUtc, DateTimeOffset UpdatedAtUtc, long Version);

public sealed record CreateCompanyCommand(string Code, string DisplayName, string? LegalName = null, string? NationalId = null, string? RegistrationNumber = null, string? EconomicCode = null, string? TaxId = null, string? Phone = null, string? Mobile = null, string? Email = null, string? Website = null, string? CountryCode = null, string? Province = null, string? City = null, string? Address = null, string? PostalCode = null, string? DefaultCurrencyCode = null, string? Notes = null);
public sealed record CreateCompanySettingCommand(string Key, string Value, CompanySettingValueType ValueType);
public sealed record CreateBranchCommand(string Code, string DisplayName, string? Phone = null, string? Mobile = null, string? Email = null, string? Province = null, string? City = null, string? Address = null, string? PostalCode = null, string? Notes = null, Guid? ManagerPersonId = null);
public sealed record CreateOrganizationalUnitCommand(string Code, string DisplayName, Guid? BranchId, Guid? ParentId);
public sealed record CreateWarehouseCommand(string Code, string Name, WarehouseType Type, Guid? BranchId);

public sealed record UpdateBranchRequest(string DisplayName, string? Phone, string? Mobile, string? Email, string? Province, string? City, string? Address, string? PostalCode, string? Notes, Guid? ManagerPersonId, long Version);
public sealed record UpdateCompanyProfileRequest(string DisplayName, string? LegalName, string? NationalId, string? RegistrationNumber, string? EconomicCode, string? TaxId, string? Phone, string? Mobile, string? Email, string? Website, string? CountryCode, string? Province, string? City, string? Address, string? PostalCode, string? DefaultCurrencyCode, string? Notes, long Version);
