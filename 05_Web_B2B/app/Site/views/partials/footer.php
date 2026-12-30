<?php
/** @var App\Site\SiteData $sd @var bool $isHome */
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
$website = (string) $sd->s('footer', 'website_url', $sd->s('site', 'website_url', ''));
$lic = $sd->s('footer', 'licenses');
$lic = is_array($lic) && isset($lic['fa']) ? $lic : ['fa' => (string) $lic, 'en' => (string) $lic];
$licenses = $sd->html($lic['fa'], $lic['en'], $lic['es'] ?? null);
// Social networks: only the ones with an address appear (text labels are plain so they need no translation pair).
$social = [];
foreach (['instagram' => 'Instagram', 'linkedin' => 'LinkedIn', 'whatsapp' => 'WhatsApp', 'telegram' => 'Telegram', 'youtube' => 'YouTube'] as $k => $label) {
    $u = trim((string) $sd->s('footer', 'social_' . $k, ''));
    if ($u !== '' && Sanitize::safeUrl($u)) {
        $social[] = '<a href="' . h($u) . '" target="_blank" rel="noopener">' . $label . '</a>';
    }
}
?>
<footer><div class="wrap footer-new"><div><strong><?= e($sd->s('footer', 'brand', 'BARANG Co.')) ?></strong><br/><small><?= e($sd->tx('footer', 'brand_sub')) ?></small><p class="lat"><?= e($sd->tx('footer', 'tagline')) ?></p><?php if ($social): ?><div class="social-links"><?= implode('', $social) ?></div><?php endif; ?></div><div class="footer-links"><?php foreach ($sd->menu('footer') as $item): ?><a href="<?= $link((string) $item['url']) ?>"<?= $item['target'] ? ' target="_blank" rel="noopener"' : '' ?>><?= e($item['title']) ?></a><?php foreach ($item['children'] as $child): ?><a class="sub" href="<?= $link((string) $child['url']) ?>"<?= $child['target'] ? ' target="_blank" rel="noopener"' : '' ?>><?= e($child['title']) ?></a><?php endforeach; ?><?php endforeach; ?></div><div><b><?= e($sd->tx('footer', 'licenses_title')) ?></b><p><?= $licenses ?></p><a href="<?= h(Sanitize::safeUrl($website) ? $website : '#') ?>" rel="noopener" target="_blank"><?= e($sd->tx('footer', 'website_label')) ?></a><p class="note"><?= e($sd->tx('footer', 'note')) ?></p></div></div><div class="wrap legal-line"><?= e($sd->tx('site', 'copyright')) ?></div></footer>
