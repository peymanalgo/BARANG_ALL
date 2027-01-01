<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\Router;

/** Activity log: who did what, when, from where. Read-only. */
final class AuditController extends Controller
{
    protected string $perm = 'audit';
    protected string $title = 'گزارش فعالیت‌ها';
    protected string $nav = 'audit';

    private const PER_PAGE = 40;

    /** @var array<string, string> */
    public const ACTIONS = ['login' => 'ورود', 'logout' => 'خروج', 'create' => 'ایجاد', 'update' => 'ویرایش', 'delete' => 'حذف', 'reorder' => 'تغییر ترتیب', 'upload' => 'بارگذاری فایل', 'spam' => 'هرزنامه',
        'password' => 'تغییر رمز', 'profile' => 'ویرایش پروفایل', 'submission' => 'ثبت پیام', 'reply' => 'پاسخ به پیام', 'export' => 'خروجی گرفتن', 'redirect' => 'انتقال نشانی',
        'backup' => 'پشتیبان دیتابیس', 'testmail' => 'ایمیل آزمایشی', 'maintenance_on' => 'روش‌کردن حالت تعطیلی', 'maintenance_off' => 'خاموش‌کردن حالت تعطیلی', 'clearlogs' => 'خالی‌کردن لاگ‌ها', 'cache' => 'خالی‌کردن کش',
        'system_update' => 'بروزرسانی سیستم', 'system_rollback' => 'بازگشت به نسخه‌ی قبل'];

    public function routes(Router $router): void
    {
        $router->get('/audit', fn () => $this->index());
        $router->get('/audit/export', fn () => $this->export());
    }

    /** Human subject names (also used by the dashboard). @return array<string, string> */
    public static function subjects(): array
    {
        return [
            'user' => 'کاربر', 'role' => 'نقش', 'setting' => 'تنظیمات', 'settings' => 'تنظیمات سایت', 'section' => 'فصل', 'menu' => 'منو', 'menu_item' => 'آیتم منو', 'page' => 'صفحه', 'process_step' => 'مرحله تولید', 'service' => 'خدمت',
            'story_scene' => 'صحنه داستان', 'collage_world' => 'دنیای کلاژ', 'collage_scene' => 'صحنه کلاژ', 'collage_art' => 'هنر کلاژ', 'route' => 'مسیر همکاری', 'kb_topic' => 'موضوع دانشنامه',
            'kb_term' => 'اصطلاح', 'form' => 'فرم', 'submission' => 'پیام دریافتی', 'media' => 'رسانه', 'translation' => 'ترجمه', 'content' => 'محتوا', 'cache' => 'کش',
            'system' => 'سامانه', 'redirect' => 'ریدایرکت', 'stats' => 'آمار بازدید', 'audit' => 'گزارش فعالیت',
        ];
    }

    /** Current list filter: [where sql, params, q, action, subject, user]. */
    private function filter(): array
    {
        $q = trim((string) $this->req->query('q', ''));
        $action = (string) $this->req->query('action', '');
        $subject = (string) $this->req->query('subject', '');
        $user = (int) $this->req->query('user', 0);
        $where = [];
        $params = [];
        if ($q !== '') {
            $where[] = '(a.username LIKE ? OR a.subject_id LIKE ? OR a.data LIKE ? OR a.ip LIKE ?)';
            array_push($params, "%$q%", "%$q%", "%$q%", "%$q%");
        }
        if (isset(self::ACTIONS[$action])) {
            $where[] = 'a.action = ?';
            $params[] = $action;
        } else {
            $action = '';
        }
        $subjects = self::subjects();
        if (isset($subjects[$subject])) {
            $where[] = 'a.subject = ?';
            $params[] = $subject;
        } else {
            $subject = '';
        }
        if ($user) {
            $where[] = 'a.user_id = ?';
            $params[] = $user;
        }
        return [$where ? implode(' AND ', $where) : '1=1', $params, $q, $action, $subject, $user];
    }

    private function index(): void
    {
        $this->protect();
        self::prune();
        [$w, $params, $q, $action, $subject, $user] = $this->filter();
        [$page, $offset] = $this->paging(self::PER_PAGE);
        $total = (int) Database::value('SELECT COUNT(*) FROM audit_log a WHERE ' . $w, $params);
        $rows = Database::fetchAll('SELECT a.* FROM audit_log a WHERE ' . $w . ' ORDER BY a.id DESC LIMIT ' . self::PER_PAGE . ' OFFSET ' . $offset, $params);
        $this->render('audit/index', ['rows' => $rows, 'total' => $total, 'page' => $page, 'perPage' => self::PER_PAGE, 'q' => $q, 'action' => $action, 'subject' => $subject, 'user' => $user,
            'actions' => self::ACTIONS, 'subjects' => self::subjects(), 'users' => Database::fetchAll('SELECT id, name, username FROM users ORDER BY id')]);
    }

    /** Entries older than two years are removed — at most once a day, when the report is opened (the log has no other size limit). */
    private static function prune(): void
    {
        $marker = STORAGE_PATH . '/audit-prune.day';
        $today = date('Y-m-d');
        if (is_file($marker) && trim((string) file_get_contents($marker)) === $today) {
            return;
        }
        try {
            Database::exec('DELETE FROM audit_log WHERE created_at < ?', [date('Y-m-d H:i:s', time() - 730 * 86400)]);
            file_put_contents($marker, $today);
        } catch (\Throwable $e) {
            \App\Core\Log::error('audit prune failed: ' . $e->getMessage());
        }
    }

    /** CSV of every entry matching the current filter (UTF-8 with BOM, opens in Excel). */
    private function export(): never
    {
        $this->protect();
        [$w, $params] = $this->filter();
        $subjects = self::subjects();
        header('Content-Type: text/csv; charset=UTF-8');
        header('Content-Disposition: attachment; filename="activity-' . date('Ymd-Hi') . '.csv"');
        header('Cache-Control: no-store');
        $out = fopen('php://output', 'wb');
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, ['شناسه', 'زمان (میلادی)', 'زمان (شمسی)', 'کاربر', 'عملیات', 'بخش', 'شناسه مورد', 'IP', 'جزئیات'], ',', '"', '');
        $lastId = PHP_INT_MAX;
        $count = 0;
        do {
            $rows = Database::fetchAll('SELECT a.* FROM audit_log a WHERE (' . $w . ') AND a.id < ? ORDER BY a.id DESC LIMIT 500', [...$params, $lastId]);
            foreach ($rows as $r) {
                $count++;
                fputcsv($out, [(int) $r['id'], (string) $r['created_at'], jalali((string) $r['created_at']), (string) ($r['username'] ?: ''), self::ACTIONS[(string) $r['action']] ?? (string) $r['action'],
                    $subjects[(string) $r['subject']] ?? (string) $r['subject'], (string) ($r['subject_id'] ?? ''), (string) ($r['ip'] ?? ''), (string) preg_replace('/\s+/', ' ', (string) ($r['data'] ?? ''))], ',', '"', '');
                $lastId = (int) $r['id'];
            }
        } while (count($rows) === 500);
        // like the submissions export, a download of the whole log is itself logged
        \App\Core\Audit::log('export', 'audit', null, ['rows' => $count]);
        exit;
    }
}
