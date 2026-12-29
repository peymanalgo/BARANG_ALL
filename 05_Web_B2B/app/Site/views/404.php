<?php
declare(strict_types=1);
/** @var App\Site\SiteData $sd */
use App\Core\Database;
$latest = Database::fetchAll("SELECT slug, title_fa, title_en FROM pages WHERE status = 'published' ORDER BY sort, id LIMIT 8");
?>
<section class="sec wrap" style="min-height:50vh"><div class="section-head"><div><div class="ey">404</div><h2><span data-lang-only="fa" lang="fa" dir="rtl">صفحه‌ای که دنبالش بودید پیدا نشد.</span><span data-lang-only="en" lang="en" dir="ltr">The page you were looking for could not be found.</span></h2></div><p><span data-lang-only="fa" lang="fa" dir="rtl">می‌توانید به صفحه اصلی برگردید یا از منوها ادامه دهید.</span><span data-lang-only="en" lang="en" dir="ltr">You can go back to the home page or continue from the menu.</span></p></div><?php if ($latest): ?><div class="ey" style="margin-top:24px"><span data-lang-only="fa" lang="fa" dir="rtl">صفحات:</span><span data-lang-only="en" lang="en" dir="ltr">Pages:</span></div><ul style="columns:2;padding-inline-start:20px"><?php foreach ($latest as $p): ?><li><a href="/<?= e($p['slug']) ?>"><span data-lang-only="fa" lang="fa" dir="rtl"><?= e($p['title_fa']) ?></span><span data-lang-only="en" lang="en" dir="ltr"><?= e($p['title_en'] ?: $p['title_fa']) ?></span></a></li><?php endforeach; ?></ul><?php endif; ?></section>
