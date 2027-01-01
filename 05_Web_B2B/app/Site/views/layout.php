<?php
/** @var App\Site\SiteData $sd @var string $body @var bool $isHome @var array|null $page */
use App\Core\Config;
use App\Core\Sanitize;

$lang = 'fa';
// <title> / description: home uses the site settings, pages use their own SEO fields with the title/excerpt as fallback
$seoTitle = trim((string) ($page['seo_title_fa'] ?? ''));
$seoDesc = trim((string) ($page['meta_fa'] ?? ''));
$title = $isHome ? $sd->tx('site', 'title') : ($seoTitle !== '' ? $seoTitle : (string) ($page['title'] ?? '') . ' — ' . $sd->tx('site', 'company'));
// browser-tab titles per language (the language switcher rewrites <title>); pages fall back from seo → title in each language
$pageTitles = ['fa' => $title];
foreach (['en', 'es'] as $l) {
    $seo = trim((string) ($page['seo_title_' . $l] ?? ''));
    $name = trim((string) ($page['title_' . $l] ?? '')) ?: (string) ($page['title_fa'] ?? '');
    // the home page takes its per-language title from the site settings (so the panel decides what the tab says)
    $pageTitles[$l] = $isHome ? (\App\Core\Lang::pick($sd->s('site', 'title'), $l) ?: '') : ($seo !== '' ? $seo : $name . ' — ' . \App\Core\Lang::pick($sd->s('site', 'company'), $l));
}
$description = $isHome ? $sd->tx('site', 'description') : ($seoDesc !== '' ? $seoDesc : (string) ($page['excerpt_fa'] ?? ''));
// the same description per language (the language switcher rewrites <meta name="description"> like it rewrites <title>)
$pageDescriptions = ['fa' => Sanitize::text((string) $description)];
if (!$isHome) {
    foreach (['en', 'es'] as $l) {
        $m = trim((string) ($page['meta_' . $l] ?? '')) ?: trim((string) ($page['excerpt_' . $l] ?? ''));
        $pageDescriptions[$l] = $m !== '' ? Sanitize::text($m) : $pageDescriptions['fa'];
    }
}
$favicon = media_url($sd->s('site', 'favicon'));
$homeAttr = $isHome ? ' id="home"' : ' id="page"';
$ogImage = !$isHome && !empty($page['image']) ? media_url((string) $page['image']) : (string) ($sd->s('site', 'social_image') ?? '');
$ogImage = trim($ogImage) === '' ? '' : (preg_match('#^https?://#i', $ogImage) ? $ogImage : app_url($ogImage)); // Open Graph needs absolute URLs
$canonical = app_url($isHome ? '' : (string) ($page['slug'] ?? ''));
?>
<!DOCTYPE html>
<html dir="rtl" lang="fa" data-site-lang="fa" data-default-lang="<?= e((string) $sd->s('site', 'default_lang', 'fa')) ?>"><head><meta charset="utf-8"/><meta content="width=device-width,initial-scale=1" name="viewport"/>
<script>(function(){try{var v=function(x){return x==='fa'||x==='en'||x==='es'},p=new URLSearchParams(location.search),q=p.get('lang'),s=localStorage.getItem('barang-website-language'),r=document.documentElement,l=v(q)?q:(v(s)?s:(v(r.dataset.defaultLang)?r.dataset.defaultLang:'fa'));r.lang=l;r.dir=l==='fa'?'rtl':'ltr';r.dataset.siteLang=l;
/* The collage studio tools (move pieces, physics bar, pick a film) are for the team only: the public never sees them.
   They are switched on for one browser session with ?studio=1 (and off again with ?studio=0); before this script runs the page must not flash them. */
if(p.get('studio')!=='0'&&(p.get('studio')==='1'||sessionStorage.getItem('barang-studio')==='1'))r.classList.add('studio')}catch(e){}})();</script>
<title><?= h($title) ?></title>
<meta name="description" content="<?= h(Sanitize::text((string) $description)) ?>"/>
<?php if (!$isHome && !empty($page['excerpt_fa'])): ?><meta name="excerpt" content="<?= h(Sanitize::text((string) $page['excerpt_fa'])) ?>"/><?php endif; ?>
<link rel="canonical" href="<?= h($canonical) ?>"/>
<meta property="og:type" content="<?= $isHome ? 'website' : 'article' ?>"/>
<meta property="og:site_name" content="<?= h($sd->tx('site', 'company')) ?>"/>
<meta property="og:locale" content="fa_IR"/>
<meta property="og:locale:alternate" content="en_US"/>
<meta property="og:locale:alternate" content="es_ES"/>
<meta property="og:title" content="<?= h($title) ?>"/>
<meta property="og:description" content="<?= h(Sanitize::text((string) $description)) ?>"/>
<meta property="og:url" content="<?= h($canonical) ?>"/>
<?php if ($ogImage): ?><meta property="og:image" content="<?= h($ogImage) ?>"/><?php endif; ?>
<meta name="twitter:card" content="<?= $ogImage ? 'summary_large_image' : 'summary' ?>"/>
<?php if ($favicon): ?><link rel="icon" href="<?= h($favicon) ?>"/><?php endif; ?>
<link rel="stylesheet" href="<?= h(asset('/assets/css/fonts.css')) ?>"/>
<link rel="stylesheet" href="<?= h(asset('/assets/css/barang.css')) ?>"/>
<style id="barang-images"><?= $sd->collageCss() ?></style>
<style id="barang-cms">
.form .message[data-error="true"]{color:#D11B26}
.form.is-sending button[type=submit]{opacity:.6;cursor:progress}
.page-template{padding-block:clamp(40px,6vw,90px)}
.page-template .page-head{margin-bottom:clamp(24px,4vw,48px)}
.page-template .page-body{max-width:820px;color:#172232;font-size:16px;line-height:2.1}
.page-template .page-body h2,.page-template .page-body h3{color:#0C286E;margin:28px 0 10px}
.page-template .page-body p{margin:0 0 14px}
.page-template .page-body ul,.page-template .page-body ol{padding-inline-start:22px;margin:0 0 14px}
.page-template .page-body img{height:auto;margin:18px 0}
.page-template .page-body a{color:#0C286E;text-decoration:underline}
.page-template .page-body table{width:100%;border-collapse:collapse;margin:12px 0 18px}
.page-template .page-body th,.page-template .page-body td{border:1px solid #DADDE3;padding:8px 10px;text-align:right}
/* CMS menu sub-items: desktop drop-down under the parent link, indented rows in the mobile nav and footer */
.mast nav .nav-has-sub{position:relative;display:inline-flex;align-items:center}
.mast nav .nav-has-sub>a:before{content:'';position:absolute;inset-inline-end:-11px;top:50%;margin-top:-1px;border:4px solid transparent;border-block-end-width:0;border-block-start-color:currentColor}
.mast nav .nav-sub{position:absolute;top:100%;inset-inline-start:-8px;z-index:60;display:none;flex-direction:column;gap:2px;min-width:200px;padding:6px;background:#FFFFFF;border:1px solid var(--line);border-radius:12px;box-shadow:0 18px 40px rgba(12,20,40,.16)}
.mast nav .nav-sub:before{content:'';position:absolute;inset-inline:0;top:-20px;height:20px}
.mast nav .nav-has-sub:hover>.nav-sub,.mast nav .nav-has-sub:focus-within>.nav-sub{display:flex}
.mast nav .nav-sub a{padding:9px 12px;border-radius:8px;font-weight:500;white-space:nowrap;color:var(--ink)}
.mast nav .nav-sub a:after{display:none}
.mast nav .nav-sub a:hover{background:#f3eee4;color:var(--navy)}
.mobile-nav a.sub{grid-column:1/-1;font-size:12px;opacity:.85;padding-inline-start:28px}
.footer-links a.sub{font-size:11px!important;opacity:.8;padding-inline-start:12px}
/* CMS forms inside pages: consent / choice / date / file fields (the prototype only has text fields and selects) */
.form label.check{flex-direction:row;align-items:center;gap:8px;font-size:13px;cursor:pointer}
.form input[type=checkbox],.form input[type=radio]{width:18px;height:18px;padding:0;margin:0;accent-color:#0C286E;flex:none}
.form .radio-group{border:0;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:6px 18px}
.form .radio-group legend{font-size:12px;margin-bottom:4px}
.form input[type=file]{font-size:13px;padding:9px;background:#FFFFFF}
.form input[type=file]::file-selector-button{font:inherit;background:#0C286E;color:#fff;border:0;border-radius:6px;padding:6px 12px;margin-inline-end:10px;cursor:pointer}
.form .file-hint{font-size:11px;color:var(--sub)}
.form input[type=date]{direction:ltr}
.site-form-wrap{margin:28px 0;padding:clamp(18px,3vw,32px);border:1px solid var(--line);border-radius:16px;background:#fff}
.site-form-wrap .site-form-title{margin:0 0 18px;color:#0C286E;font-size:22px}
.site-form-wrap .form .wide{grid-column:1/-1}
/* CMS pages: featured image, wide layout and the draft preview banner */
.page-template .page-image{margin:0 0 28px}
.page-template .page-image img{width:100%;max-height:440px;object-fit:cover;border-radius:16px;display:block}
.page-template.page-full .page-body{max-width:none}
.preview-bar{position:sticky;top:0;z-index:50;background:#FEC001;color:#172232;padding:10px 24px;font:14px/1.8 Vazirmatn,Tahoma,sans-serif;display:flex;gap:16px;justify-content:center;align-items:center;flex-wrap:wrap}
.preview-bar a{color:#0C286E;font-weight:700}
/* Social links (rendered only when a network address is filled in the footer settings) */
.social-links{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}
.social-links a{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--ink);text-decoration:none;border:1px solid var(--line);border-radius:999px;padding:5px 12px}
.social-links a:hover{color:#0C286E;border-color:#0C286E}
/* CMS page title: the page's only first-level heading (search engines and screen readers look for one), drawn like the section heads */
.page-template .page-head h1{font-size:clamp(30px,4.1vw,62px);font-weight:500;letter-spacing:normal;color:var(--navy)}
/* Collage studio tools are for the team (switched on with ?studio=1): hidden from everyone else */
html:not(.studio) #hero-chapter .editor-open,html:not(.studio) #hero-chapter .physics-toolbar,html:not(.studio) #hero-chapter .physics-note,html:not(.studio) #film .cinema-tools #pickfilm{display:none!important}
/* Knowledge explorer: the term search box in the browser toolbar (drawn like the history buttons) */
#glossary .kb-search{flex:0 1 230px;min-width:150px;font:inherit;font-size:12px;padding:7px 11px;border-radius:7px;background:#fff;border:1px solid #d2dce7;color:var(--ink);line-height:1.45;min-height:0}
#glossary .kb-search:focus-visible{outline:2px solid #739ac8;outline-offset:-1px}
@media(max-width:1020px){#glossary .kb-search{flex-basis:100%}}
</style>
</head><body>
<?= App\Core\View::partial('partials/header', get_defined_vars()) ?>
<main<?= $homeAttr ?>><?= $body ?></main>
<?= App\Core\View::partial('partials/footer', get_defined_vars()) ?>
<?= App\Core\View::partial('partials/dialogs', get_defined_vars()) ?>
<?php if ($isHome): ?>
<?= App\Core\View::partial('partials/chapters', get_defined_vars()) ?>
<?php endif; ?>
<script>window.BARANG=Object.assign(window.BARANG||{},<?= json_encode($sd->jsData(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>);<?php if (!$isHome): ?>window.BARANG.pageTitles=<?= json_encode($pageTitles, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;window.BARANG.pageDescriptions=<?= json_encode($pageDescriptions, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;<?php endif ?></script>
<script src="<?= h(asset('/assets/js/site/base.js')) ?>"></script>
<?php if ($isHome): ?>
<script src="<?= h(asset('/assets/js/site/knowledge.js')) ?>"></script>
<script src="<?= h(asset('/assets/js/site/chapters.js')) ?>"></script>
<script src="<?= h(asset('/assets/js/site/process.js')) ?>"></script>
<script src="<?= h(asset('/assets/js/site/collage.js')) ?>"></script>
<script src="<?= h(asset('/assets/js/site/art-only.js')) ?>"></script>
<script src="<?= h(asset('/assets/js/site/individual-art-data.js')) ?>"></script>
<script src="<?= h(asset('/assets/js/site/collage-editor.js')) ?>"></script>
<script src="<?= h(asset('/assets/js/site/physics.js')) ?>"></script>
<script src="<?= h(asset('/assets/js/site/film.js')) ?>"></script>
<?php endif; ?>
<script src="<?= h(asset('/assets/js/site/forms.js')) ?>"></script>
<?php if ($isHome): ?>
<script src="<?= h(asset('/assets/js/site/services.js')) ?>"></script>
<script src="<?= h(asset('/assets/js/site/process-scroll.js')) ?>"></script>
<script src="<?= h(asset('/assets/js/site/story.js')) ?>"></script>
<?php endif; ?>
<script src="<?= h(asset('/assets/js/site/language.js')) ?>"></script>
</body></html>
