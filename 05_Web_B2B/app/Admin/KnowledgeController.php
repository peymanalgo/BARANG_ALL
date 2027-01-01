<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;
use App\Core\Sanitize;

/** Knowledge base (دانشنامه): topics (research records) with reading links and references, and encyclopedia terms. */
final class KnowledgeController extends Controller
{
    protected string $perm = 'knowledge';
    protected string $title = 'دانشنامه و مجله';
    protected string $nav = 'knowledge';

    private const PER_PAGE = 50;

    public function routes(Router $router): void
    {
        $router->get('/knowledge', fn () => $this->topics());
        $router->post('/knowledge/reorder', fn () => $this->reorderTopics());
        $router->get('/knowledge/new', fn () => $this->topicForm(null));
        $router->post('/knowledge', fn () => $this->topicSave(null));
        $router->get('/knowledge/terms', fn () => $this->terms());
        $router->get('/knowledge/terms/new', fn () => $this->termForm(null));
        $router->post('/knowledge/terms', fn () => $this->termSave(null));
        $router->get('/knowledge/terms/{id:[a-zA-Z0-9_-]+}', fn (array $p) => $this->termForm((string) $p['id']));
        $router->post('/knowledge/terms/{id:[a-zA-Z0-9_-]+}', fn (array $p) => $this->termSave((string) $p['id']));
        $router->post('/knowledge/terms/{id:[a-zA-Z0-9_-]+}/delete', fn (array $p) => $this->termDelete((string) $p['id']));
        $router->get('/knowledge/{id:[a-zA-Z0-9_-]+}', fn (array $p) => $this->topicForm((string) $p['id']));
        $router->post('/knowledge/{id:[a-zA-Z0-9_-]+}', fn (array $p) => $this->topicSave((string) $p['id']));
        $router->post('/knowledge/{id:[a-zA-Z0-9_-]+}/delete', fn (array $p) => $this->topicDelete((string) $p['id']));
    }

    /* ------------------------------------------------------------------ topics */

    private function topics(): void
    {
        $this->protect();
        $rows = Database::fetchAll('SELECT t.*, (SELECT COUNT(*) FROM kb_terms x WHERE x.topic_id = t.id) AS terms, (SELECT COUNT(*) FROM kb_terms x WHERE x.topic_id = t.id AND x.enabled = 1) AS terms_on, (SELECT COUNT(*) FROM kb_reading r WHERE r.topic_id = t.id) AS reading, (SELECT COUNT(*) FROM kb_references f WHERE f.topic_id = t.id) AS refs FROM kb_topics t ORDER BY t.sort, t.id');
        $this->render('knowledge/topics', ['rows' => $rows]);
    }

    private function reorderTopics(): void
    {
        $this->protect('edit');
        $ids = array_values(array_filter(array_map('trim', explode(',', $this->str('order')))));
        $n = 0;
        foreach ($ids as $i => $id) {
            $n += Database::exec('UPDATE kb_topics SET sort = ? WHERE id = ?', [$i + 1, $id]);
        }
        $this->bump();
        $this->audit('reorder', 'kb_topic');
        $this->redirect(admin_url('knowledge'), 'ترتیب موضوعات ذخیره شد.');
    }

    private function topicForm(?string $id): void
    {
        $this->protect();
        $row = $id ? Database::fetch('SELECT * FROM kb_topics WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'موضوع پیدا نشد.');
        }
        $reading = $id ? Database::fetchAll('SELECT * FROM kb_reading WHERE topic_id = ? ORDER BY sort, id', [$id]) : [];
        $references = $id ? Database::fetchAll('SELECT * FROM kb_references WHERE topic_id = ? ORDER BY sort, id', [$id]) : [];
        $terms = $id ? Database::fetchAll('SELECT id, title_fa, title_en, title_es, enabled FROM kb_terms WHERE topic_id = ? ORDER BY sort, id', [$id]) : [];
        // reading links may point at a term of any topic (the prototype does this for several research records)
        $allTerms = Database::fetchAll('SELECT x.id, x.topic_id, x.title_fa, x.title_en, k.title_fa AS topic_fa, k.title_en AS topic_en, k.sort AS topic_sort FROM kb_terms x JOIN kb_topics k ON k.id = x.topic_id ORDER BY k.sort, k.id, x.sort, x.id');
        $this->title = $row ? 'ویرایش موضوع: ' . str_limit(Sanitize::text((string) $row['title_fa']), 40) : 'موضوع جدید';
        $this->render('knowledge/topic', ['row' => $row, 'reading' => $reading, 'references' => $references, 'terms' => $terms, 'allTerms' => $allTerms]);
    }

