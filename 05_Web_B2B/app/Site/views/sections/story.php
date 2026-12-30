<?php
/** "Our story" chapter. @var App\Site\SiteData $sd */
use App\Core\Database;

$scenes = Database::fetchAll('SELECT * FROM story_scenes WHERE enabled = 1 ORDER BY sort, id');
$values = static fn (int $id): array => Database::fetchAll('SELECT * FROM story_values WHERE scene_id = ? ORDER BY sort, id', [$id]);
$storyLink = static fn (string $url): string => h($sd->url($url));
?>
<section class="sec about story14" id="about" aria-labelledby="story14-title"><div class="s14-pin"><div class="s14-wrap">
<header class="s14-top"><div class="s14-kicker"><i></i><span data-lang-hide="es"><?= e($sd->tx('story', 'kicker_fa')) ?></span><span lang="en" dir="ltr"><?= e($sd->s('story', 'kicker_en')) ?></span><?php if ($sd->s('story', 'kicker_es')): ?><span lang="es" dir="ltr" data-lang-only="es"><?= e($sd->s('story', 'kicker_es')) ?></span><?php endif; ?></div><div class="s14-edition" lang="en" dir="ltr"><?= $sd->s('story', 'edition') ?></div></header>
<div class="s14-grid">
<div class="s14-copy">
<div class="s14-scenes">
<?php foreach ($scenes as $i => $sc): ?>
<article class="s14-scene" data-scene="<?= $i ?>"><div class="s14-index" dir="ltr"><?= e($sc['index_fa']) ?> <span>/</span> <?= e($sd->pair($sc['index_label_fa'] ?: $sc['index_en'], $sc['index_label_en'] ?: $sc['index_en'], ($sc['index_label_es'] ?? '') ?: null)) ?></div><h2<?= $i === 0 ? ' id="story14-title"' : '' ?>><?= $sd->html($sc['title_fa'], $sc['title_en'] ?: $sc['title_fa'], $sc['title_es'] ?? null) ?></h2><p class="s14-en" lang="en" dir="ltr"><?= $sc['en_line'] ?></p><div class="s14-line"></div><?php if ($sc['intro_fa'] || $sc['intro_en'] || !empty($sc['intro_es'])): ?><div class="s35-story-intro" lang="fa" dir="rtl" data-lang-only="fa"><?= $sc['intro_fa'] ?></div><div class="s35-story-intro" lang="en" dir="ltr" data-lang-only="en" data-lang-hide="es"><?= $sc['intro_en'] ?></div><?php endif; ?><?php if (!empty($sc['intro_es']) || !empty($sc['intro_en'])): ?><div class="s35-story-intro" lang="es" dir="ltr" data-lang-only="es"><?= $sc['intro_es'] ?: $sc['intro_en'] ?></div><?php endif; ?><?php if ($sc['small_fa'] || !empty($sc['small_es'])): ?><p class="s14-small"><?= e($sd->pair($sc['small_fa'], $sc['small_en'] ?: $sc['small_fa'], $sc['small_es'] ?? null)) ?></p><p class="s14-caption" lang="en" dir="ltr"><?= e($sc['small_en'] ?: $sc['small_fa']) ?></p><?php endif; ?><?php if ($vals = $values((int) $sc['id'])): ?><div class="s14-values"><?php foreach ($vals as $v): ?><div><i style="--vc:<?= h($v['color'] ?: '#3D7FEA') ?>"></i><b><?= e($sd->pair($v['name_fa'], $v['name_en'] ?: $v['name_fa'], $v['name_es'] ?? null)) ?> <small lang="en"><?= e($v['name_en'] ?: $v['name_fa']) ?></small></b><span><?= e($sd->pair($v['desc_fa'], $v['desc_en'] ?: $v['desc_fa'], $v['desc_es'] ?? null)) ?></span></div><?php endforeach; ?></div><?php endif; ?><?php if ($sc['has_film_link']): ?><a class="s14-film-link" href="<?= $storyLink($sd->s('story', 'film_link_url', '#film')) ?>"><span><?= e($sd->tx('story', 'film_link_label')) ?> <small lang="en" dir="ltr"><?= e($sd->s('story', 'film_link_sub')) ?></small></span><i aria-hidden="true"><?= e($sd->s('story', 'film_link_arrow', '↙')) ?></i></a><?php endif; ?></article>
<?php endforeach; ?>
</div></div>
<div class="s14-art" aria-label="<?= e($sd->tx('story', 'art_aria')) ?>">
<?php foreach ($scenes as $i => $sc): ?>
<div class="s14-plate s15-approved" data-plate="<?= $i ?>" data-concept="<?= h($sc['concept'] ?: sprintf('%02d', $i + 1)) ?>" style="--s15-image:url(<?= h(media_url($sc['plate_image'])) ?>)"><img src="<?= h(media_url($sc['plate_image'])) ?>" alt="<?= e($sd->pair($sc['plate_alt'], $sc['plate_alt'])) ?>" decoding="async"><div class="s14-art-label"><span><?= e($sd->pair($sc['plate_label_fa'], $sc['plate_label_en'] ?: $sc['plate_label_fa'], $sc['plate_label_es'] ?? null)) ?></span><small dir="ltr"><?= e($sc['plate_caption']) ?></small></div></div>
<?php endforeach; ?>
</div></div>
<footer class="s14-footer"><div class="s14-tabs" aria-label="<?= e($sd->tx('story', 'tabs_aria')) ?>"><?php foreach ($scenes as $i => $sc): ?><button type="button" data-story-tab="<?= $i ?>" aria-pressed="<?= $i === 0 ? 'true' : 'false' ?>"><span><?= e(sprintf('%02d', $i + 1)) ?></span> <?= e($sd->pair($sc['tab_fa'], $sc['tab_en'] ?: $sc['tab_fa'], $sc['tab_es'] ?? null)) ?> <small><?= e($sc['tab_en'] ?: $sc['tab_fa']) ?></small></button><?php endforeach; ?></div><div class="s14-progress" aria-hidden="true"><i></i></div><a href="<?= $storyLink($sd->s('story', 'skip_url', '#film')) ?>" class="s14-skip"><?= e($sd->tx('story', 'skip_label')) ?> <span dir="ltr"><?= e($sd->s('story', 'skip_sub')) ?></span></a></footer>
</div></div></section>
