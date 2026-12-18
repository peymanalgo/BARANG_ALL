using BARANG.Core.Application.Workflow;
using BARANG.Core.Domain.Common;

namespace BARANG.Core.Infrastructure.Workflow;

// جایگزین آداپتور Elsa: موتور قدیمی حذف شده و فقط برای وابستگی WorkflowAdministration
// (مسیر SLA/اسکیلیشن) به ثبت نیاز است. هر عملیاتش «پشتیبانی نمی‌شود» — مسیر فعال runtime دیزاینر است.
public sealed class NoopWorkflowEngineAdapter : IWorkflowEngineAdapter
{
    public string ProviderName => "noop";
    public Task<Result<string>> StartAsync(string definitionCode, Guid correlationId, IReadOnlyDictionary<string, object?> input, CancellationToken cancellationToken)
        => Task.FromResult(Result.Failure<string>(Error.BusinessRule("workflow.old_engine_removed")));
    public Task<Result> SignalAsync(string providerInstanceId, string signal, CancellationToken cancellationToken)
        => Task.FromResult(Result.Failure(Error.BusinessRule("workflow.old_engine_removed")));
    public Task<Result> SuspendAsync(string providerInstanceId, CancellationToken cancellationToken)
        => Task.FromResult(Result.Failure(Error.BusinessRule("workflow.old_engine_removed")));
    public Task<Result> ResumeAsync(string providerInstanceId, CancellationToken cancellationToken)
        => Task.FromResult(Result.Failure(Error.BusinessRule("workflow.old_engine_removed")));
    public Task<Result> CancelAsync(string providerInstanceId, CancellationToken cancellationToken)
        => Task.FromResult(Result.Failure(Error.BusinessRule("workflow.old_engine_removed")));
}
