<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Router;
use App\Core\Upload;

/** Inbox: messages sent from the public forms. */
final class SubmissionsController extends Controller
{
    protected string $perm = 'submission';
    protected string $title = 'پیام‌های دریافتی';
    protected string $nav = 'submissions';

    public const STATUS = ['new' => 'جدید', 'read' => 'خوانده‌شده', 'answered' => 'پاسخ داده‌شده', 'spam' => 'هرزنامه'];
    /** Badge colour per status, the same on the dashboard and in the inbox. */
    public const BADGE = ['new' => 'gold', 'read' => 'info', 'answered' => 'ok', 'spam' => 'light'];
    private const PER_PAGE = 30;

    public function routes(Router $router): void
    {
        $router->get('/submissions', fn () => $this->index());
        $router->get('/submissions/export', fn () => $this->export());
        $router->post('/submissions/bulk', fn () => $this->bulk());
        $router->get('/submissions/{id:\d+}', fn (array $p) => $this->show((int) $p['id']));
        $router->post('/submissions/{id:\d+}', fn (array $p) => $this->update((int) $p['id']));
        $router->post('/submissions/{id:\d+}/reply', fn (array $p) => $this->reply((int) $p['id']));
        $router->post('/submissions/{id:\d+}/delete', fn (array $p) => $this->delete((int) $p['id']));
    }

    /** Current list filter: [where sql, params, q, status, form]. */
    private function filter(): array
    {
        $q = trim((string) $this->req->query('q', ''));
        $status = (string) $this->req->query('status', '');
        $form = (int) $this->req->query('form', 0);
        $where = [];
        $params = [];
        if (isset(self::STATUS[$status])) {
            $where[] = 's.status = ?';
            $params[] = $status;
        } else {
            $status = '';
        }
        if ($form) {
            $where[] = 's.form_id = ?';
            $params[] = $form;
        }
        if ($q !== '') {
            $where[] = '(s.data LIKE ? OR s.ip LIKE ? OR s.form_key LIKE ?)';
            array_push($params, "%$q%", "%$q%", "%$q%");
        }
        return [$where ? implode(' AND ', $where) : '1=1', $params, $q, $status, $form];
    }

    private function index(): void
    {
        $this->protect();
        [$w, $params, $q, $status, $form] = $this->filter();
        [$page, $offset] = $this->paging(self::PER_PAGE);
        $total = (int) Database::value('SELECT COUNT(*) FROM form_submissions s WHERE ' . $w, $params);
        $rows = Database::fetchAll('SELECT s.*, f.title_fa AS form_title FROM form_submissions s LEFT JOIN forms f ON f.id = s.form_id WHERE ' . $w . ' ORDER BY s.id DESC LIMIT ' . self::PER_PAGE . ' OFFSET ' . $offset, $params);
        foreach ($rows as &$r) {
            $data = self::values(json_decode((string) $r['data'], true) ?: []);
            $r['summary'] = self::summary($data);
            $r['sender'] = trim((string) ($data['name'] ?? $data['email'] ?? $data['tel'] ?? ''));
            $r['email'] = self::senderEmail($data);
        }
        unset($r);
        $counts = ['' => 0] + array_fill_keys(array_keys(self::STATUS), 0);
        foreach (Database::fetchAll('SELECT status, COUNT(*) c FROM form_submissions GROUP BY status') as $c) {
            $counts[(string) $c['status']] = (int) $c['c'];
            $counts[''] += (int) $c['c'];
        }
        $this->render('submissions/index', [
            'rows' => $rows, 'total' => $total, 'page' => $page, 'perPage' => self::PER_PAGE, 'q' => $q, 'status' => $status, 'form' => $form, 'counts' => $counts,
            'statuses' => self::STATUS, 'forms' => Database::fetchAll('SELECT id, title_fa, title_en FROM forms ORDER BY id'),
        ]);
    }

    /** Stored payload is {field: {label, value}}; keep the label as a fallback and flatten to field => value. @return array<string, string> */
    private static function values(array $data): array
    {
        $out = [];
        foreach ($data as $k => $v) {
            $out[(string) $k] = is_array($v) ? (string) ($v['value'] ?? '') : (string) $v;
        }
        return $out;
    }

    /** The address a reply goes to: "_reply_to" (the first valid e-mail field, whatever its name) — older messages: the field called "email". */
    public static function senderEmail(array $values): string
    {
        $email = trim((string) ($values['_reply_to'] ?? '')) ?: trim((string) ($values['email'] ?? ''));
        return filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : '';
    }

    /** Attachments of deleted messages go with them (the files visitors uploaded live under /media/submissions). */
    private static function removeFiles(array $raw): void
    {
        foreach ($raw as $d) {
            $p = is_array($d) ? (string) ($d['value'] ?? '') : '';
            if (str_starts_with($p, '/media/submissions/')) {
                Upload::delete($p);
            }
        }
    }

