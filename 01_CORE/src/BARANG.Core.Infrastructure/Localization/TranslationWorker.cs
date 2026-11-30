using System.Text.Json;
using BARANG.Core.Application.Ai;
using BARANG.Core.Domain.Ai;
using BARANG.Core.Domain.Localization;
using BARANG.Core.Application.Abstractions.Companies;
using BARANG.Core.Domain.Common;
using BARANG.Core.Domain.Files;
using BARANG.Core.Domain.Lookups;
using BARANG.Core.Domain.Quality;
using BARANG.Core.Infrastructure.Ai;
using BARANG.Core.Infrastructure.Context;
using BARANG.Core.Infrastructure.Persistence;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.EntityFrameworkCore;

namespace BARANG.Core.Infrastructure.Localization;

// Worker ترجمهٔ خودکار دیتای پایه به همهٔ زبان‌های فعال (Hangfire).
// قراردادها: فقط ترجمه‌های «خالی» پر می‌شوند؛ ترجمهٔ انسانی هرگز بازنویسی نمی‌شود؛
// هر ترجمهٔ ماشینی با Source="machine" ذخیره می‌شود؛ شکست LLM → Hangfire retry.
// یک فراخوانی LLM، همهٔ زبان‌های هدف را یک‌جا ترجمه می‌کند (JSON نه‌گانه).
public sealed class TranslationWorker(CoreDbContext db, AiLlmClient llm, IConfiguration configuration, CompanyContext companies, ILogger<TranslationWorker> logger)
{
    private static readonly Action<ILogger, Guid, Guid, int, int, Exception?> TranslateStart = LoggerMessage.Define<Guid, Guid, int, int>(LogLevel.Information, new(4100, "TranslateStart"), "Translate start: value {ValueId}, company {CompanyId}, enabled {Enabled}, targets {Targets}");
    private static readonly Action<ILogger, Guid, int, string, Exception?> LookupTranslated = LoggerMessage.Define<Guid, int, string>(LogLevel.Information, new(4101, "LookupAutoTranslated"), "Lookup value {ValueId} auto-translated to {Count} cultures by {Trigger}");
    private static readonly Action<ILogger, string, Guid, int, Exception?> ReferenceTranslated = LoggerMessage.Define<string, Guid, int>(LogLevel.Information, new(4102, "ReferenceAutoTranslated"), "Reference entity {Kind}/{RowId} auto-translated to {Count} cultures");
    private static readonly Action<ILogger, Guid, int, Exception?> ArtworkTranslated = LoggerMessage.Define<Guid, int>(LogLevel.Information, new(4103, "ArtworkAutoTranslated"), "Artwork {ArtworkId} title auto-translated to {Count} cultures");
    private static readonly Action<ILogger, string, Exception?> TranslateFailed = LoggerMessage.Define<string>(LogLevel.Warning, new(4104, "TranslateFailed"), "Translation LLM call failed: {Error}");
    private static readonly Action<ILogger, Guid, Guid, Exception?> ValueNotFound = LoggerMessage.Define<Guid, Guid>(LogLevel.Warning, new(4106, "TranslateValueNotFound"), "Lookup value {ValueId} not visible for company {CompanyId} in worker");
    private static readonly Action<ILogger, string, Exception?> GucCheck = LoggerMessage.Define<string>(LogLevel.Information, new(4107, "TranslateGuc"), "GUC company_id in worker = {Guc}");
    private static readonly Action<ILogger, Guid, Guid, int, Exception?> SessionCheck = LoggerMessage.Define<Guid, Guid, int>(LogLevel.Information, new(4108, "TranslateSession"), "Session sees {Count} rows for value {ValueId} in company {CompanyId}");
    private static readonly Action<ILogger, Exception?> SettingsMissing = LoggerMessage.Define(LogLevel.Warning, new(4108, "TranslateSettingsMissing"), "AI settings unavailable for translation worker");
    private static readonly Action<ILogger, Exception?> TranslateInvalidJson = LoggerMessage.Define(LogLevel.Warning, new(4105, "TranslateInvalidJson"), "Translation LLM returned invalid JSON");
    private static readonly Action<ILogger, Guid, int, Exception?> DesignAuditRuleTranslated = LoggerMessage.Define<Guid, int>(LogLevel.Information, new(4109, "DesignAuditRuleAutoTranslated"), "Design audit rule {RuleId} auto-translated to {Count} cultures");

