<?php
declare(strict_types=1);

namespace App\Core;

final class Request
{
    public readonly string $method;
    public readonly string $uri;
    /** Path only, without query string, URL-decoded, with a leading slash and no trailing slash (except "/"). */
    public readonly string $path;
    public readonly array $query;
    public readonly array $body;
    public readonly array $files;

    private function __construct()
    {
        $this->method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $this->uri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
        $path = parse_url($this->uri, PHP_URL_PATH) ?: '/';
        $path = rawurldecode($path);
        if (!str_starts_with($path, '/')) {
            $path = '/' . $path;
        }
        if (str_contains($path, '..')) {
            $path = '/';
        }
        $this->path = $path !== '/' ? rtrim($path, '/') : '/';
        $this->query = $_GET;
        $body = $_POST;
        $raw = file_get_contents('php://input') ?: '';
        if ($raw !== '' && str_contains($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
            $json = json_decode($raw, true);
            if (is_array($json)) {
                $body = array_replace($body, $json);
            }
        }
        $this->body = $body;
        $this->files = $_FILES;
    }

    public static function capture(): self
    {
        /** @var self|null $req */
        static $req = null;
        return $req ??= new self();
    }

    public function input(string $key, mixed $default = null): mixed
    {
        return $this->body[$key] ?? $this->query[$key] ?? $default;
    }

    public function query(string $key, mixed $default = null): mixed
    {
        return $this->query[$key] ?? $default;
    }

    public function all(): array
    {
        return array_merge($this->query, $this->body);
    }

    public function only(array $keys): array
    {
        $out = [];
        foreach ($keys as $k) {
            if (array_key_exists($k, $this->body)) {
                $out[$k] = $this->body[$k];
            }
        }
        return $out;
    }

    public function string(string $key, string $default = ''): string
    {
        $v = $this->input($key, $default);
        return is_scalar($v) ? trim((string) $v) : $default;
    }

    public function int(string $key, int $default = 0): int
    {
        return (int) $this->input($key, $default);
    }

    public function bool(string $key, bool $default = false): bool
    {
        $v = $this->input($key);
        if ($v === null) {
            return $default;
        }
        return filter_var($v, FILTER_VALIDATE_BOOLEAN);
    }

    public function isPost(): bool
    {
        return $this->method === 'POST';
    }

    public function header(string $name): string
    {
        $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
        return (string) ($_SERVER[$key] ?? '');
    }

    public function ip(): string
    {
        return client_ip();
    }

    public function userAgent(): string
    {
        return mb_substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 250);
    }

    public function isAjax(): bool
    {
        return str_contains($this->header('X-Requested-With'), 'XMLHttpRequest')
            || str_contains($this->header('X-Requested-With'), 'fetch');
    }

    public function expectsJson(): bool
    {
        return $this->isAjax() || str_contains($this->header('Accept'), 'application/json');
    }

    /** Whether the visitor reached the server over HTTPS: directly, or through a proxy that reports it (TRUST_PROXY=1). */
    public static function https(): bool
    {
        return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https' && Env::bool('TRUST_PROXY', false));
    }

    public static function wantsJson(): bool
    {
        $accept = $_SERVER['HTTP_ACCEPT'] ?? '';
        $xrw = $_SERVER['HTTP_X_REQUESTED_WITH'] ?? '';
        return str_contains($accept, 'application/json') || in_array(strtolower($xrw), ['xmlhttprequest', 'fetch'], true);
    }

    public static function json(mixed $data, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }

    public function validateCsrf(): void
    {
        $token = (string) ($this->input('_token') ?? '');
        if (!Csrf::check($token)) {
            // 403 (not 419): PHP's http_response_code() turns unknown codes into a 500.
            HttpException::abort(403, 'صفحه برای مدت طولانی باز مانده است؛ لطفاً دوباره تلاش کنید.', 'csrf');
        }
    }
}
