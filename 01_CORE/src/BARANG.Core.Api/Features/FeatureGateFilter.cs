// فیلتر سرور-ساید فیچرها (مورد ۳۷): هر endpoint کلیدی می‌تواند به کد فیچر گره بخورد؛
// رکورد فیچر نبود = فعال (fail-open)، فیچر خاموش = 503 با کد feature.disabled
using BARANG.Core.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace BARANG.Core.Api.Features;

public sealed class FeatureGateFilter(string featureCode, string scope, CoreDbContext db, IMemoryCache cache) : IEndpointFilter
{
    private static readonly TimeSpan Ttl = TimeSpan.FromSeconds(30);

    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        if (await EnabledAsync(context.HttpContext.RequestAborted)) return await next(context);
        return Results.Json(new { error = "feature.disabled", featureCode }, statusCode: 503);
    }

    private async Task<bool> EnabledAsync(CancellationToken ct)
    {
        string key = $"feature-gate:{scope}:{featureCode}";
        if (cache.TryGetValue(key, out bool cached)) return cached;
        bool enabled = await db.SystemFeatures.AsNoTracking()
            .Where(x => x.FeatureCode == featureCode && x.Scope == scope)
            .Select(x => (bool?)x.IsEnabled).FirstOrDefaultAsync(ct) ?? true;
        cache.Set(key, enabled, Ttl);
        return enabled;
    }
}

public static class FeatureGateExtensions
{
    public static RouteHandlerBuilder RequireSystemFeature(this RouteHandlerBuilder builder, string featureCode, string scope = "erp")
        => builder.AddEndpointFilterFactory((handlerContext, next) =>
        {
            var db = handlerContext.ApplicationServices.GetRequiredService<IServiceScopeFactory>();
            return async invocationContext =>
            {
                using IServiceScope scopeInstance = db.CreateScope();
                var filter = new FeatureGateFilter(featureCode, scope, scopeInstance.ServiceProvider.GetRequiredService<CoreDbContext>(), scopeInstance.ServiceProvider.GetRequiredService<IMemoryCache>());
                return await filter.InvokeAsync(invocationContext, next);
            };
        });

    public static RouteGroupBuilder RequireSystemFeature(this RouteGroupBuilder builder, string featureCode, string scope = "erp")
        => builder.AddEndpointFilterFactory((handlerContext, next) =>
        {
            var factory = handlerContext.ApplicationServices.GetRequiredService<IServiceScopeFactory>();
            return async invocationContext =>
            {
                using IServiceScope scopeInstance = factory.CreateScope();
                var filter = new FeatureGateFilter(featureCode, scope, scopeInstance.ServiceProvider.GetRequiredService<CoreDbContext>(), scopeInstance.ServiceProvider.GetRequiredService<IMemoryCache>());
                return await filter.InvokeAsync(invocationContext, next);
            };
        });
}
