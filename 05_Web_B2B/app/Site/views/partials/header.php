<?php
/** @var App\Site\SiteData $sd @var bool $isHome */
use App\Core\Database;
use App\Core\Sanitize;

$link = static function (string $url) use ($isHome): string {
    $url = trim($url);
    if ($url === '') {
        return '#';
    }
    if ($url[0] === '#' && !$isHome) {
        return '/' . $url;
    }
    return Sanitize::safeUrl($url) ? h($url) : '#';
};
$showLocales = (bool) $sd->s('header', 'show_locales', 1);
$ctaAction = (string) $sd->s('header', 'cta_action', 'dialog');
$ctaLabel = $sd->tx('header', 'cta_label');
$ctaArrow = '<span>' . h($sd->s('header', 'cta_arrow', '↖')) . '</span>';
// "dialog" opens the partnership form; any other action is a plain link (anchor or URL). Without an enabled partnership
// form the dialog would open empty, so the button then leads to the contact section instead.
$partnerForm = (bool) Database::fetch("SELECT id FROM forms WHERE `key` = 'partner' AND enabled = 1");
$cta = $ctaAction === 'dialog' && $partnerForm
    ? '<button type="button" class="btn gold partner">' . h($ctaLabel) . ' ' . $ctaArrow . '</button>'
    : '<a class="btn gold" href="' . ($ctaAction === 'dialog' ? ($isHome ? '#contact' : '/#contact') : $link((string) $sd->s('header', 'cta_url', '#'))) . '">' . h($ctaLabel) . ' ' . $ctaArrow . '</a>';
?>
<div class="top"><div class="wrap"><span><?= e($sd->tx('header', 'topbar_right')) ?></span><span class="lat"><?= e($sd->tx('header', 'topbar_left')) ?></span></div></div>
<header class="mast"><div class="wrap"><a class="brand" href="<?= $isHome ? '#home' : '/#home' ?>"><img alt="<?= e($sd->tx('site', 'logo_alt', 'BARANG Co.')) ?>" src="<?= h(media_url($sd->s('header', 'logo'))) ?>"/><small><?= e($sd->tx('header', 'brand_text')) ?></small></a><nav aria-label="<?= e($sd->tx('header', 'nav_aria')) ?>"><?php foreach ($sd->menu('main') as $item): ?><?php $itemAttrs = ($item['target'] ? ' target="_blank" rel="noopener"' : ''); ?><?php if (!$item['children']): ?><a href="<?= $link((string) $item['url']) ?>"<?= $itemAttrs ?>><?= e($item['title']) ?></a><?php else: ?><span class="nav-has-sub"><a href="<?= $link((string) $item['url']) ?>"<?= $itemAttrs ?> aria-haspopup="true"><?= e($item['title']) ?></a><span class="nav-sub"><?php foreach ($item['children'] as $child): ?><a href="<?= $link((string) $child['url']) ?>"<?= $child['target'] ? ' target="_blank" rel="noopener"' : '' ?>><?= e($child['title']) ?></a><?php endforeach; ?></span></span><?php endif; ?><?php endforeach; ?></nav><button aria-controls="mobile-nav" aria-expanded="false" class="menu"><?= e($sd->tx('header', 'menu_label')) ?></button><?php if ($ctaLabel !== ''): ?><?= $cta ?><?php endif; ?><?php if ($showLocales): ?><div class="locale-switch" role="group" aria-label="Language / زبان"><button type="button" data-locale="fa" lang="fa" title="فارسی" aria-label="فارسی" aria-pressed="true">FA</button><button type="button" data-locale="en" lang="en" title="English" aria-label="English" aria-pressed="false">EN</button><button type="button" data-locale="es" lang="es" title="Español" aria-label="Español" aria-pressed="false">ES</button></div><?php endif; ?></div><div class="mobile-nav" hidden="" id="mobile-nav"><?php foreach ($sd->menu('main') as $item): ?><a href="<?= $link((string) $item['url']) ?>"<?= $item['target'] ? ' target="_blank" rel="noopener"' : '' ?>><?= e($item['title']) ?></a><?php foreach ($item['children'] as $child): ?><a class="sub" href="<?= $link((string) $child['url']) ?>"<?= $child['target'] ? ' target="_blank" rel="noopener"' : '' ?>><?= e($child['title']) ?></a><?php endforeach; ?><?php endforeach; ?></div><div aria-hidden="true" class="scroll-meter"><span></span></div></header>