    /** First free-text field of the message, for the list. */
    private static function summary(array $data): string
    {
        foreach ($data as $k => $v) {
            if ($v !== '' && !in_array($k, ['name', 'email', 'tel', 'company', 'service', 'subject', 'lang', '__token'], true) && !str_starts_with($k, '_')) {
                return mb_substr(trim((string) preg_replace('/\s+/u', ' ', strip_tags($v))), 0, 160);
            }
        }
        return '';
    }

    private function show(int $id): void
    {
        $this->protect();
        $row = Database::fetch('SELECT s.*, f.title_fa AS form_title, f.title_en AS form_title_en FROM form_submissions s LEFT JOIN forms f ON f.id = s.form_id WHERE s.id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'پیام پیدا نشد.');
        }
        $raw = json_decode((string) $row['data'], true) ?: [];
        $values = self::values($raw);
        $labels = [];
        if ($row['form_id']) {
            foreach (Database::fetchAll('SELECT name, label_fa, label_en FROM form_fields WHERE form_id = ?', [$row['form_id']]) as $f) {
                $labels[(string) $f['name']] = (string) ($f['label_fa'] ?: $f['label_en'] ?: $f['name']);
            }
        }
        foreach ($raw as $k => $v) {
            if (is_array($v) && !empty($v['label']) && !isset($labels[(string) $k])) {
                $labels[(string) $k] = (string) $v['label'];
            }
        }
        // opening a message marks it as read (for every reader, as the inbox says)
        if ($row['status'] === 'new') {
            Database::update('form_submissions', ['status' => 'read'], 'id = ?', [$id]);
            $row['status'] = 'read';
        }
        $this->title = 'پیام ' . fa_num($id) . ' — ' . ($row['form_title'] ?: (string) $row['form_key']);
        $files = [];
        foreach ($raw as $k => $v) {
            if (is_array($v) && !empty($v['file']) && !empty($v['value'])) {
                $files[(string) $k] = ['label' => $labels[(string) $k] ?? (string) $k, 'path' => (string) $v['value'], 'name' => (string) $v['file']['name'], 'size' => (int) ($v['file']['size'] ?? 0)];
                unset($values[(string) $k]);
            }
        }
        $this->render('submissions/show', [
            'row' => $row, 'values' => $values, 'labels' => $labels, 'statuses' => self::STATUS, 'files' => $files,
            'replies' => Database::fetchAll('SELECT r.*, u.name AS user_name FROM form_replies r LEFT JOIN users u ON u.id = r.user_id WHERE r.submission_id = ? ORDER BY r.id', [$id]),
        ]);
    }

