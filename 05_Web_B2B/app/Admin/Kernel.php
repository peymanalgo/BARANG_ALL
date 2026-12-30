<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Auth;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Router;

/** Control panel entry point: /ADMIN (any letter case). */
final class Kernel
{
    public static function run(Request $req, string $path): void
    {
        require_once __DIR__ . '/helpers.php';
        Auth::touch();
        $router = new Router();
        $classes = ['AuthController', 'DashboardController', 'SettingsController', 'SectionsController', 'MenusController', 'PagesController', 'HeroController', 'StoryController',
            'FilmController', 'ProcessController', 'ServicesController', 'KnowledgeController', 'PartnershipController', 'FormsController', 'SubmissionsController', 'MediaController',
            'TranslationsController', 'UsersController', 'RolesController', 'AuditController', 'RedirectsController', 'VisitsController', 'SystemController', 'UpdateController'];
        foreach ($classes as $class) {
            $fq = __NAMESPACE__ . '\\' . $class;
            if (class_exists($fq)) {
                (new $fq())->routes($router);
            }
        }
        $router->dispatch($req->method, $path);
    }

    /** Error page inside the panel shell (403 / 404 / 405 …). */
    public static function error(HttpException $e): void
    {
        require_once __DIR__ . '/helpers.php';
        if (Request::wantsJson()) {
            Request::json(['ok' => false, 'message' => $e->getMessage(), 'status' => $e->status] + (!Auth::check() ? ['login' => true] : []), $e->status);
        }
        if (!Auth::check()) {
            redirect('/ADMIN/login?next=' . rawurlencode($_SERVER['REQUEST_URI'] ?? '/ADMIN'));
        }
        $data = [
            'req' => Request::capture(), 'title' => 'خطا ' . fa_num($e->status), 'nav' => '', 'user' => Auth::user(), 'old' => [], 'errors' => [], 'flashOk' => null, 'flashError' => null,
            'can' => static fn (string $p): bool => Auth::can($p), 'status' => $e->status, 'message' => $e->getMessage(), 'csrf' => $e->kind === 'csrf',
        ];
        $GLOBALS['admin_nav_active'] = '';
        $GLOBALS['admin_old'] = [];
        $GLOBALS['admin_errors'] = [];
        $GLOBALS['admin_flash_ok'] = $GLOBALS['admin_flash_error'] = null;
        $content = \App\Core\View::fetch('admin:error', $data);
        \App\Core\View::render('admin:layout', $data + ['content' => $content, 'view' => 'error']);
    }
}
