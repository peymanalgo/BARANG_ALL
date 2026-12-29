<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Auth;
use App\Core\Database;
use App\Core\Router;

final class DashboardController extends Controller
{
    protected string $perm = 'dashboard';
    protected string $title = 'داشبورد';
    protected string $nav = 'dashboard';

    public function routes(Router $router): void
    {
        $router->get('/', fn () => $this->index());
    }

    private function index(): void
    {
        $this->protect();
        $c = static fn (string $sql): int => (int) Database::value($sql);
        $stats = [
            ['key' => 'submissions', 'label' => 'پیام‌های جدید', 'value' => $c("SELECT COUNT(*) FROM form_submissions WHERE status = 'new'"), 'icon' => 'inbox', 'class' => 'red', 'url' => admin_url('submissions?status=new'), 'perm' => 'submission.view'],
            ['key' => 'pages', 'label' => 'صفحات', 'value' => $c("SELECT COUNT(*) FROM pages"), 'icon' => 'file', 'class' => '', 'url' => admin_url('pages'), 'perm' => 'page.view'],
            ['key' => 'services', 'label' => 'خدمات', 'value' => $c("SELECT COUNT(*) FROM services WHERE enabled = 1"), 'icon' => 'grid', 'class' => 'gold', 'url' => admin_url('services'), 'perm' => 'services.view'],
            ['key' => 'terms', 'label' => 'اصطلاح دانشنامه', 'value' => $c("SELECT COUNT(*) FROM kb_terms WHERE enabled = 1"), 'icon' => 'book', 'class' => 'green', 'url' => admin_url('knowledge'), 'perm' => 'knowledge.view'],
            ['key' => 'media', 'label' => 'فایل‌های رسانه', 'value' => $c("SELECT COUNT(*) FROM media"), 'icon' => 'folder', 'class' => '', 'url' => admin_url('media'), 'perm' => 'media.view'],
            ['key' => 'users', 'label' => 'کاربران کنترل پنل', 'value' => $c("SELECT COUNT(*) FROM users WHERE status = 'active'"), 'icon' => 'users', 'class' => 'gold', 'url' => admin_url('users'), 'perm' => 'user.view'],
            ['key' => 'visits', 'label' => 'بازدید امروز', 'value' => $c('SELECT COALESCE(SUM(hits), 0) FROM visit_days WHERE day = CURDATE()'), 'icon' => 'chart', 'class' => 'green', 'url' => admin_url('visits'), 'perm' => 'stats.view'],
        ];
        $visits = null;
        if (Auth::can('stats.view')) {
            $days = \App\Core\Visits::days(14);
            $max = max(1, max(array_column($days, 'hits')));
            $points = [];
            foreach (array_values($days) as $i => $d) {
                $points[] = ($i * 100 / 13) . ',' . round(30 - ($d['hits'] / $max * 28), 2);
            }
            $visits = ['summary' => \App\Core\Visits::summary(), 'spark' => implode(' ', $points)];
        }
        $data = [
            'stats' => array_values(array_filter($stats, static fn ($s) => Auth::can($s['perm']))),
            'recentSubs' => Auth::can('submission.view') ? Database::fetchAll('SELECT id, form_key, lang, status, created_at, LEFT(data, 400) AS data FROM form_submissions ORDER BY id DESC LIMIT 6') : [],
            'recentAudit' => Auth::can('audit.view') ? Database::fetchAll('SELECT a.*, u.avatar FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 10') : [],
            'version' => \App\Core\Content::version(),
            'php' => PHP_VERSION,
            'dbVersion' => (string) Database::value('SELECT VERSION()'),
            'siteUrl' => config('app.url') ?: ('http://' . ($_SERVER['HTTP_HOST'] ?? 'localhost')),
            'sections' => Database::fetchAll('SELECT * FROM sections WHERE enabled = 1 ORDER BY sort, id'),
            'visits' => $visits,
            'maintenance' => (int) Database::value("SELECT value FROM settings WHERE `grp` = 'site' AND `name` = 'maintenance'") === 1,
        ];
        $this->render('dashboard', $data);
    }
}