    private string EncryptionKey => configuration["Ai:SettingsEncryptionKey"] ?? string.Empty;

    [Hangfire.AutomaticRetry(Attempts = 3, DelaysInSeconds = [30, 120, 600])]
    public async Task TranslateLookupValueAsync(Guid valueId, Guid companyId, string? triggeredBy)
    {
        // GUCهای سشن روی اتصال باز نگه‌داشته‌شده (الگوی AiAssistantService) — RLS را عبور می‌دهد
        bool scoped = companyId != Guid.Empty;
        using IDisposable? companyScope = scoped ? companies.BeginScope(companyId) : null;
        await db.Database.OpenConnectionAsync(CancellationToken.None);
        try
        {
            if (scoped) await db.Database.ExecuteSqlInterpolatedAsync($"SELECT set_config('barang.company_id', {companyId}::text, false);", CancellationToken.None);
            LookupValue? value = await db.LookupValues.Include(x => x.Translations).SingleOrDefaultAsync(x => x.Id == valueId, CancellationToken.None);
            if (value is null) { ValueNotFound(logger, valueId, companyId, null); return; }
            List<string> targets = CultureCatalog.EnabledOrdered.Where(c => value.Translations.All(t => t.Culture != c)).ToList();
            TranslateStart(logger, valueId, companyId, CultureCatalog.Enabled.Count, targets.Count, null);
            string sourceText = LookupText.PickTranslation(value.Translations.Select(t => (t.Culture, t.DisplayName ?? "")), CultureCatalog.DefaultCulture);
            if (targets.Count == 0 || string.IsNullOrWhiteSpace(sourceText)) return;
            Dictionary<string, string>? translated = await TranslateBatchAsync(sourceText, targets);
            if (translated is null) return; // Hangfire retry می‌شود
            DateTimeOffset now = DateTimeOffset.UtcNow;
            foreach (string culture in targets)
            {
                string? name = translated.GetValueOrDefault(culture);
                if (string.IsNullOrWhiteSpace(name)) continue;
                Result<LookupValueTranslation> made = value.SetTranslation(culture, name, null, now);
                if (made.IsSuccess) made.Value.MarkSource("machine");
            }
            await db.SaveChangesAsync();
            string trigger = triggeredBy ?? "auto";
            LookupTranslated(logger, valueId, translated.Count, trigger, null);
        }
        finally { await db.Database.CloseConnectionAsync(); }
    }

    [Hangfire.AutomaticRetry(Attempts = 3, DelaysInSeconds = [30, 120, 600])]
    public async Task TranslateReferenceEntityAsync(string kind, Guid rowId, Guid companyId, string? triggeredBy)
    {
        bool scoped = companyId != Guid.Empty;
        using IDisposable? companyScope = scoped ? companies.BeginScope(companyId) : null;
        await db.Database.OpenConnectionAsync(CancellationToken.None);
        try
        {
            if (scoped) await db.Database.ExecuteSqlInterpolatedAsync($"SELECT set_config('barang.company_id', {companyId}::text, false);", CancellationToken.None);
            object? row = kind switch
            {
                "artwork.tag" => await db.ArtworkTags.SingleOrDefaultAsync(x => x.Id == rowId),
                "defect.type" => await db.DefectTypes.SingleOrDefaultAsync(x => x.Id == rowId),
                _ => null
            };
            if (row is null) return;
            var entry = db.Entry(row);
            var names = JsonSerializer.Deserialize<Dictionary<string, string>>((string?)entry.Property("ReferenceNames").CurrentValue ?? "{}") ?? new();
            string sourceText = names.GetValueOrDefault(CultureCatalog.DefaultCulture) ?? names.Values.FirstOrDefault() ?? "";
            if (string.IsNullOrWhiteSpace(sourceText)) return;
            List<string> targets = CultureCatalog.EnabledOrdered.Where(c => !names.ContainsKey(c) || string.IsNullOrWhiteSpace(names[c])).ToList();
            if (targets.Count == 0) return;
            Dictionary<string, string>? translated = await TranslateBatchAsync(sourceText, targets);
            if (translated is null) return;
            foreach (string culture in targets)
            {
                string? name = translated.GetValueOrDefault(culture);
                if (!string.IsNullOrWhiteSpace(name)) names[culture] = name;
            }
            entry.Property("ReferenceNames").CurrentValue = JsonSerializer.Serialize(names);
            await db.SaveChangesAsync();
            ReferenceTranslated(logger, kind, rowId, translated.Count, null);
        }
        finally { await db.Database.CloseConnectionAsync(); }
    }

