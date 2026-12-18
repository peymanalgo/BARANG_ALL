using BARANG.Core.Application.Orders;
using BARANG.Core.Domain.Common;
using BARANG.Core.Api.Errors;
using BARANG.Core.Domain.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;

namespace BARANG.Core.Api.Client;

// درخواست تغییر سفارش از سمت مشتری (B2C و اپلیکیشن موبایل):
// مشتریِ صاحب سفارش می‌تواند درخواست تغییر ثبت کند و وضعیت درخواست‌هایش را ببیند.
// تصمیم‌گیری (تأیید/رد) همچنان فقط در Backoffice با پرمیشن order.change.manage است.
public static class ClientChangeRequestEndpoints
{
    public static IEndpointRouteBuilder MapClientChangeRequestEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/client/orders/{id:guid}/change-requests")
            .RequireAuthorization(SecurityPermissions.ClientOrderRead)
            .RequireRateLimiting("client-mutation");

        group.MapPost("/", async (Guid id, ClientChangeRequestInput r, IOrderAdministration orders, CancellationToken ct)
            => Map(await orders.CreateChangeRequestAsync(id, new(r.ChangeType, r.Reason, r.RequestedChangesJson ?? "{}"), ct), true))
            .RequireAuthorization(SecurityPermissions.ClientOrderWrite);

        return endpoints;
    }

    private static IResult Map<T>(Result<T> r, bool created = false) where T : class
        => r.IsSuccess ? Results.Json(r.Value, statusCode: created ? 201 : 200) : Results.Problem(ApiProblemDetailsMapper.Create(r.Error, "client", null));
    private static IResult Map(Result r)
        => r.IsSuccess ? Results.NoContent() : Results.Problem(ApiProblemDetailsMapper.Create(r.Error, "client", null));
}

public sealed record ClientChangeRequestInput(string ChangeType, string Reason, string? RequestedChangesJson = null);
