using System.Net;
using System.Net.Http.Json;
using System.Net.Mail;
using System.Text.Json;
using BARANG.Core.Application.Background;
using BARANG.Core.Domain.Common;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace BARANG.Core.Infrastructure.Background;

// ارسال‌کننده‌های واقعی اعلان: SMTP برای ایمیل و درگاه HTTP عمومی برای پیامک.
// بدون کانفیگ، بی‌صدا موفق گزارش می‌دهند (فقط InApp می‌ماند) تا محیط dev نوزد.
// کانفیگ: Notifications:Smtp:{Host,Port,User,Password,From,Enabled,TestRecipient} و Notifications:Sms:{Endpoint,Enabled}
public sealed partial class ConfiguredEmailSender(IConfiguration configuration, ILogger<ConfiguredEmailSender> logger) : IEmailSender
{
    private bool Enabled => configuration.GetValue<bool>("Notifications:Smtp:Enabled", false);

    [LoggerMessage(Level = LogLevel.Warning, Message = "notification email delivery failed for template {Template}")]
    private partial void LogDeliveryFailure(System.Exception ex, string template);

    public async Task<Result> SendAsync(NotificationDelivery delivery, CancellationToken ct)
    {
        if (!Enabled) return Result.Success();
        try
        {
            string host = configuration.GetValue<string>("Notifications:Smtp:Host", string.Empty);
            int port = configuration.GetValue<int>("Notifications:Smtp:Port", 587);
            string user = configuration.GetValue<string>("Notifications:Smtp:User", string.Empty);
            string pass = configuration.GetValue<string>("Notifications:Smtp:Password", string.Empty);
            string from = configuration.GetValue<string>("Notifications:Smtp:From", user);
            string recipient = configuration.GetValue<string>("Notifications:TestRecipient", from);
            using SmtpClient client = new(host, port)
            {
                EnableSsl = true,
                Credentials = string.IsNullOrWhiteSpace(user) ? CredentialCache.DefaultNetworkCredentials : new NetworkCredential(user, pass),
            };
            using MailMessage message = new(from, recipient, "BARANG " + delivery.TemplateCode, JsonSerializer.Serialize(new { delivery.TemplateCode, delivery.Payload }));
            await client.SendMailAsync(message, ct);
            return Result.Success();
        }
        catch (Exception ex) when (ex is SmtpException or InvalidOperationException)
        {
            LogDeliveryFailure(ex, delivery.TemplateCode);
            return Result.Failure(Error.BusinessRule("notifications.email.failed"));
        }
    }
}

public sealed partial class ConfiguredSmsSender(HttpClient http, IConfiguration configuration, ILogger<ConfiguredSmsSender> logger) : ISmsSender
{
    private bool Enabled => configuration.GetValue<bool>("Notifications:Sms:Enabled", false);

    [LoggerMessage(Level = LogLevel.Warning, Message = "notification sms delivery failed for template {Template}")]
    private partial void LogSmsFailure(System.Exception ex, string template);

    public async Task<Result> SendAsync(NotificationDelivery delivery, CancellationToken ct)
    {
        if (!Enabled) return Result.Success();
        string endpoint = configuration.GetValue<string>("Notifications:Sms:Endpoint", string.Empty);
        if (string.IsNullOrWhiteSpace(endpoint)) return Result.Success();
        try
        {
            using HttpResponseMessage response = await http.PostAsJsonAsync(endpoint, new { delivery.RecipientUserId, delivery.TemplateCode, delivery.Payload }, ct);
            response.EnsureSuccessStatusCode();
            return Result.Success();
        }
        catch (Exception ex) when (ex is HttpRequestException or InvalidOperationException or TaskCanceledException)
        {
            LogSmsFailure(ex, delivery.TemplateCode);
            return Result.Failure(Error.BusinessRule("notifications.sms.failed"));
        }
    }
}
