<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Audit;
use App\Core\Router;
use App\Core\Visits;

/** Visitor statistics: hits per day / per page collected on the public site (bots counted separately). */
final class VisitsController extends Controller
{
    protected string $perm = 'stats';
    protected string $title = 'آمار بازدید';
    protected string $nav = 'visits';

    public function routes(Router $router): void
    {
        $router->get('/visits', fn () => $this->index());
        $router->post('/visits/reset', fn () => $this->reset());
    }

    private function index(): void
    {
        $this->protect();
        $range = (int) $this->req->query('range', 30);
        if (!in_array($range, [7, 30, 90], true)) {
            $range = 30;
        }
        $days = Visits::days($range);
        $max = max(1, max(array_column($days, 'hits')));
        $barW = 100 / $range;
        $bars = '';
        $i = 0;
        foreach ($days as $d) {
            $h = $d['hits'] / $max * 80;
            $botH = min(80 - $h, $d['bots'] / $max * 80);
            $x = $i * $barW;
            $w = max(0.6, $barW - 1.2);
            $bars .= '<rect x="' . round($x, 2) . '" y="' . round(96 - $h, 2) . '" width="' . round($w, 3) . '" height="' . round($h, 2) . '" rx="0.8"><title>' . h($d['label'] . ': ' . fa_num($d['hits']) . ' بازدید') . '</title></rect>';
            if ($botH > 0) {
                $bars .= '<rect class="bot" x="' . round($x, 2) . '" y="' . round(96 - $h - $botH, 2) . '" width="' . round($w, 3) . '" height="' . round($botH, 2) . '" rx="0.8"><title>' . h($d['label'] . ': ' . fa_num($d['bots']) . ' ربات') . '</title></rect>';
            }
            $i++;
        }
        $labels = array_values($days);
        $first = reset($labels);
        $last = end($labels);
        $this->render('visits/index', [
            'range' => $range, 'summary' => Visits::summary(), 'totalHits' => array_sum(array_column($days, 'hits')),
            'avg' => (int) round(array_sum(array_column($days, 'hits')) / $range),
            'top' => Visits::topPages($range, 12), 'bars' => $bars, 'max' => $max, 'firstLabel' => $first['label'], 'lastLabel' => $last['label'],
        ]);
    }

    private function reset(): void
    {
        $this->protect('edit');
        Visits::reset();
        Audit::log('delete', 'stats', null);
        $this->redirect(admin_url('visits'), 'آمار بازدید صفر شد.');
    }
}
