using System.Data.Common;
using BARANG.Core.Application.Inventory;
using BARANG.Core.Domain.Common;
using BARANG.Core.Domain.Organization;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace BARANG.Core.Infrastructure.Inventory;

public sealed partial class InventoryAdministration
{
    public Task<Result<IReadOnlyList<WarehouseResponsibilityView>>> WarehouseResponsibilitiesAsync(Guid warehouseId, CancellationToken cancellationToken) => tx.ExecuteAsync(async t =>
    {
        await using DbCommand q = ResponsibilityCommand("select r.id,r.warehouse_id,r.application_user_id,u.username,u.display_name,r.is_active,r.version from barang.warehouse_responsibilities r join barang.application_users u on u.id=r.application_user_id where r.company_id=@company and r.warehouse_id=@warehouse order by u.display_name", ("company", Company), ("warehouse", warehouseId));
        await using DbDataReader reader = await q.ExecuteReaderAsync(t); List<WarehouseResponsibilityView> rows = [];
        while (await reader.ReadAsync(t)) rows.Add(new(reader.GetGuid(0), reader.GetGuid(1), reader.GetGuid(2), reader.GetString(3), reader.GetString(4), reader.GetBoolean(5), reader.GetInt64(6)));
        return Result.Success<IReadOnlyList<WarehouseResponsibilityView>>(rows);
    }, cancellationToken);

    public Task<Result<WarehouseResponsibilityView>> AddWarehouseResponsibilityAsync(CreateWarehouseResponsibilityCommand command, CancellationToken cancellationToken) => tx.ExecuteAsync(async t =>
    {
        // فرم UI نام کاربری می‌فرستد؛ اینجا به شناسهٔ کاربر تبدیل و اعتبارسنجی می‌شود (رفع باگ ناهم‌نامی فیلد)
        string username = (command.UserName ?? string.Empty).Trim().ToUpperInvariant();
        BARANG.Core.Domain.Security.ApplicationUser? user = username.Length == 0 ? null : await db.ApplicationUsers.AsNoTracking().SingleOrDefaultAsync(x => x.Username == username, t);
        Guid userId = user?.Id ?? Guid.Empty;
        if (user is null || user.AccountState != BARANG.Core.Domain.Security.UserAccountState.Active
            || !await db.Warehouses.AnyAsync(x => x.Id == command.WarehouseId && x.IsActive, t)
            || !await db.UserCompanies.AnyAsync(x => x.UserId == userId && x.CompanyId == Company && x.ValidFromUtc <= Now && (x.ValidToUtc == null || x.ValidToUtc > Now), t))
            return Result.Failure<WarehouseResponsibilityView>(Error.BusinessRule("inventory.warehouse_responsibility.invalid_scope"));
        Guid id = Guid.NewGuid();
        await using (DbCommand insert = ResponsibilityCommand("insert into barang.warehouse_responsibilities(id,company_id,warehouse_id,application_user_id,is_active,created_at_utc,updated_at_utc,version) values(@id,@company,@warehouse,@user,true,@now,@now,1)", ("id", id), ("company", Company), ("warehouse", command.WarehouseId), ("user", userId), ("now", Now)))
        {
            try { await insert.ExecuteNonQueryAsync(t); audit.Write(new BARANG.Core.Application.Auditing.AuditWriteRequest("inventory.responsibility.added", "warehouse_responsibility", id.ToString(), BARANG.Core.Application.Auditing.AuditOutcome.Success, null, Company, null, null, null, null, userId, "User")); } catch (DbException) { return Result.Failure<WarehouseResponsibilityView>(Error.Conflict("inventory.warehouse_responsibility.duplicate")); }
        }
        await using DbCommand read = ResponsibilityCommand("select r.id,r.warehouse_id,r.application_user_id,u.username,u.display_name,r.is_active,r.version from barang.warehouse_responsibilities r join barang.application_users u on u.id=r.application_user_id where r.company_id=@company and r.id=@id", ("company", Company), ("id", id));
        await using DbDataReader reader = await read.ExecuteReaderAsync(t); await reader.ReadAsync(t);
        return Result.Success(new WarehouseResponsibilityView(reader.GetGuid(0), reader.GetGuid(1), reader.GetGuid(2), reader.GetString(3), reader.GetString(4), reader.GetBoolean(5), reader.GetInt64(6)));
    }, cancellationToken);

