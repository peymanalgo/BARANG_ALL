using BARANG.Core.Api.Errors;
using BARANG.Core.Application.Abstractions.Correlation;
using BARANG.Core.Application.Organization;
using BARANG.Core.Domain.Common;
using BARANG.Core.Domain.Organization;
using Microsoft.AspNetCore.Mvc;
using BARANG.Core.Domain.Security;
using BARANG.Core.Infrastructure.Context;
using BARANG.Core.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace BARANG.Core.Api.Organization;

public static class OrganizationEndpoints
{
    public static IEndpointRouteBuilder MapOrganizationEndpoints(this IEndpointRouteBuilder endpoints)
    {
        RouteGroupBuilder group = endpoints.MapGroup("/api/v1/organization");
        RouteGroupBuilder companies = group.MapGroup("/companies").RequireAuthorization(SecurityPermissions.OrganizationCompanyManage);
        companies.MapPost("/", async (CreateCompanyRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.CreateCompanyAsync(new(r.Code, r.DisplayName, r.LegalName, r.NationalId, r.RegistrationNumber, r.EconomicCode, r.TaxId, r.Phone, r.Mobile, r.Email, r.Website, r.CountryCode, r.Province, r.City, r.Address, r.PostalCode, r.DefaultCurrencyCode, r.Notes), ct), true));
        companies.MapGet("/", async (IOrganizationAdministration s, CancellationToken ct) => Map(await s.ListCompaniesAsync(ct)));
        companies.MapGet("/{companyId:guid}", async (Guid companyId, IOrganizationAdministration s, CancellationToken ct) => Map(await s.GetCompanyAsync(companyId, ct)));
        companies.MapPut("/{companyId:guid}", async (Guid companyId, [FromBody] UpdateCompanyProfileRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.UpdateCompanyAsync(companyId, r, r.Version, ct)));
        companies.MapDelete("/{companyId:guid}", async (Guid companyId, long version, IOrganizationAdministration s, CancellationToken ct) => Map(await s.DeleteCompanyAsync(companyId, version, ct)));
        companies.MapPut("/{companyId:guid}/activation", async (Guid companyId, ActivationRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.SetCompanyActiveAsync(companyId, r.IsActive, r.Version, ct)));
        RouteGroupBuilder settings = group.MapGroup("/settings").RequireAuthorization(SecurityPermissions.OrganizationSettingsManage);
        settings.MapPost("/", async (CreateSettingRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.CreateSettingAsync(new(r.Key, r.Value, r.ValueType), ct), true));
        settings.MapGet("/", async (IOrganizationAdministration s, CancellationToken ct) => Map(await s.ListSettingsAsync(ct)));
        settings.MapGet("/{settingId:guid}", async (Guid settingId, IOrganizationAdministration s, CancellationToken ct) => Map(await s.GetSettingAsync(settingId, ct)));
        settings.MapPut("/{settingId:guid}", async (Guid settingId, UpdateSettingRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.UpdateSettingAsync(settingId, r.Value, r.ValueType, r.Version, ct)));
        settings.MapPut("/{settingId:guid}/deactivation", async (Guid settingId, VersionRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.DeactivateSettingAsync(settingId, r.Version, ct)));
        RouteGroupBuilder branches = group.MapGroup("/branches").RequireAuthorization(SecurityPermissions.OrganizationBranchManage);
        branches.MapPost("/", async (CreateBranchRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.CreateBranchAsync(new(r.Code, r.DisplayName, r.Phone, r.Mobile, r.Email, r.Province, r.City, r.Address, r.PostalCode, r.Notes, r.ManagerPersonId), ct), true));
        branches.MapGet("/", async (IOrganizationAdministration s, CancellationToken ct) => Map(await s.ListBranchesAsync(ct)));
        branches.MapGet("/{branchId:guid}", async (Guid branchId, IOrganizationAdministration s, CancellationToken ct) => Map(await s.GetBranchAsync(branchId, ct)));
        branches.MapPut("/{branchId:guid}", async (Guid branchId, UpdateBranchRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.UpdateBranchAsync(branchId, r, r.Version, ct)));
        branches.MapPost("/company/{companyId:guid}", async (Guid companyId, CreateBranchRequest r, IOrganizationAdministration s, CompanyContext companies, CancellationToken ct) => Map(await CreateScopedBranchAsync(companyId, r, s, companies, ct), true)).RequireAuthorization(SecurityPermissions.OrganizationBranchManage);
        branches.MapDelete("/{branchId:guid}", async (Guid branchId, long version, IOrganizationAdministration s, CancellationToken ct) => Map(await s.DeleteBranchAsync(branchId, version, ct)));
        branches.MapGet("/{branchId:guid}/usage", async (Guid branchId, CoreDbContext db, CancellationToken ct) =>
        {
            int equipment = await db.Equipment.AsNoTracking().CountAsync(x => x.BranchId == branchId, ct);
            int warehouses = await db.Warehouses.AsNoTracking().CountAsync(x => x.BranchId == branchId, ct);
            int units = await db.OrganizationalUnits.AsNoTracking().CountAsync(x => x.BranchId == branchId, ct);
            int orders = await db.Orders.AsNoTracking().CountAsync(x => x.BranchId == branchId, ct);
            return Results.Ok(new { equipment, warehouses, units, orders });
        }).RequireAuthorization(SecurityPermissions.OrganizationBranchManage);
        branches.MapPut("/{branchId:guid}/activation", async (Guid branchId, ActivationRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.SetBranchActiveAsync(branchId, r.IsActive, r.Version, ct)));
        RouteGroupBuilder units = group.MapGroup("/organizational-units").RequireAuthorization(SecurityPermissions.OrganizationUnitManage);
        units.MapPost("/", async (CreateUnitRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.CreateUnitAsync(new(r.Code, r.DisplayName, r.BranchId, r.ParentId), ct), true));
        units.MapGet("/", async (IOrganizationAdministration s, CancellationToken ct) => Map(await s.ListUnitsAsync(ct)));
        units.MapGet("/{unitId:guid}", async (Guid unitId, IOrganizationAdministration s, CancellationToken ct) => Map(await s.GetUnitAsync(unitId, ct)));
        units.MapPut("/{unitId:guid}", async (Guid unitId, UpdateUnitRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.UpdateUnitAsync(unitId, r.DisplayName, r.BranchId, r.ParentId, r.Version, ct)));
        units.MapPut("/{unitId:guid}/activation", async (Guid unitId, ActivationRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.SetUnitActiveAsync(unitId, r.IsActive, r.Version, ct)));
        RouteGroupBuilder chart = group.MapGroup("/chart").RequireAuthorization(SecurityPermissions.OrganizationUnitManage);
        chart.MapGet("/", async (Guid? highlightedPersonId, IOrganizationalChartAdministration s, CancellationToken ct) => Map(await s.GetChartAsync(highlightedPersonId, ct)));
        chart.MapGet("/companies/{companyId:guid}", async (Guid companyId, IOrganizationalChartAdministration s, CancellationToken ct) => Map(await s.GetCompanyChartAsync(companyId, ct)));
        chart.MapPost("/assignments", async (CreateAssignmentRequest r, IOrganizationalChartAdministration s, CancellationToken ct) => Map(await s.AssignPersonAsync(new(r.PersonId, r.OrganizationalUnitId, r.ManagerAssignmentId, r.PositionCode, r.PositionTitle, r.IsPrimary, r.StartDate, r.EndDate, r.Notes), ct), true));
        chart.MapPut("/assignments/{id:guid}", async (Guid id, CreateAssignmentRequest r, IOrganizationalChartAdministration s, CancellationToken ct) => Map(await s.ChangeAssignmentAsync(id, new(r.PersonId, r.OrganizationalUnitId, r.ManagerAssignmentId, r.PositionCode, r.PositionTitle, r.IsPrimary, r.StartDate, r.EndDate, r.Notes), r.Version, ct)));
        chart.MapPut("/assignments/{id:guid}/activation", async (Guid id, ActivationRequest r, IOrganizationalChartAdministration s, CancellationToken ct) => Map(await s.SetAssignmentActiveAsync(id, r.IsActive, r.Version, ct)));
        chart.MapDelete("/assignments/{id:guid}", async (Guid id, long version, IOrganizationalChartAdministration s, CancellationToken ct) => Map(await s.RemoveAssignmentAsync(id, version, ct)));
        RouteGroupBuilder persons = group.MapGroup("/persons").RequireAuthorization(SecurityPermissions.OrganizationUnitManage);
        persons.MapGet("/", async (string? search, int? take, IOrganizationalChartAdministration s, CancellationToken ct) => Map(await s.SearchPersonsAsync(search, take ?? 30, ct)));
        persons.MapGet("/{id:guid}", async (Guid id, IOrganizationalChartAdministration s, CancellationToken ct) => Map(await s.GetPersonAsync(id, ct)));
        persons.MapPost("/", async (CreatePersonRequest r, IOrganizationalChartAdministration s, CancellationToken ct) => Map(await s.CreatePersonAsync(new(r.PersonnelCode, r.FirstName, r.LastName, r.NationalId, r.BirthDate, r.Email, r.Phone, r.Address, r.Notes), ct), true));
        persons.MapPut("/{id:guid}", async (Guid id, CreatePersonRequest r, IOrganizationalChartAdministration s, CancellationToken ct) => Map(await s.UpdatePersonAsync(id, new(r.PersonnelCode, r.FirstName, r.LastName, r.NationalId, r.BirthDate, r.Email, r.Phone, r.Address, r.Notes), r.Version, ct)));
        persons.MapPut("/{id:guid}/activation", async (Guid id, ActivationRequest r, IOrganizationalChartAdministration s, CancellationToken ct) => Map(await s.SetPersonActiveAsync(id, r.IsActive, r.Version, ct)));
        persons.MapDelete("/{id:guid}", async (Guid id, long version, IOrganizationalChartAdministration s, CancellationToken ct) => Map(await s.DeletePersonAsync(id, version, ct)));
        RouteGroupBuilder warehouses = group.MapGroup("/warehouses").RequireAuthorization(SecurityPermissions.OrganizationWarehouseManage);
        warehouses.MapPost("/", async (CreateWarehouseRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.CreateWarehouseAsync(new(r.Code, r.Name, r.Type, r.BranchId), ct), true));
        warehouses.MapGet("/", async (IOrganizationAdministration s, CancellationToken ct) => Map(await s.ListWarehousesAsync(ct)));
        warehouses.MapGet("/{warehouseId:guid}", async (Guid warehouseId, IOrganizationAdministration s, CancellationToken ct) => Map(await s.GetWarehouseAsync(warehouseId, ct)));
        warehouses.MapPut("/{warehouseId:guid}", async (Guid warehouseId, UpdateWarehouseRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.UpdateWarehouseAsync(warehouseId, r.Name, r.Type, r.BranchId, r.Version, ct)));
        warehouses.MapPut("/{warehouseId:guid}/activation", async (Guid warehouseId, ActivationRequest r, IOrganizationAdministration s, CancellationToken ct) => Map(await s.SetWarehouseActiveAsync(warehouseId, r.IsActive, r.Version, ct)));
        return endpoints;
    }

