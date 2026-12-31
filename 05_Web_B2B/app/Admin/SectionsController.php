<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\Router;

/** Home page chapters: order, names, anchor and colour. */
final class SectionsController extends Controller
{
    protected string $perm = 'sections';
    protected string $title = 'فصل‌ها و ترتیب بخش‌ها';
    protected string $nav = 'sections';

    public function routes(Router $router): void
    {
        $router->get('/sections', fn () => $this->index());
        $router->post('/sections', fn () => $this->save());
    }

    private function index(): void
    {
        $this->protect();
        $this->render('sections/index', ['rows' => Database::fetchAll('SELECT * FROM sections ORDER BY sort, id')]);
    }

    private function save(): void
    {
        $this->protect('edit');
        $rows = (array) $this->req->input('rows', []);
        $order = array_filter(array_map('intval', explode(',', $this->req->string('order'))));
        $n = 0;
        Database::transaction(static function () use ($rows, $order, &$n): void {
            $pos = array_flip($order);
            foreach (Database::fetchAll('SELECT id FROM sections') as $r) {
                $id = (int) $r['id'];
                $in = $rows[$id] ?? [];
                $data = [
                    'title_fa' => mb_substr(trim((string) ($in['title_fa'] ?? '')), 0, 120),
                    'chapter_fa' => mb_substr(trim((string) ($in['chapter_fa'] ?? '')), 0, 120),
                    'chapter_en' => mb_substr(trim((string) ($in['chapter_en'] ?? '')), 0, 120),
                    'chapter_es' => mb_substr(trim((string) ($in['chapter_es'] ?? '')), 0, 120),
                    'accent' => preg_match('/^#[0-9a-fA-F]{3,8}$/', (string) ($in['accent'] ?? '')) ? (string) $in['accent'] : null,
                    // the anchor is fixed (shown read-only; menus and buttons of the site link to it) and is never written here
                    'enabled' => !empty($in['enabled']) ? 1 : 0,
                    'sort' => isset($pos[$id]) ? $pos[$id] + 1 : 999,
                ];
                $n += Database::update('sections', $data, 'id = ?', [$id]);
            }
        });
        $this->bump();
        $this->audit('update', 'section');
        $this->redirect(admin_url('sections'), 'فصل‌ها با موفقیت ذخیره شدند.');
    }
}
