<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Log;
use App\Core\Request;
use App\Core\Router;
use App\Core\Updater;
use App\Install\Migrations;

/** «بروزرسانی سیستم»: compare the installed files with the GitHub branch and bring them up to date. */
final class UpdateController extends Controller
{
    protected string $perm = 'update';
    protected string $title = 'بروزرسانی سیستم';
    protected string $nav = 'update';

    public function routes(Router $router): void
    {
        $router->get('/update', fn () => $this->index());
        $router->post('/update/check', fn () => $this->check());
        $router->post('/update/download', fn () => $this->download());
        $router->post('/update/apply', fn () => $this->apply());
        $router->post('/update/rollback', fn () => $this->rollback());
    }

    private function index(): void
    {
        $this->protect();
        $refresh = $this->req->query('refresh') === '1';
        $enabled = Updater::enabled();
        $updates = [];
        $updatesError = '';
        try {
            $updates = Migrations::state();
        } catch (\Throwable $e) {
            Log::error('update: ' . $e->getMessage());
            $updatesError = $e->getMessage();
        }
        $this->render('update/index', [
            'enabled' => $enabled,
            'canRun' => $this->can('update.edit'),
            'status' => $enabled ? $this->guard(static fn (): array => Updater::status($refresh)) : null,
            'backups' => $enabled ? Updater::backups() : [],
            'updates' => array_values($updates),
            'updatesError' => $updatesError,
        ]);
    }

    private function check(): never
    {
        $this->protect('edit');
        Request::json($this->guard(static fn (): array => Updater::status(true)));
    }

    private function download(): never
    {
        $this->protect('edit');
        $this->runnable();
        Request::json($this->guard(static fn (): array => Updater::downloadStep()));
    }

    private function apply(): never
    {
        $this->protect('edit');
        $this->runnable();
        Request::json($this->guard(static fn (): array => Updater::apply()));
    }

    private function rollback(): never
    {
        $this->protect('edit');
        $this->runnable();
        $dir = $this->str('dir');
        Request::json($this->guard(static fn (): array => Updater::rollback($dir)));
    }

    /** Download, install and rollback only run where the updater is enabled and the status is not blocked (changed files, a branch behind the site). */
    private function runnable(): void
    {
        if (!Updater::enabled()) {
            Request::json(['ok' => false, 'state' => 'blocked', 'message' => 'بروزرسانی خودکار در این محیط فعال نیست؛ فقط روی سایت اصلی (production) اجرا می‌شود.']);
        }
        $s = Updater::status();
        if (in_array($s['state'], ['blocked', 'error'], true)) {
            Request::json(['ok' => false, 'state' => $s['state'], 'message' => (string) $s['message'], 'error' => (string) ($s['error'] ?? '')]);
        }
    }

    /** Run an updater call; a failure comes back as a JSON error instead of an HTML error page. @return array<string, mixed> */
    private function guard(callable $fn): array
    {
        try {
            $r = $fn();
        } catch (\Throwable $e) {
            Log::error('update: ' . $e->getMessage());
            // the message helps the administrator; the server's own paths stay out of it
            return ['ok' => false, 'state' => 'error', 'message' => 'بروزرسانی انجام نشد.', 'error' => str_replace(dirname(__DIR__, 2), '…', $e->getMessage())];
        }
        return $r + ['ok' => true];
    }
}
