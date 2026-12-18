using System.Security.Cryptography;

namespace BARANG.Core.Application.Security;
#pragma warning disable CA5350 // HMAC-SHA1 is mandated by RFC 6238

// TOTP استاندارد RFC 6238 — SHA1، گام ۳۰ ثانیه، ۶ رقم، پنجرهٔ ±۱ گام
public static class TotpService
{
    private const string Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

    public static string GenerateSecret()
    {
        byte[] bytes = RandomNumberGenerator.GetBytes(20); // 160 بیت
        return Base32Encode(bytes);
    }

    public static string OtpAuthUri(string secret, string username, string issuer = "BARANG")
        => $"otpauth://totp/{Uri.EscapeDataString(issuer)}:{Uri.EscapeDataString(username)}?secret={secret}&issuer={Uri.EscapeDataString(issuer)}&digits=6&period=30&algorithm=SHA1";

    public static bool Verify(string base32Secret, string code, DateTimeOffset now)
    {
        if (string.IsNullOrWhiteSpace(code) || code.Length != 6 || !code.All(char.IsDigit)) return false;
        byte[] key = Base32Decode(base32Secret);
        long step = now.ToUnixTimeSeconds() / 30;
        for (long offset = -1; offset <= 1; offset++)
            if (Compute(key, step + offset) == code) return true;
        return false;
    }

    private static string Compute(byte[] key, long step)
    {
        byte[] counter = new byte[8];
        for (int i = 7; i >= 0; i--) { counter[i] = (byte)(step & 0xFF); step >>= 8; }
        using HMACSHA1 hmac = new(key); // RFC 6238 mandates HMAC-SHA1 for authenticator-app compatibility
        byte[] hash = hmac.ComputeHash(counter);
        int idx = hash[^1] & 0x0F;
        int binary = ((hash[idx] & 0x7F) << 24) | (hash[idx + 1] << 16) | (hash[idx + 2] << 8) | hash[idx + 3];
        return (binary % 1_000_000).ToString("D6", System.Globalization.CultureInfo.InvariantCulture);
    }

    private static string Base32Encode(byte[] data)
    {
        var sb = new System.Text.StringBuilder();
        int bits = 0, value = 0;
        foreach (byte b in data)
        {
            value = (value << 8) | b; bits += 8;
            while (bits >= 5) { sb.Append(Alphabet[(value >> (bits - 5)) & 31]); bits -= 5; }
        }
        if (bits > 0) sb.Append(Alphabet[(value << (5 - bits)) & 31]);
        return sb.ToString();
    }

    private static byte[] Base32Decode(string text)
    {
        int bits = 0, value = 0;
        List<byte> output = [];
        foreach (char c in text.TrimEnd('=').ToUpperInvariant())
        {
            int idx = Alphabet.IndexOf(c);
            if (idx < 0) throw new FormatException("invalid base32");
            value = (value << 5) | idx; bits += 5;
            if (bits >= 8) { output.Add((byte)((value >> (bits - 8)) & 0xFF)); bits -= 8; }
        }
        return [.. output];
    }
}