    private function topicSave(?string $id): void
    {
        $this->protect('edit');
        $body = $this->body();
        $isNew = $id === null;
        $slug = strtolower(trim((string) ($body['id'] ?? '')));
        if ($isNew) {
            [$ok, $d, $errors] = $this->validate(['id' => $slug, 'title_fa' => (string) ($body['title_fa'] ?? ''), 'title_en' => (string) ($body['title_en'] ?? ''), 'title_es' => (string) ($body['title_es'] ?? '')],
                ['id' => 'required|slug|max:40', 'title_fa' => 'required|max:500', 'title_en' => 'required|max:500', 'title_es' => 'nullable|max:500'], ['id' => 'شناسه موضوع', 'title_fa' => 'عنوان (فارسی)', 'title_en' => 'عنوان (انگلیسی)', 'title_es' => 'عنوان (اسپانیایی)']);
            if ($ok && Database::fetch('SELECT id FROM kb_topics WHERE id = ?', [$slug])) {
                $ok = false;
                $errors['id'] = 'این شناسه قبلاً استفاده شده است.';
            }
            if (!$ok) {
                $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $body);
            }
        } else {
            if (!Database::fetch('SELECT id FROM kb_topics WHERE id = ?', [$id])) {
                HttpException::abort(404, 'موضوع پیدا نشد.');
            }
            [$ok, $d, $errors] = $this->validate(['title_fa' => (string) ($body['title_fa'] ?? ''), 'title_en' => (string) ($body['title_en'] ?? ''), 'title_es' => (string) ($body['title_es'] ?? '')], ['title_fa' => 'required|max:500', 'title_en' => 'required|max:500', 'title_es' => 'nullable|max:500'], ['title_fa' => 'عنوان (فارسی)', 'title_en' => 'عنوان (انگلیسی)', 'title_es' => 'عنوان (اسپانیایی)']);
            if (!$ok) {
                $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $body);
            }
        }
        $titleFa = mb_substr($this->html('title_fa', 'inline'), 0, 500);
        $titleEn = mb_substr($this->html('title_en', 'inline'), 0, 500);
        $titleEs = mb_substr($this->html('title_es', 'inline'), 0, 500);
        // browser title = English title + Persian title without its embedded English terms (as in the prototype data)
        $faPlain = Sanitize::text((string) preg_replace('#<bdi\b[^>]*>.*?</bdi>#us', '', $titleFa));
        $s = static fn (string $k, int $max = 1000): ?string => (mb_substr(trim((string) ($body[$k] ?? '')), 0, $max) ?: null);
        $data = [
            'title_fa' => $titleFa, 'title_en' => $titleEn, 'title_es' => $titleEs ?: null,
            'data_title' => mb_substr(trim(Sanitize::text($titleEn) . ' ' . $faPlain), 0, 300) ?: null,
            'article_fa' => $this->html('article_fa') ?: null, 'article_en' => $this->html('article_en') ?: null, 'article_es' => $this->html('article_es') ?: null,
            'reading_label_fa' => $s('reading_label_fa', 200), 'reading_label_en' => $s('reading_label_en', 200), 'reading_label_es' => $s('reading_label_es', 200),
            'references_label_fa' => $s('references_label_fa', 100), 'references_label_en' => $s('references_label_en', 100), 'references_label_es' => $s('references_label_es', 100),
            'index_note_fa' => $s('index_note_fa', 500), 'index_note_en' => $s('index_note_en', 500), 'index_note_es' => $s('index_note_es', 500),
            'enabled' => $this->bool('enabled'), 'updated_at' => now(),
        ];
        // related reading and references: a row left completely empty is dropped without a word; a row with something in it
        // that cannot be saved (no term to point at, no safe address) sends the whole form back naming the rows, nothing is saved yet
        $hasText = static fn (array $r): bool => array_filter(['fa', 'en', 'es'], static fn (string $k) => trim((string) ($r[$k] ?? '')) !== '') !== [];
        $readingRows = [];
        $badReading = 0;
        foreach ((array) ($body['reading'] ?? []) as $r) {
            if (!is_array($r)) {
                continue;
            }
            $target = trim((string) ($r['target'] ?? ''));
            if ($target === '' && !$hasText($r)) {
                continue;
            }
            if ($target === '' || !Database::fetch('SELECT id FROM kb_terms WHERE id = ?', [$target])) {
                $badReading++;
                continue;
            }
            $readingRows[] = ['target' => mb_substr($target, 0, 40), 'fa' => mb_substr(trim((string) ($r['fa'] ?? '')), 0, 300) ?: null, 'en' => mb_substr(trim((string) ($r['en'] ?? '')), 0, 300) ?: null, 'es' => mb_substr(trim((string) ($r['es'] ?? '')), 0, 300) ?: null];
        }
        $refRows = [];
        $badRefs = 0;
        foreach ((array) ($body['references'] ?? []) as $r) {
            if (!is_array($r)) {
                continue;
            }
            $url = trim((string) ($r['url'] ?? ''));
            if ($url === '' && !$hasText($r)) {
                continue;
            }
            if ($url === '' || !Sanitize::safeUrl($url)) {
                $badRefs++;
                continue;
            }
            $refRows[] = ['url' => mb_substr($url, 0, 500), 'fa' => mb_substr(trim((string) ($r['fa'] ?? '')), 0, 300) ?: null, 'en' => mb_substr(trim((string) ($r['en'] ?? '')), 0, 300) ?: null, 'es' => mb_substr(trim((string) ($r['es'] ?? '')), 0, 300) ?: null];
        }
        if ($badReading || $badRefs) {
            $problems = [];
            if ($badReading) {
                $problems[] = fa_num($badReading) . ' ردیف از «مطالعه مرتبط» اصطلاح هدف معتبری ندارد';
            }
            if ($badRefs) {
                $problems[] = fa_num($badRefs) . ' ردیف از «منابع» نشانی معتبر (http یا https) ندارد';
            }
            $this->back(implode(' و ', $problems) . '. آن ردیف‌ها را اصلاح یا حذف کنید و دوباره ذخیره کنید؛ تا آن موقع هیچ‌چیز ذخیره نشده است.', [], $body);
        }
        $tid = $id ?? $slug;
        Database::transaction(static function () use ($isNew, $tid, &$data, $readingRows, $refRows): void {
            if ($isNew) {
                $data['id'] = $tid;
                $data['sort'] = (int) Database::value('SELECT COALESCE(MAX(sort), 0) + 1 FROM kb_topics');
                Database::insert('kb_topics', $data);
            } else {
                Database::update('kb_topics', $data, 'id = ?', [$tid]);
            }
            Database::delete('kb_reading', 'topic_id = ?', [$tid]);
            foreach ($readingRows as $i => $r) {
                Database::insert('kb_reading', ['topic_id' => $tid, 'sort' => $i] + $r);
            }
            Database::delete('kb_references', 'topic_id = ?', [$tid]);
            foreach ($refRows as $i => $r) {
                Database::insert('kb_references', ['topic_id' => $tid, 'sort' => $i] + $r);
            }
        });
        $this->audit($isNew ? 'create' : 'update', 'kb_topic', $tid, ['title' => Sanitize::text($titleFa)]);
        $this->bump();
        $this->redirect(admin_url('knowledge/' . $tid), $isNew ? 'موضوع جدید ساخته شد. اکنون اصطلاحات آن را اضافه کنید.' : 'موضوع ذخیره شد.');
    }

    private function topicDelete(string $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM kb_topics WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'موضوع پیدا نشد.');
        }
        Database::delete('kb_topics', 'id = ?', [$id]); // terms, reading links and references cascade
        $this->audit('delete', 'kb_topic', $id, ['title' => Sanitize::text((string) $row['title_fa'])]);
        $this->bump();
        $this->redirect(admin_url('knowledge'), 'موضوع همراه با اصطلاحاتش حذف شد.');
    }

    /* ------------------------------------------------------------------ terms */

    private function terms(): void
    {
        $this->protect();
        $q = trim((string) $this->req->query('q', ''));
        $topic = (string) $this->req->query('topic', '');
        $where = [];
        $params = [];
        if ($q !== '') {
            // % and _ are searched for literally
            $like = '%' . addcslashes($q, '%_\\') . '%';
            $where[] = '(t.title_fa LIKE ? OR t.title_en LIKE ? OR t.title_es LIKE ? OR t.id LIKE ?)';
            array_push($params, $like, $like, $like, $like);
        }
        if ($topic !== '' && Database::fetch('SELECT id FROM kb_topics WHERE id = ?', [$topic])) {
            $where[] = 't.topic_id = ?';
            $params[] = $topic;
        } else {
            $topic = '';
        }
        $w = $where ? implode(' AND ', $where) : '1=1';
        [$page, $offset] = $this->paging(self::PER_PAGE);
        $total = (int) Database::value('SELECT COUNT(*) FROM kb_terms t WHERE ' . $w, $params);
        $rows = Database::fetchAll('SELECT t.*, k.title_fa AS topic_fa, k.title_en AS topic_en FROM kb_terms t JOIN kb_topics k ON k.id = t.topic_id WHERE ' . $w . ' ORDER BY k.sort, k.id, t.sort, t.id LIMIT ' . self::PER_PAGE . ' OFFSET ' . $offset, $params);
        $topics = Database::fetchAll('SELECT id, title_fa, title_en, (SELECT COUNT(*) FROM kb_terms x WHERE x.topic_id = k.id) AS n FROM kb_topics k ORDER BY sort, id');
        $this->render('knowledge/terms', ['rows' => $rows, 'total' => $total, 'page' => $page, 'perPage' => self::PER_PAGE, 'q' => $q, 'topic' => $topic, 'topics' => $topics]);
    }

    private function termForm(?string $id): void
    {
        $this->protect();
        $row = $id ? Database::fetch('SELECT * FROM kb_terms WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'اصطلاح پیدا نشد.');
        }
        $topics = Database::fetchAll('SELECT id, title_fa, title_en FROM kb_topics ORDER BY sort, id');
        if (!$topics) {
            \App\Core\Session::flash('error', 'ابتدا یک موضوع بسازید؛ هر اصطلاح باید به یک موضوع تعلق داشته باشد.');
            redirect(admin_url('knowledge/new'));
        }
        $topicId = $row ? (string) $row['topic_id'] : (string) ($this->req->query('topic', $topics[0]['id']));
        $siblings = Database::fetchAll('SELECT id, title_fa, title_en FROM kb_terms WHERE topic_id = ? ORDER BY sort, id', [$topicId]);
        $this->title = $row ? 'ویرایش اصطلاح: ' . str_limit(Sanitize::text((string) $row['title_fa']), 40) : 'اصطلاح جدید';
        $this->render('knowledge/term', ['row' => $row, 'topics' => $topics, 'topicId' => $topicId, 'siblings' => $siblings]);
    }

    private function termSave(?string $id): void
    {
        $this->protect('edit');
        $body = $this->body();
        $topicId = trim((string) ($body['topic_id'] ?? ''));
        $topic = Database::fetch('SELECT id FROM kb_topics WHERE id = ?', [$topicId]);
        if (!$topic) {
            $this->back('موضوع انتخاب‌شده معتبر نیست.');
        }
        $titleFa = mb_substr($this->html('title_fa', 'inline'), 0, 500);
        $titleEn = mb_substr($this->html('title_en', 'inline'), 0, 500);
        $titleEs = mb_substr($this->html('title_es', 'inline'), 0, 500);
        if (Sanitize::text($titleFa) === '' && Sanitize::text($titleEn) === '') {
            $this->back('عنوان اصطلاح (فارسی یا انگلیسی) را وارد کنید.', [], $body);
        }
        $related = array_values(array_unique(array_filter(array_map('trim', preg_split('/[\s,]+/', (string) ($body['related'] ?? ''))))));
        $related = array_slice(array_filter($related, static fn ($r) => Database::fetch('SELECT id FROM kb_terms WHERE id = ?', [$r])), 0, 12);
        $data = [
            'topic_id' => $topicId, 'title_fa' => $titleFa ?: null, 'title_en' => $titleEn ?: null, 'title_es' => $titleEs ?: null,
            'draft_fa' => $this->html('draft_fa') ?: null, 'draft_en' => $this->html('draft_en') ?: null, 'draft_es' => $this->html('draft_es') ?: null,
            'related' => $related ? implode(' ', $related) : null, 'enabled' => $this->bool('enabled'), 'updated_at' => now(),
        ];
        if ($id) {
            if (!Database::fetch('SELECT id FROM kb_terms WHERE id = ?', [$id])) {
                HttpException::abort(404, 'اصطلاح پیدا نشد.');
            }
            Database::update('kb_terms', $data, 'id = ?', [$id]);
            $action = 'update';
        } else {
            $slug = strtolower(trim((string) ($body['id'] ?? '')));
            if ($slug === '') {
                $slug = 'kb-term-' . substr(md5($topicId . '|' . Sanitize::text($titleEn) . '|' . microtime(true)), 0, 10);
            }
            if (!preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $slug)) {
                $this->back('شناسه اصطلاح فقط می‌تواند شامل حروف کوچک انگلیسی، عدد و خط تیره باشد.', [], $body);
            }
            if (Database::fetch('SELECT id FROM kb_terms WHERE id = ?', [$slug])) {
                $this->back('این شناسه قبلاً استفاده شده است؛ شناسه دیگری وارد کنید یا آن را خالی بگذارید.', [], $body);
            }
            $data['id'] = $slug;
            $data['sort'] = (int) Database::value('SELECT COALESCE(MAX(sort), 0) + 1 FROM kb_terms WHERE topic_id = ?', [$topicId]);
            Database::insert('kb_terms', $data);
            $id = $slug;
            $action = 'create';
        }
        $this->audit($action, 'kb_term', $id, ['title' => Sanitize::text($titleFa)]);
        $this->bump();
        $this->redirect(admin_url('knowledge/terms/' . $id), $action === 'create' ? 'اصطلاح جدید ساخته شد.' : 'اصطلاح ذخیره شد.');
    }

    private function termDelete(string $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM kb_terms WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'اصطلاح پیدا نشد.');
        }
        Database::delete('kb_terms', 'id = ?', [$id]);
        // drop dangling links to it (reading links of topics, "related" lists of other terms)
        Database::delete('kb_reading', 'target = ?', [$id]);
        foreach (Database::fetchAll('SELECT id, related FROM kb_terms WHERE related LIKE ?', ['%' . $id . '%']) as $t) {
            $ids = array_values(array_diff(preg_split('/\s+/', (string) $t['related']), [$id]));
            Database::update('kb_terms', ['related' => $ids ? implode(' ', $ids) : null], 'id = ?', [$t['id']]);
        }
        $this->audit('delete', 'kb_term', $id, ['title' => Sanitize::text((string) $row['title_fa'])]);
        $this->bump();
        $this->redirect(admin_url('knowledge/terms'), 'اصطلاح حذف شد.');
    }
}
