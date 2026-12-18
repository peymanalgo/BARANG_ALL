using BARANG.Core.Domain.Common;

namespace BARANG.Core.Domain.Customers;

// تخصیص اختیاری مشتری به یک شعبهٔ شرکت — برای گزارش‌گیری و سطل‌بندی شعبه‌محور
public sealed partial class Customer
{
    public void AssignBranch(Guid? branchId, DateTimeOffset now)
    {
        if (branchId is Guid id && id == Guid.Empty) branchId = null;
        BranchId = branchId;
        UpdatedAtUtc = now;
        Version++;
    }
}