    [Hangfire.AutomaticRetry(Attempts = 3, DelaysInSeconds = [30, 120, 600])]
    public async Task TranslateArtworkAsync(Guid artworkId, Guid companyId, string? triggeredBy)
    {
        bool scoped = companyId != Guid.Empty;
        using IDisposable? companyScope = scoped ? companies.BeginScope(companyId) : null;
        await db.Database.OpenConnectionAsync(CancellationToken.None);
        try
        {
            if (scoped) await db.Database.ExecuteSqlInterpolatedAsync($"SELECT set_config('barang.company_id', {companyId}::text, false);", CancellationToken.None);
            List<ArtworkTranslation> rows = await db.ArtworkTranslations.Where(x => x.ArtworkId == artworkId).ToListAsync(CancellationToken.None);
            string sourceText = rows.FirstOrDefault(x => x.Culture == CultureCatalog.DefaultCulture)?.Title ?? rows.FirstOrDefault()?.Title ?? "";
            if (string.IsNullOrWhiteSpace(sourceText)) return;
            List<string> targets = CultureCatalog.EnabledOrdered.Where(c => rows.All(r => r.Culture != c)).ToList();
            if (targets.Count == 0) return;
            Dictionary<string, string>? translated = await TranslateBatchAsync(sourceText, targets);
            if (translated is null) return;
            DateTimeOffset now = DateTimeOffset.UtcNow;
            foreach (string culture in targets)
            {
                string? title = translated.GetValueOrDefault(culture);
                if (string.IsNullOrWhiteSpace(title)) continue;
                Result<ArtworkTranslation> made = ArtworkTranslation.Create(Guid.NewGuid(), companyId, artworkId, culture, title, null, now);
                if (made.IsSuccess) { made.Value.MarkSource("machine"); db.ArtworkTranslations.Add(made.Value); }
            }
            await db.SaveChangesAsync();
            ArtworkTranslated(logger, artworkId, translated.Count, null);
        }
        finally { await db.Database.CloseConnectionAsync(); }
    }