    private static async Task<Result<BranchView>> CreateScopedBranchAsync(Guid companyId, CreateBranchRequest request, IOrganizationAdministration organization, CompanyContext companies, CancellationToken ct)
    {
        using IDisposable scope = companies.BeginScope(companyId);
        return await organization.CreateBranchAsync(new(request.Code, request.DisplayName, request.Phone, request.Mobile, request.Email, request.Province, request.City, request.Address, request.PostalCode, request.Notes, request.ManagerPersonId), ct);
    }

    private static OrganizationResult<T> Map<T>(Result<T> result, bool created = false) => new(result, created);
    private static OrganizationVoidResult Map(Result result) => new(result);

    private sealed class OrganizationResult<T>(Result<T> result, bool created) : IResult
    {
        public Task ExecuteAsync(HttpContext httpContext)
        {
            if (result.IsSuccess)
            {
                httpContext.Response.StatusCode = created ? StatusCodes.Status201Created : StatusCodes.Status200OK;
                return httpContext.Response.WriteAsJsonAsync(result.Value, httpContext.RequestAborted);
            }

            ICorrelationContext correlation = httpContext.RequestServices.GetRequiredService<ICorrelationContext>();
            ProblemDetails details = ApiProblemDetailsMapper.Create(result.Error, correlation.CorrelationId ?? httpContext.TraceIdentifier, httpContext.Request.Path);
            httpContext.Response.StatusCode = details.Status!.Value;
            return httpContext.Response.WriteAsJsonAsync(details, httpContext.RequestAborted);
        }
    }

