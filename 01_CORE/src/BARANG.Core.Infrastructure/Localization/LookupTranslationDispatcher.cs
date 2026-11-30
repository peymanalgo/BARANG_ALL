using BARANG.Core.Application.Localization;

namespace BARANG.Core.Infrastructure.Localization;

// dispatch ترجمهٔ خودکار بعد از Commit تراکنش — Hangfire Job ترجمه‌های خالی را با LLM پر می‌کند
public sealed class LookupTranslationDispatcher : ILookupTranslationDispatcher
{
    public void EnqueueLookup(Guid valueId, Guid companyId, string? trigger) => Hangfire.BackgroundJob.Enqueue<TranslationWorker>(w => w.TranslateLookupValueAsync(valueId, companyId, trigger));
    public void EnqueueReference(string kind, Guid rowId, Guid companyId, string? trigger) => Hangfire.BackgroundJob.Enqueue<TranslationWorker>(w => w.TranslateReferenceEntityAsync(kind, rowId, companyId, trigger));
    public void EnqueueDesignAuditRule(Guid ruleId, Guid companyId, string? trigger) => Hangfire.BackgroundJob.Enqueue<TranslationWorker>(w => w.TranslateDesignAuditRuleAsync(ruleId, companyId, trigger));
}