    /** Send an e-mail answer from the inbox; it is stored with the message and the status becomes "answered". */
    private function reply(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT s.*, f.title_fa, f.title_en FROM form_submissions s LEFT JOIN forms f ON f.id = s.form_id WHERE s.id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'پیام پیدا نشد.');
        }
        [$ok, $d, $errors] = $this->validate($this->req->body, ['email_to' => 'required|max:190', 'subject' => 'required|max:255', 'body' => 'required|max:10000'], ['email_to' => 'گیرنده', 'subject' => 'موضوع', 'body' => 'متن پاسخ']);
        $recipients = \App\Core\Mail::recipients((string) ($d['email_to'] ?? ''));
        if (count($recipients) !== 1) {
            $ok = false;
            $errors['email_to'] = 'یک نشانی ایمیل معتبر وارد کنید.';
        }
        if (!$ok) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $this->body());
        }
        $sent = \App\Core\Mail::send($recipients[0], (string) $d['subject'], (string) $d['body'], null);
        Database::insert('form_replies', [
            'submission_id' => $id, 'user_id' => \App\Core\Auth::id(), 'email_to' => $recipients[0], 'subject' => $d['subject'], 'body' => $d['body'],
            'sent' => $sent['ok'] ? 1 : 0, 'created_at' => now(),
        ]);
        if ($row['status'] !== 'spam') {
            Database::update('form_submissions', ['status' => 'answered'], 'id = ?', [$id]);
        }
        $this->audit('reply', 'submission', (string) $id, ['to' => $recipients[0], 'sent' => $sent['ok']]);
        if (!$sent['ok']) {
            \App\Core\Log::error('reply mail failed: ' . $sent['error']);
            // the exact reason is in the log; the flash shows it without the server paths an exception message may carry
            $this->redirect(admin_url('submissions/' . $id), null, 'پاسخ ذخیره شد ولی ارسال ایمیل ناموفق بود (' . str_replace(dirname(__DIR__, 2), '…', (string) $sent['error']) . '). تنظیمات MAIL_FROM و ارسال ایمیل روی هاست را بررسی کنید.');
        }
        $this->redirect(admin_url('submissions/' . $id), 'پاسخ برای ' . $recipients[0] . ' ارسال شد.');
    }

    /** CSV of the messages matching the current list filter (opens in Excel; UTF-8 with BOM). */
    private function export(): never
    {
        $this->protect();
        [$w, $params] = $this->filter();
        $out = fopen('php://output', 'wb');
        header('Content-Type: text/csv; charset=UTF-8');
        header('Content-Disposition: attachment; filename="submissions-' . date('Ymd-Hi') . '.csv"');
        header('Cache-Control: no-store');
        fwrite($out, "\xEF\xBB\xBF");
        $rows = Database::fetchAll('SELECT s.*, f.title_fa AS form_title FROM form_submissions s LEFT JOIN forms f ON f.id = s.form_id WHERE ' . $w . ' ORDER BY s.id DESC', $params);
        $columns = ['شناسه', 'فرم', 'وضعیت', 'زبان', 'IP', 'تاریخ (میلادی)', 'تاریخ (شمسی)', 'یادداشت'];
        $records = [];
        foreach ($rows as $r) {
            $data = json_decode((string) $r['data'], true) ?: [];
            $rec = [];
            foreach ($data as $k => $v) {
                if (in_array($k, ['lang', '__token', 'website'], true) || str_starts_with((string) $k, '_')) {
                    continue;
                }
                $label = is_array($v) ? (string) ($v['label'] ?? $k) : (string) $k;
                $value = is_array($v) ? (string) ($v['value'] ?? '') : (string) $v;
                if (is_array($v) && !empty($v['file'])) {
                    $value = (string) $v['file']['name'] . ' — ' . media_url((string) ($v['value'] ?? ''));
                }
                $rec[self::csvCell($label)] = self::csvCell(str_replace(["\r", "\n"], ' ', $value));
                $columns[self::csvCell($label)] = true;
            }
            $records[] = $rec;
        }
        $head = array_merge(array_slice($columns, 0, 8), array_keys(array_slice($columns, 8, null, true)));
        fputcsv($out, $head, ',', '"', '');
        foreach ($rows as $i => $r) {
            fputcsv($out, array_merge([(int) $r['id'], self::csvCell((string) ($r['form_title'] ?: $r['form_key'])), self::STATUS[(string) $r['status']] ?? (string) $r['status'], (string) $r['lang'], (string) $r['ip'],
                (string) $r['created_at'], jalali($r['created_at']), self::csvCell((string) ($r['note'] ?? ''))], array_map(static fn (string $c): string => self::csvCell((string) ($records[$i][$c] ?? '')), array_slice($head, 8))), ',', '"', '');
        }
        $this->audit('export', 'submission', null, ['rows' => count($rows)]);
        exit;
    }

    /** Text for one CSV cell: a leading = + - @ or tab would be run as a formula by Excel, so an apostrophe goes in front of it. */
    private static function csvCell(string $v): string
    {
        return $v !== '' && strpbrk($v[0], "=+-@\t\r") !== false ? "'" . $v : $v;
    }

    private function update(int $id): void
    {
        $this->protect('edit');
        if (!Database::fetch('SELECT id FROM form_submissions WHERE id = ?', [$id])) {
            HttpException::abort(404, 'پیام پیدا نشد.');
        }
        $status = $this->str('status');
        if (!isset(self::STATUS[$status])) {
            $status = 'read';
        }
        Database::update('form_submissions', ['status' => $status, 'note' => mb_substr($this->str('note'), 0, 5000) ?: null], 'id = ?', [$id]);
        $this->audit('update', 'submission', (string) $id, ['status' => $status]);
        $this->redirect(admin_url('submissions/' . $id), 'وضعیت پیام ذخیره شد.');
    }

    private function delete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT data FROM form_submissions WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'پیام پیدا نشد.');
        }
        self::removeFiles((array) (json_decode((string) $row['data'], true) ?: []));
        Database::delete('form_submissions', 'id = ?', [$id]);
        $this->audit('delete', 'submission', (string) $id);
        $this->redirect(admin_url('submissions'), 'پیام حذف شد.');
    }

    /** Bulk action from the inbox: {action: delete|new|read|answered|spam, ids: []}. */
    private function bulk(): void
    {
        $this->protect('edit');
        $ids = array_values(array_unique(array_map('intval', (array) $this->req->input('ids', []))));
        $action = $this->str('action');
        if (!$ids || ($action !== 'delete' && !isset(self::STATUS[$action]))) {
            Request::json(['ok' => false, 'message' => 'درخواست نامعتبر است.'], 422);
        }
        $in = implode(',', array_fill(0, count($ids), '?'));
        if ($action === 'delete') {
            foreach (Database::fetchAll('SELECT data FROM form_submissions WHERE id IN (' . $in . ')', $ids) as $row) {
                self::removeFiles((array) (json_decode((string) $row['data'], true) ?: []));
            }
            $n = Database::exec('DELETE FROM form_submissions WHERE id IN (' . $in . ')', $ids);
            $this->audit('delete', 'submission', null, ['ids' => $ids]);
            Request::json(['ok' => true, 'message' => fa_num($n) . ' پیام حذف شد.']);
        }
        $n = Database::exec('UPDATE form_submissions SET status = ? WHERE id IN (' . $in . ')', [$action, ...$ids]);
        $this->audit($action === 'spam' ? 'spam' : 'update', 'submission', null, ['ids' => $ids, 'status' => $action]);
        Request::json(['ok' => true, 'message' => fa_num($n) . ' پیام به «' . self::STATUS[$action] . '» منتقل شد.']);
    }
}
