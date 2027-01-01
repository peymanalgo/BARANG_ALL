<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;
use App\Core\Sanitize;

/** Navigation menus and their items (tree with parent support). */
final class MenusController extends Controller
{
    protected string $perm = 'menu';
    protected string $title = 'منوها';
    protected string $nav = 'menu';

    public function routes(Router $router): void
    {
        $router->get('/menus', fn () => $this->index());
        $router->get('/menus/{id}', fn (array $p) => $this->show((int) $p['id']));
        $router->post('/menus/{id}/items', fn (array $p) => $this->addItem((int) $p['id']));
        $router->post('/menus/items/{id}', fn (array $p) => $this->updateItem((int) $p['id']));
    }

    private function index(): void
    {
        $this->protect();
        $menus = Database::fetchAll('SELECT m.*, (SELECT COUNT(*) FROM menu_items i WHERE i.menu_id = m.id) AS n FROM menus m ORDER BY m.id');
        $this->render('menus/index', ['menus' => $menus]);
    }

    private function show(int $id): void
    {
        $this->protect();
        $menu = Database::fetch('SELECT * FROM menus WHERE id = ?', [$id]);
        if (!$menu) {
            HttpException::abort(404, 'منو پیدا نشد.');
        }
        $items = Database::fetchAll('SELECT * FROM menu_items WHERE menu_id = ? ORDER BY sort, id', [$id]);
        $this->title = 'منوی «' . $menu['name'] . '»';
        $this->render('menus/show', ['menu' => $menu, 'items' => $items]);
    }

    private function itemData(int $menuId, ?int $id = null): array
    {
        $body = $this->req->body;
        $url = trim((string) ($body['url'] ?? ''));
        $target = (string) ($body['target'] ?? '');
        return [
            'title_fa' => mb_substr(trim((string) ($body['title_fa'] ?? '')), 0, 255),
            'title_en' => mb_substr(trim((string) ($body['title_en'] ?? '')), 0, 255) ?: null,
            'title_es' => mb_substr(trim((string) ($body['title_es'] ?? '')), 0, 255) ?: null,
            'url' => mb_substr($url, 0, 500),
            'target' => $target === '_blank' ? '_blank' : '',
            'enabled' => !empty($body['enabled']) ? 1 : 0,
            'parent_id' => isset($body['parent_id']) && (int) $body['parent_id'] > 0 && (int) $body['parent_id'] !== $id ? (int) $body['parent_id'] : null,
            'menu_id' => $menuId,
        ];
    }

    private function validateUrl(string $url, string $titleFa): void
    {
        if ($titleFa === '') {
            throw new \InvalidArgumentException('عنوان فارسی آیتم منو الزامی است.');
        }
        if ($url !== '' && $url[0] !== '#' && $url[0] !== '/' && !Sanitize::safeUrl($url)) {
            throw new \InvalidArgumentException('نشانی آیتم منو معتبر نیست (نشانی نسبی مثل /about یا نشانی کامل https://…).');
        }
    }

    /** The site shows two levels (an item and its sub-items): a parent must be a top-level item of the same menu. */
    private function checkParent(int $menuId, ?int $parentId, ?int $id): void
    {
        if (!$parentId) {
            return;
        }
        if (!Database::fetch('SELECT id FROM menu_items WHERE id = ? AND menu_id = ? AND parent_id IS NULL', [$parentId, $menuId])) {
            throw new \InvalidArgumentException('والد انتخاب‌شده در این منو نیست یا خودش زیرمنو است؛ منوهای سایت دو سطح دارند (آیتم و زیرمنو).');
        }
        if ($id && (int) Database::value('SELECT COUNT(*) FROM menu_items WHERE parent_id = ?', [$id])) {
            throw new \InvalidArgumentException('این آیتم خودش زیرمنو دارد و نمی‌تواند زیرمنوی آیتم دیگری باشد؛ اول زیرمنوهای آن را به سطح اصلی برگردانید.');
        }
    }

    private function addItem(int $menuId): void
    {
        $this->protect('edit');
        if (!Database::fetch('SELECT id FROM menus WHERE id = ?', [$menuId])) {
            HttpException::abort(404);
        }
        try {
            $data = $this->itemData($menuId);
            $this->validateUrl((string) $data['url'], (string) $data['title_fa']);
            $this->checkParent($menuId, $data['parent_id'] ? (int) $data['parent_id'] : null, null);
            $data['sort'] = (int) Database::value('SELECT COALESCE(MAX(sort), 0) + 1 FROM menu_items WHERE menu_id = ?', [$menuId]);
            Database::insert('menu_items', $data);
        } catch (\InvalidArgumentException $e) {
            $this->back($e->getMessage(), [$e->getMessage()], $this->body());
        }
        $this->bump();
        $this->audit('create', 'menu_item', (string) Database::pdo()->lastInsertId(), ['menu' => $menuId]);
        $this->redirect(admin_url('menus/' . $menuId), 'آیتم جدید به منو اضافه شد.');
    }

    private function updateItem(int $id): void
    {
        $this->protect('edit');
        $item = Database::fetch('SELECT * FROM menu_items WHERE id = ?', [$id]);
        if (!$item) {
            HttpException::abort(404, 'آیتم منو پیدا نشد.');
        }
        $menuId = (int) $item['menu_id'];
        $url = admin_url('menus/' . $menuId);
        if ($this->req->input('delete')) {
            // children of the removed item move up to the top level instead of disappearing
            Database::update('menu_items', ['parent_id' => null], 'parent_id = ?', [$id]);
            Database::delete('menu_items', 'id = ?', [$id]);
            $this->bump();
            $this->audit('delete', 'menu_item', (string) $id, ['title' => $item['title_fa']]);
            $this->redirect($url, 'آیتم حذف شد.');
        }
        $dir = (string) $this->req->input('move', '');
        if ($dir === 'up' || $dir === 'down') {
            $op = $dir === 'up' ? '<' : '>';
            $order = $dir === 'up' ? 'DESC' : 'ASC';
            $sibling = Database::fetch('SELECT id, sort FROM menu_items WHERE menu_id = ? AND parent_id <=> ? AND sort ' . $op . ' ? ORDER BY sort ' . $order . ', id ' . $order . ' LIMIT 1', [$menuId, $item['parent_id'], $item['sort']]);
            if ($sibling) {
                Database::transaction(static function () use ($item, $sibling): void {
                    Database::update('menu_items', ['sort' => -1], 'id = ?', [(int) $item['id']]);
                    Database::update('menu_items', ['sort' => (int) $item['sort']], 'id = ?', [(int) $sibling['id']]);
                    Database::update('menu_items', ['sort' => (int) $sibling['sort']], 'id = ?', [(int) $item['id']]);
                });
                $this->bump();
            }
            $this->redirect($url);
        }
        try {
            $data = $this->itemData($menuId, $id);
            $this->validateUrl((string) $data['url'], (string) $data['title_fa']);
            // the parent has to be a top-level item of this menu (an item can never become its own descendant that way)
            $this->checkParent($menuId, $data['parent_id'] ? (int) $data['parent_id'] : null, $id);
        } catch (\InvalidArgumentException $e) {
            $this->back($e->getMessage(), [$e->getMessage()], $this->body() + ['item_' . $id => $this->body()]);
        }
        Database::update('menu_items', $data, 'id = ?', [$id]);
        $this->bump();
        $this->audit('update', 'menu_item', (string) $id, ['title' => $data['title_fa']]);
        $this->redirect($url, 'آیتم منو ذخیره شد.');
    }
}