    // عنوان قوانین ممیزی طراحی — همان قرارداد دیتای پایه: فقط ترجمه‌های خالی با machine پر می‌شوند
    [Hangfire.AutomaticRetry(Attempts = 3, DelaysInSeconds = [30, 120, 600])]
    public async Task TranslateDesignAuditRuleAsync(Guid ruleId, Guid companyId, string? triggeredBy)
    {
        bool scoped = companyId != Guid.Empty;
        using IDisposable? companyScope = scoped ? companies.BeginScope(companyId) : null;
        await db.Database.OpenConnectionAsync(CancellationToken.None);
        try
        {
            if (scoped) await db.Database.ExecuteSqlInterpolatedAsync($"SELECT set_config('barang.company_id', {companyId}::text, false);", CancellationToken.None);
            Domain.Security.DesignAuditRule? rule = await db.DesignAuditRules.SingleOrDefaultAsync(x => x.Id == ruleId, CancellationToken.None);
            if (rule is null) return;
            Dictionary<string, string> titles = rule.Titles();
            string sourceText = titles.GetValueOrDefault(CultureCatalog.DefaultCulture) ?? titles.Values.FirstOrDefault() ?? "";
            if (string.IsNullOrWhiteSpace(sourceText)) return;
            List<string> targets = CultureCatalog.EnabledOrdered.Where(c => string.IsNullOrWhiteSpace(titles.GetValueOrDefault(c))).ToList();
            if (targets.Count == 0) return;
            Dictionary<string, string>? translated = await TranslateBatchAsync(sourceText, targets);
            if (translated is null) return;
            foreach (string culture in targets)
            {
                string? title = translated.GetValueOrDefault(culture);
                if (!string.IsNullOrWhiteSpace(title)) titles[culture] = title;
            }
            // الگوی ReferenceEntityAdministration — پر کردن ستون jsonb از سمت Worker بدون تغییر Version
            db.Entry(rule).Property(nameof(Domain.Security.DesignAuditRule.TitlesJson)).CurrentValue = JsonSerializer.Serialize(titles);
            await db.SaveChangesAsync();
            DesignAuditRuleTranslated(logger, ruleId, translated.Count, null);
        }
        finally { await db.Database.CloseConnectionAsync(); }
    }
    // یک فراخوانی LLM برای همهٔ زبان‌های هدف — خروجی JSON سخت‌گیرانه
    private async Task<Dictionary<string, string>?> TranslateBatchAsync(string text, IReadOnlyList<string> targets)
    {
        AiModelSettings? settings = await db.AiModelSettings.IgnoreQueryFilters().FirstOrDefaultAsync();
        if (settings is null) { SettingsMissing(logger, null); return null; }
        if (!settings.IsEnabled) { SettingsMissing(logger, null); return null; }
        string? apiKey = AiSecretCipher.TryDecrypt(settings.ApiKeyCipher, EncryptionKey);
        if (string.IsNullOrWhiteSpace(apiKey)) { SettingsMissing(logger, null); return null; }
        string targetList = string.Join(", ", targets.Select(c => $@"""{c}"""));
        string system = """
            You translate ERP base-data labels. You respond with STRICT JSON only — no markdown, no commentary.
            Keys are the requested ISO culture codes, values are the translated labels.
            Keep brand names untranslated: پی‌رنگ، برنگ، BARANG، Peyrang.
            Keep each translation concise (it is a short label like a category, status or customer type).
            """;
        string user = $$"""
            Translate this label into these cultures: {{targetList}}.
            Source label: "{{text}}"
            Respond with a JSON object exactly like {"en":"...","de":"..."}.
            """;
        List<AiLlmChatMessage> messages = [AiLlmChatMessage.System(system), AiLlmChatMessage.User(user)];
        // سقف توکن برای مدل‌های thinking بالا نگه داشته می‌شود تا reasoning، content را خالی نگذارد
        AiLlmChatResult result = await llm.ChatAsync(settings.BaseUrl, apiKey, settings.ModelName, settings.Temperature, Math.Max(settings.MaxOutputTokens, 4096), messages, null, TimeSpan.FromSeconds(Math.Clamp(settings.TimeoutSeconds, 30, 300)), CancellationToken.None);
        if (!result.Success || string.IsNullOrWhiteSpace(result.Content))
        {
            TranslateFailed(logger, result.Error ?? "unknown", null);
            return null;
        }
        try
        {
            string content = result.Content.Trim();
            if (content.StartsWith("```", StringComparison.Ordinal))
            {
                content = content.Trim('`');
                int brace = content.IndexOf('{');
                if (brace > 0) content = content[brace..];
            }
            using JsonDocument doc = JsonDocument.Parse(content);
            Dictionary<string, string> output = new(StringComparer.OrdinalIgnoreCase);
            foreach (var property in doc.RootElement.EnumerateObject())
                if (property.Value.ValueKind == JsonValueKind.String && targets.Contains(property.Name, StringComparer.OrdinalIgnoreCase))
                    output[property.Name] = property.Value.GetString() ?? "";
            return output;
        }
        catch (JsonException exception)
        {
            TranslateInvalidJson(logger, exception);
            return null;
        }
    }
}
