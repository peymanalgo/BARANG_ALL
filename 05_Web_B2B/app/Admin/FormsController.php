<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;

/** Contact / partnership forms: meta texts, notification settings and the field list (rendered on the site by partials/form-field). */
final class FormsController extends Controller
{
    protected string $perm = 'form';
    protected string $title = 'فرم‌ها';
    protected string $nav = 'forms';

    public const TYPES = ['text' => 'متن کوتاه', 'email' => 'ایمیل', 'tel' => 'تلفن', 'url' => 'نشانی وب', 'number' => 'عدد', 'date' => 'تاریخ', 'textarea' => 'متن بلند (چند خط)', 'select' => 'فهرست انتخاب', 'radio' => 'چندگزینه‌ای (یک انتخاب)', 'checkbox' => 'تیک تأیید (یک گزینه)', 'file' => 'فایل پیوست (PDF/Office/ZIP تا ۱۰MB)'];
    /** Field types whose options are entered one per line (value|fa|en|es). */
    public const OPTION_TYPES = ['select', 'radio'];
    public const AUTOCOMPLETE = ['' => 'خاموش (off)', 'name' => 'نام', 'organization' => 'نام سازمان', 'email' => 'ایمیل', 'tel' => 'تلفن', 'url' => 'نشانی وب'];

    public function routes(Router $router): void
    {
        $router->get('/forms', fn () => $this->index());
        $router->get('/forms/new', fn () => $this->form(null));
        $router->post('/forms', fn () => $this->save(null));
        $router->get('/forms/{id:\d+}', fn (array $p) => $this->form((int) $p['id']));
        $router->post('/forms/{id:\d+}', fn (array $p) => $this->save((int) $p['id']));
        $router->post('/forms/{id:\d+}/delete', fn (array $p) => $this->delete((int) $p['id']));
    }

    private function index(): void
    {
        $this->protect();
        $rows = Database::fetchAll('SELECT f.*, (SELECT COUNT(*) FROM form_fields x WHERE x.form_id = f.id) AS fields, (SELECT COUNT(*) FROM form_submissions s WHERE s.form_id = f.id) AS submissions, (SELECT COUNT(*) FROM form_submissions s WHERE s.form_id = f.id AND s.status = "new") AS fresh FROM forms f ORDER BY f.id');
        $this->render('forms/index', ['rows' => $rows]);
    }

    private function form(?int $id): void
    {
        $this->protect();
        $row = $id ? Database::fetch('SELECT * FROM forms WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'فرم پیدا نشد.');
        }
        $fields = $id ? Database::fetchAll('SELECT * FROM form_fields WHERE form_id = ? ORDER BY sort, id', [$id]) : [];
        foreach ($fields as &$f) {
            $o = json_decode((string) $f['options'], true) ?: [];
            $f['options_text'] = implode("\n", array_map(static fn ($x) => implode('|', [(string) ($x['value'] ?? ''), (string) ($x['label_fa'] ?? ''), (string) ($x['label_en'] ?? ''), (string) ($x['label_es'] ?? '')]), $o));
        }
        unset($f);
        $this->title = $row ? 'ویرایش فرم: ' . (string) $row['title_fa'] : 'فرم جدید';
        $this->render('forms/form', ['row' => $row, 'fields' => $fields, 'types' => self::TYPES, 'autocomplete' => self::AUTOCOMPLETE, 'optionTypes' => self::OPTION_TYPES]);
    }

