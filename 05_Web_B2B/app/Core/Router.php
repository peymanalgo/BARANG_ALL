<?php
declare(strict_types=1);

namespace App\Core;

/** Tiny router: get("/services/{id}/edit", Handler) with "{name}" placeholders. */
final class Router
{
    /** @var list<array{m:string, p:string, h:callable}> */
    private array $routes = [];

    public function get(string $pattern, callable $handler): self
    {
        return $this->add('GET', $pattern, $handler);
    }

    public function post(string $pattern, callable $handler): self
    {
        return $this->add('POST', $pattern, $handler);
    }

    public function add(string $method, string $pattern, callable $handler): self
    {
        $this->routes[] = ['m' => strtoupper($method), 'p' => '/' . trim($pattern, '/'), 'h' => $handler];
        return $this;
    }

    /** @return mixed handler result */
    public function dispatch(string $method, string $path): mixed
    {
        $path = '/' . trim($path, '/');
        $pathAllowed = $path === '/' ? $path : $path;
        // HEAD is answered like GET (the server drops the body by itself); OPTIONS lists what the address accepts
        $method = strtoupper($method) === 'HEAD' ? 'GET' : strtoupper($method);
        $methodFallback = null;
        $allow = [];
        foreach ($this->routes as $route) {
            $regex = preg_replace_callback('/\{([a-zA-Z_]+)(:([^}]+))?\}/', static fn($m) => '(?P<' . $m[1] . '>' . ($m[3] ?? '[^/]+') . ')', $route['p']);
            if (preg_match('#^' . $regex . '$#u', $pathAllowed, $params)) {
                if ($method === 'OPTIONS') {
                    $allow[] = $route['m'];
                    if ($route['m'] === 'GET') {
                        $allow[] = 'HEAD';
                    }
                    continue;
                }
                if ($route['m'] !== $method) {
                    $methodFallback ??= $route['h'];
                    continue;
                }
                foreach ($params as $k => $v) {
                    if (is_int($k)) {
                        unset($params[$k]);
                    }
                }
                return ($route['h'])($params);
            }
        }
        if ($method === 'OPTIONS') {
            header('Allow: ' . implode(', ', array_unique(array_merge(['OPTIONS'], $allow))));
            http_response_code($allow ? 204 : 405);
            return null;
        }
        if ($methodFallback) {
            HttpException::abort(405, 'متد درخواست مجاز نیست.');
        }
        HttpException::abort(404, 'صفحه مورد نظر یافت نشد.');
    }
}