    public Task<Result> SetWarehouseResponsibilityActiveAsync(Guid id, bool active, long version, CancellationToken cancellationToken) => tx.ExecuteAsync(async t =>
    {
        // محافظت از آخرین مسئول فعال: غیرفعال‌کردن تنها مسئولِ انبار مجاز نیست تا تسک‌های خروج از انبار بی‌صاحب نشوند
        if (!active)
        {
            await using DbCommand guard = ResponsibilityCommand("select warehouse_id from barang.warehouse_responsibilities where company_id=@company and id=@id and is_active", ("company", Company), ("id", id));
            object? warehouseRaw = await guard.ExecuteScalarAsync(t);
            if (warehouseRaw is Guid warehouseId)
            {
                await using DbCommand others = ResponsibilityCommand("select count(*) from barang.warehouse_responsibilities where company_id=@company and warehouse_id=@warehouse and is_active and id<>@id", ("company", Company), ("warehouse", warehouseId), ("id", id));
                long othersCount = Convert.ToInt64(await others.ExecuteScalarAsync(t), System.Globalization.CultureInfo.InvariantCulture);
                if (othersCount == 0) return Result.Failure(Error.BusinessRule("inventory.warehouse_responsibility.last_active"));
            }
        }
        await using DbCommand q = ResponsibilityCommand("update barang.warehouse_responsibilities set is_active=@active,updated_at_utc=@now,version=version+1 where company_id=@company and id=@id and version=@version", ("active", active), ("now", Now), ("company", Company), ("id", id), ("version", version));
        if (await q.ExecuteNonQueryAsync(t) != 1) return Result.Failure(Error.Concurrency("inventory.warehouse_responsibility.concurrency")); audit.Write(new BARANG.Core.Application.Auditing.AuditWriteRequest(active ? "inventory.responsibility.activated" : "inventory.responsibility.deactivated", "warehouse_responsibility", id.ToString(), BARANG.Core.Application.Auditing.AuditOutcome.Success, null, Company, null, null, null, null, null, "User")); return Result.Success();
    }, cancellationToken);

    private DbCommand ResponsibilityCommand(string sql, params (string Name, object? Value)[] values)
    {
        DbCommand q = db.Database.GetDbConnection().CreateCommand(); q.CommandText = sql; q.Transaction = db.Database.CurrentTransaction?.GetDbTransaction();
        foreach ((string name, object? value) in values) { DbParameter p = q.CreateParameter(); p.ParameterName = name; p.Value = value ?? DBNull.Value; q.Parameters.Add(p); }
        return q;
    }
}

public sealed partial class InventoryAdministration
{
    // کاندیدهای مسئول انبار: کاربران فعالِ همان شرکت که نام کاربری/نام نمایشی با عبارت جستجو بخواند
    public async Task<Result<IReadOnlyList<ResponsibleCandidateView>>> ResponsibleCandidatesAsync(string? search, int take, CancellationToken cancellationToken)
    {
        int limit = Math.Clamp(take <= 0 ? 20 : take, 1, 50);
        string? term = string.IsNullOrWhiteSpace(search) ? null : search.Trim();
        var users = db.UserCompanies.Where(uc => uc.CompanyId == Company && uc.ValidFromUtc <= Now && (uc.ValidToUtc == null || uc.ValidToUtc > Now))
            .Join(db.ApplicationUsers, uc => uc.UserId, u => u.Id, (uc, u) => u)
            .Where(u => u.AccountState == BARANG.Core.Domain.Security.UserAccountState.Active);
        if (term is not null)
            users = users.Where(u => EF.Functions.ILike(u.Username, "%" + term + "%") || (u.DisplayName != null && EF.Functions.ILike(u.DisplayName, "%" + term + "%")));
        List<ResponsibleCandidateView> rows = await users.OrderBy(u => u.Username).Take(limit)
            .Select(u => new ResponsibleCandidateView(u.Id, u.Username, u.DisplayName ?? u.Username)).ToListAsync(cancellationToken);
        return Result.Success<IReadOnlyList<ResponsibleCandidateView>>(rows);
    }

    // انبارهای فعالِ بدون مسئول فعال — هشدار بن‌بست تسک‌های خروج از انبار
    public async Task<Result<IReadOnlyList<WarehouseResponsibilityGapView>>> WarehousesWithoutResponsibleAsync(CancellationToken cancellationToken)
    {
        List<WarehouseResponsibilityGapView> rows = await db.Warehouses.AsNoTracking()
            .Where(x => x.CompanyId == Company && x.IsActive)
            .Where(x => !db.Set<WarehouseResponsibility>().Any(wr => wr.CompanyId == x.CompanyId && wr.WarehouseId == x.Id && wr.IsActive))
            .OrderBy(x => x.Code)
            .Select(x => new WarehouseResponsibilityGapView(x.Id, x.Code, x.Name))
            .ToListAsync(cancellationToken);
        return Result.Success<IReadOnlyList<WarehouseResponsibilityGapView>>(rows);
    }
}

public sealed partial class InventoryAdministration
{
    // گیت جابه‌جایی مستقیم موجودی (تعدیل/رسید/انتقال): اگر انبار مسئول فعال دارد، عمل باید توسط همان مسئول‌ها انجام شود؛
    // انبار بدون مسئول، فقط با مجوز اندوخته‌ای قابل تغییر است (کنترل مجوز در endpoint انجام می‌شود)
    private async Task<Result> EnsureWarehouseResponsibleGateAsync(Guid warehouseId, CancellationToken t)
    {
        if (warehouseId == Guid.Empty) return Result.Success();
        List<Guid> responsibles = await db.Set<WarehouseResponsibility>().AsNoTracking()
            .Where(x => x.CompanyId == Company && x.WarehouseId == warehouseId && x.IsActive)
            .Select(x => x.ApplicationUserId).ToListAsync(t);
        if (responsibles.Count == 0) return Result.Success();
        return responsibles.Contains(Actor)
            ? Result.Success()
            : Result.Failure(Error.BusinessRule("inventory.warehouse_responsibility.actor_not_responsible"));
    }
}
