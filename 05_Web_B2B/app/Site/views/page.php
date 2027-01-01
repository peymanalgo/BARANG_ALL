<?php
/**
 * A CMS page. @var App\Site\SiteData $sd @var array $page @var bool $preview
 * The prototype has no inner-page template; this one keeps its typographic style (section head, 820px text column).
 */
use App\Core\Sanitize;

$image = trim((string) ($page['image'] ?? ''));
$image = $image !== '' && (Sanitize::safeUrl($image) || preg_match('#^media/#', $image)) ? $image : '';
$full = ($page['template'] ?? 'default') === 'full';
?>
<?php if (!empty($preview)): ?>
<div class="preview-bar" dir="rtl">این یک پیش‌نمایش از پیش‌نویس است و برای بازدیدکنندگان نمایش داده نمی‌شود.<a href="/ADMIN/pages/<?= (int) $page['id'] ?>">بازگشت به ویرایش</a></div>
<?php endif; ?>
<article class="sec wrap page-template<?= $full ? ' page-full' : '' ?>"><header class="section-head page-head"><div><div class="ey"><?= e($sd->tx('site', 'company')) ?></div><h1><span data-lang-only="fa" lang="fa" dir="rtl"><?= e($page['title']) ?></span><span data-lang-only="en" lang="en" dir="ltr" data-lang-hide="es"><?= e($page['title_en'] ?: $page['title_fa']) ?></span><span data-lang-only="es" lang="es" dir="ltr"><?= e(($page['title_es'] ?? '') ?: ($page['title_en'] ?: $page['title_fa'])) ?></span></h1></div></header><?php if ($image !== ''): ?><figure class="page-image"><img src="<?= h(media_url($image)) ?>" alt="<?= e($page['title']) ?>" loading="lazy"/></figure><?php endif; ?><div class="page-body"><?php
// The three language versions of the text. A form shortcode ([form:key]) is rendered once — in the first block — and the
// other blocks only get a slot for it; forms.js moves the form into the slot of the language being shown.
$bodies = ['fa' => (string) $page['body_fa'], 'en' => (string) ($page['body_en'] ?: $page['body_fa']), 'es' => (string) (($page['body_es'] ?? '') ?: ($page['body_en'] ?: $page['body_fa']))];
foreach ($bodies as $l => $html): ?><div data-lang-only="<?= $l ?>" lang="<?= $l ?>" dir="<?= $l === 'fa' ? 'rtl' : 'ltr' ?>"<?= $l === 'en' ? ' data-lang-hide="es"' : '' ?>><?= \App\Site\Site::bodyHtml($html, $sd, $l === 'fa') ?></div><?php endforeach; ?></div></article>