    private sealed class OrganizationVoidResult(Result result) : IResult
    {
        public Task ExecuteAsync(HttpContext httpContext)
        {
            if (result.IsSuccess) { httpContext.Response.StatusCode = StatusCodes.Status204NoContent; return Task.CompletedTask; }
            ICorrelationContext correlation = httpContext.RequestServices.GetRequiredService<ICorrelationContext>();
            ProblemDetails details = ApiProblemDetailsMapper.Create(result.Error, correlation.CorrelationId ?? httpContext.TraceIdentifier, httpContext.Request.Path);
            return Results.Problem(details).ExecuteAsync(httpContext);
        }
    }
}

public sealed record CreateCompanyRequest(string Code, string DisplayName, string? LegalName = null, string? NationalId = null, string? RegistrationNumber = null, string? EconomicCode = null, string? TaxId = null, string? Phone = null, string? Mobile = null, string? Email = null, string? Website = null, string? CountryCode = null, string? Province = null, string? City = null, string? Address = null, string? PostalCode = null, string? DefaultCurrencyCode = null, string? Notes = null);
public sealed record UpdateNameRequest(string Name, long Version);
public sealed record ActivationRequest(bool IsActive, long Version);
public sealed record VersionRequest(long Version);
public sealed record CreateSettingRequest(string Key, string Value, CompanySettingValueType ValueType);
public sealed record UpdateSettingRequest(string Value, CompanySettingValueType ValueType, long Version);
public sealed record CreateBranchRequest(string Code, string DisplayName, string? Phone = null, string? Mobile = null, string? Email = null, string? Province = null, string? City = null, string? Address = null, string? PostalCode = null, string? Notes = null, Guid? ManagerPersonId = null);
public sealed record CreateUnitRequest(string Code, string DisplayName, Guid? BranchId, Guid? ParentId);
public sealed record UpdateUnitRequest(string DisplayName, Guid? BranchId, Guid? ParentId, long Version);
public sealed record CreateWarehouseRequest(string Code, string Name, WarehouseType Type, Guid? BranchId);
public sealed record UpdateWarehouseRequest(string Name, WarehouseType Type, Guid? BranchId, long Version);
public sealed record CreateAssignmentRequest(Guid PersonId, Guid OrganizationalUnitId, Guid? ManagerAssignmentId, string PositionCode, string PositionTitle, bool IsPrimary, DateOnly? StartDate, DateOnly? EndDate, string? Notes, long Version = 0);
public sealed record CreatePersonRequest(string PersonnelCode, string FirstName, string LastName, string? NationalId, DateOnly? BirthDate, string? Email, string? Phone, string? Address, string? Notes, long Version = 0);