    private function save(?int $id): void
    {
        $this->protect('edit');
        $body = $this->body();
        $isNew = $id === null;
        $key = strtolower(trim((string) ($body['key'] ?? '')));
        $rules = ['title_fa' => 'required|max:120', 'title_en' => 'nullable|max:120', 'title_es' => 'nullable|max:120'] + ($isNew ? ['key' => 'required|slug|max:40'] : []);
        [$ok, $d, $errors] = $this->validate($body, $rules, ['key' => 'کلید فرم', 'title_fa' => 'عنوان (فارسی)', 'title_en' => 'عنوان (انگلیسی)', 'title_es' => 'عنوان (اسپانیایی)']);
        if ($ok && $isNew && Database::fetch('SELECT id FROM forms WHERE `key` = ?', [$key])) {
            $ok = false;
            $errors['key'] = 'این کلید قبلاً استفاده شده است.';
        }
        if (!$ok) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $body);
        }
        $s = static fn (string $k, int $max = 500): ?string => (mb_substr(trim((string) ($body[$k] ?? '')), 0, $max) ?: null);
        $data = [
            'title_fa' => $d['title_fa'], 'title_en' => mb_substr((string) ($d['title_en'] ?? ''), 0, 120) ?: null, 'title_es' => mb_substr((string) ($d['title_es'] ?? ''), 0, 120) ?: null,
            'button_fa' => $s('button_fa', 100), 'button_en' => $s('button_en', 100), 'button_es' => $s('button_es', 100),
            'success_fa' => $s('success_fa'), 'success_en' => $s('success_en'), 'success_es' => $s('success_es'),
            'error_fa' => $s('error_fa', 300), 'error_en' => $s('error_en', 300), 'error_es' => $s('error_es', 300),
            'note_fa' => $s('note_fa', 300), 'note_en' => $s('note_en', 300), 'note_es' => $s('note_es', 300),
            'email_to' => mb_substr(trim((string) ($body['email_to'] ?? '')), 0, 500) ?: null, 'notify' => $this->bool('notify'), 'enabled' => $this->bool('enabled'),
        ];
        // Several recipients allowed ("a@x.com, b@y.com"); everything that is not a valid address is rejected.
        $recipients = \App\Core\Mail::recipients((string) $data['email_to']);
        $typed = $data['email_to'] !== null ? count(array_filter(preg_split('/[,;\s]+/u', (string) $data['email_to']), static fn (string $p): bool => trim($p) !== '')) : 0;
        if ($typed > count($recipients) || ($data['notify'] && !$recipients)) {
            $this->back($typed > count($recipients) ? 'نشانی ایمیل گیرنده(ها) معتبر نیست؛ نشانی‌ها را با کاما جدا کنید.' : 'برای ارسال اعلان ایمیل، یک نشانی ایمیل معتبر وارد کنید.', [], $body);
        }
        if ($recipients && mb_strlen(implode(', ', $recipients)) > 200) {
            $this->back('طول فهرست ایمیل‌های گیرنده از حد مجاز (۲۰۰ کاراکتر) بیشتر است؛ نشانی‌های کمتری وارد کنید.', [], $body);
        }
        $data['email_to'] = $recipients ? implode(', ', $recipients) : null;
        // field rows are replaced as a whole; a row error is stored under the row's own input name so it shows next to that field
        $fields = [];
        $fieldErrors = [];
        $seenNames = [];
        foreach ((array) ($body['fields'] ?? []) as $i => $fd) {
            if (!is_array($fd)) {
                continue;
            }
            // lower-case first: upper-case letters would otherwise be replaced as "unknown" characters (FirstName → _irst_ame)
            $name = (string) preg_replace('/[^a-z0-9_]/', '_', strtolower(trim((string) ($fd['name'] ?? ''))));
            $label = is_array($fd['label'] ?? null) ? $fd['label'] : $fd; // label[fa|en|es] from the form
            $labelFa = trim((string) ($label['fa'] ?? $label['label_fa'] ?? ''));
            if ($name === '' || $labelFa === '') {
                if ($name === '') {
                    $fieldErrors['fields[' . $i . '][name]'] = 'نام فیلد را وارد کنید (حروف انگلیسی) یا این ردیف را حذف کنید.';
                }
                if ($labelFa === '') {
                    $fieldErrors['fields[' . $i . '][label]'] = 'برچسب فارسی این فیلد را وارد کنید یا این ردیف را حذف کنید.';
                }
                continue;
            }
            $type = (string) ($fd['type'] ?? 'text');
            $type = array_key_exists($type, self::TYPES) ? $type : 'text';
            $options = null;
            if (in_array($type, self::OPTION_TYPES, true)) {
                $list = [];
                // one option per line: value|Persian label|English label|Spanish label (a "|" inside the Spanish label stays part of it)
                foreach (preg_split('/\r\n|\n|\r/', (string) ($fd['options'] ?? '')) as $line) {
                    $parts = array_map('trim', explode('|', $line, 4));
                    foreach ($parts as $pi => $pv) {
                        if ($pi < 3) { $parts[$pi] = str_replace('|', ' / ', $pv); }
                    }
                    if (($parts[0] ?? '') === '') {
                        continue;
                    }
                    $list[] = ['value' => mb_substr($parts[0], 0, 100), 'label_fa' => mb_substr($parts[1] ?? $parts[0], 0, 200), 'label_en' => mb_substr($parts[2] ?? '', 0, 200) ?: null, 'label_es' => mb_substr($parts[3] ?? '', 0, 200) ?: null];
                }
                if (!$list) {
                    $fieldErrors['fields[' . $i . '][options]'] = 'فیلد «' . $labelFa . '» از نوع فهرست انتخاب است ولی گزینه‌ای ندارد؛ حداقل یک گزینه بنویسید.';
                }
                $options = json_encode($list, JSON_UNESCAPED_UNICODE);
            }
            if (isset($seenNames[$name])) {
                $fieldErrors['fields[' . $i . '][name]'] = 'نام فیلد «' . $name . '» دو بار استفاده شده؛ هر فیلد باید نام یکتایی داشته باشد (در غیر این صورت مقدار یکی از آن‌ها از بین می‌رود).';
            }
            $seenNames[$name] = true;
            $ac = (string) ($fd['autocomplete'] ?? '');
            $ph = is_array($fd['placeholder'] ?? null) ? $fd['placeholder'] : $fd;
            $fields[] = [
                'name' => mb_substr($name, 0, 60), 'type' => $type, 'label_fa' => mb_substr($labelFa, 0, 200), 'label_en' => mb_substr(trim((string) ($label['en'] ?? $label['label_en'] ?? '')), 0, 200) ?: null, 'label_es' => mb_substr(trim((string) ($label['es'] ?? $label['label_es'] ?? '')), 0, 200) ?: null,
                'placeholder_fa' => mb_substr(trim((string) ($ph['fa'] ?? $ph['placeholder_fa'] ?? '')), 0, 200) ?: null, 'placeholder_en' => mb_substr(trim((string) ($ph['en'] ?? $ph['placeholder_en'] ?? '')), 0, 200) ?: null,
                'placeholder_es' => mb_substr(trim((string) ($ph['es'] ?? $ph['placeholder_es'] ?? '')), 0, 200) ?: null,
                'required' => !empty($fd['required']) ? 1 : 0, 'wide' => !empty($fd['wide']) ? 1 : 0,
                'autocomplete' => array_key_exists($ac, self::AUTOCOMPLETE) ? ($ac ?: null) : null, 'options' => $options,
            ];
        }
        if ($fieldErrors) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $fieldErrors + $errors, $body);
        }
        $fid = $id;
        Database::transaction(static function () use ($isNew, $key, &$fid, $data, $fields): void {
            if ($isNew) {
                $data['key'] = $key;
                $fid = Database::insert('forms', $data);
            } else {
                Database::update('forms', $data, 'id = ?', [$fid]);
                Database::delete('form_fields', 'form_id = ?', [$fid]);
            }
            foreach ($fields as $i => $f) {
                Database::insert('form_fields', ['form_id' => $fid, 'sort' => $i] + $f);
            }
        });
        $this->audit($isNew ? 'create' : 'update', 'form', (string) $fid, ['title' => $data['title_fa'], 'fields' => count($fields)]);
        $this->bump();
        $this->redirect(admin_url('forms/' . $fid), $isNew ? 'فرم جدید ساخته شد.' : 'فرم ذخیره شد.');
    }

    private function delete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM forms WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'فرم پیدا نشد.');
        }
        if (in_array($row['key'], ['contact', 'partner'], true)) {
            $this->back('فرم‌های «تماس با ما» و «درخواست همکاری» بخشی از ساختار سایت هستند و قابل حذف نیستند؛ در عوض می‌توانید آن‌ها را غیرفعال یا ویرایش کنید.');
        }
        Database::delete('forms', 'id = ?', [$id]);
        $this->audit('delete', 'form', (string) $id, ['title' => $row['title_fa']]);
        $this->bump();
        $this->redirect(admin_url('forms'), 'فرم حذف شد.');
    }
}
