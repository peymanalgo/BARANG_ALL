<?php
/** Knowledge & journal chapter — explorer shell + hidden source catalog rendered from the database. @var App\Site\SiteData $sd */
use App\Core\Sanitize;

$topics = $sd->knowledge();
$kg = $sd->settings['knowledge'] ?? [];
/** Bilingual setting (['fa'=>…,'en'=>…] or a plain string) with prototype defaults. */
$bi = static function (string $name, string $faDefault = '', string $enDefault = '') use ($kg): array {
    $v = $kg[$name] ?? null;
    if (is_array($v)) {
        return ['fa' => (string) ($v['fa'] ?? $faDefault), 'en' => (string) ($v['en'] ?? ($v['fa'] ?? $enDefault))];
    }
    return ['fa' => $v !== null && $v !== '' ? (string) $v : $faDefault, 'en' => $enDefault];
};
$n = count($topics);
/** Two static language spans; the prototype CSS shows one per language (the text switcher skips these). */
$span = static fn (?string $fa, ?string $en): string => '<span data-lang-only="fa" lang="fa" dir="rtl">' . h($sd->pair($fa, $en)) . '</span><span data-lang-only="en" lang="en" dir="ltr">' . h($en) . '</span>';
$eyebrow = $bi('eyebrow', '۰۶ / دانشنامه و مجله برنگ', '06 / BARANG Knowledge & Journal');
$title = $bi('title', 'دانش تخصصی، برای تولید بهتر.', 'Specialist knowledge. Better production.');
$intro = $bi('intro');
$aboutTitle = $bi('about_title');
$aboutIntroFa = (string) ($kg['about_intro_fa'] ?? '');
$aboutIntroEn = (string) ($kg['about_intro_en'] ?? '');
$back = $bi('back_label', 'قبلی', 'Back');
$forward = $bi('forward_label', 'بعدی', 'Forward');
$stepTopics = $bi('step_topics', 'موضوعات', 'Subjects');
$stepBranches = $bi('step_branches', 'شاخه‌ها', 'Branches');
$stepReader = $bi('step_reader', 'مطالعه', 'Read');
$paneTopics = $bi('pane_topics_title', 'موضوعات دانشنامه', 'Knowledge subjects');
$paneBranches = $bi('pane_branches_title', 'شاخه‌های مرتبط', 'Explore branches');
$paneReader = $bi('pane_reader_title', 'مطالعه', 'Reading');
$locationAria = $bi('location_aria', 'مسیر موضوعی')['fa'];
$draftLabel = $bi('draft_label', 'تعریف تخصصی', 'Technical definition');
$readingLabel = $bi('reading_label', 'مفاهیم مرتبط با این پژوهش', 'Concepts covered in this research');
$referencesLabel = $bi('references_label', 'منابع مطالعه', 'Further reading');
$indexNote = $bi('index_note');
?>
<section class="sec wrap" id="glossary" aria-labelledby="kb-title">
<div class="knowledge kb-top"><div class="kb-lead"><div class="ey"><?= $span($eyebrow['fa'], $eyebrow['en']) ?></div><h2 id="kb-title"><?= $span($title['fa'], $title['en']) ?></h2><p class="kb-intro"><?= $span($intro['fa'], $intro['en']) ?></p></div></div>
<div class="kb-explorer" id="kb-explorer" data-step="topics"><div class="kb-browser-toolbar"><div class="kb-browser-history"><button type="button" class="kb-nav-back" id="kb-nav-back" disabled><span class="kb-arrow kb-arrow-back" aria-hidden="true"></span><?= $span($back['fa'], $back['en']) ?></button><button type="button" class="kb-nav-forward" id="kb-nav-forward" disabled><span class="kb-arrow kb-arrow-forward" aria-hidden="true"></span><?= $span($forward['fa'], $forward['en']) ?></button></div><div id="kb-location" class="kb-location" aria-label="<?= e($locationAria) ?>" role="navigation"></div></div><div class="kb-mobile-steps"><button type="button" data-kb-step="topics" aria-pressed="true"><?= $span($stepTopics['fa'], $stepTopics['en']) ?></button><button type="button" data-kb-step="branches" aria-pressed="false"><?= $span($stepBranches['fa'], $stepBranches['en']) ?></button><button type="button" data-kb-step="reader" aria-pressed="false"><?= $span($stepReader['fa'], $stepReader['en']) ?></button></div><div class="kb-browser-grid"><div class="kb-pane kb-topics-pane" id="kb-topics-pane" aria-labelledby="kb-topics-heading"><header class="kb-pane-header"><h3 id="kb-topics-heading" tabindex="-1"><?= $span($paneTopics['fa'], $paneTopics['en']) ?></h3><span class="kb-pane-count"><?= $span(fa_num($n), (string) $n) ?></span></header><div class="kb-pane-scroll kb-row-list" id="kb-topic-list" role="list"></div></div><div class="kb-pane kb-branches-pane" id="kb-branches-pane" aria-labelledby="kb-branches-heading"><header class="kb-pane-header"><h3 id="kb-branches-heading" tabindex="-1"><?= $span($paneBranches['fa'], $paneBranches['en']) ?></h3><span class="kb-pane-count" id="kb-branch-count"></span></header><div class="kb-pane-scroll kb-row-list" id="kb-branch-list" role="list"></div></div><div class="kb-pane kb-reader-pane" id="kb-reader" aria-labelledby="kb-reader-title"><header class="kb-pane-header"><h3><?= $span($paneReader['fa'], $paneReader['en']) ?></h3><span class="kb-reader-kind" id="kb-reader-kind"></span></header><div class="kb-pane-scroll kb-reader-scroll" id="kb-reader-scroll" tabindex="0"><div class="kb-reader-head"><div class="kb-reader-category" id="kb-reader-category"></div><h2 id="kb-reader-title" tabindex="-1"></h2><div class="kb-reader-stripe" aria-hidden="true"><i style="background:#0C286E"></i><i style="background:#FEC001"></i><i style="background:#D11B26"></i><i style="background:#447E32"></i></div></div><div id="kb-reader-body" class="kb-reader-body"></div></div></div></div></div>
<div id="kb-source-catalog" hidden="hidden" aria-hidden="true"><div class="kb-record-about" id="kb-about"><div class="kb-source-title"><?= $span($aboutTitle['fa'], $aboutTitle['en']) ?></div><div lang="fa" dir="rtl" data-lang-only="fa" class="kb-intro-content"><?= Sanitize::html($aboutIntroFa) ?></div><div lang="en" dir="ltr" data-lang-only="en" class="kb-intro-content"><?= Sanitize::html($aboutIntroEn) ?></div></div>
<?php foreach ($topics as $t): ?>
<div class="kb-record-topic" id="<?= e($t['id']) ?>" data-kb-title="<?= e($t['data_title']) ?>"><div class="kb-source-title"><strong data-lang-only="fa" lang="fa" dir="rtl" class="term-fa"><?= Sanitize::html((string) $t['title_fa'], 'inline') ?></strong><strong data-lang-only="en" lang="en" dir="ltr" class="term-en"><?= Sanitize::html((string) $t['title_en'], 'inline') ?></strong></div><div class="kb-detail"><div class="kb-article" data-lang-only="fa" lang="fa" dir="rtl"><?= Sanitize::html((string) $t['article_fa']) ?></div><div class="kb-article" data-lang-only="en" lang="en" dir="ltr"><?= Sanitize::html((string) $t['article_en']) ?></div><?php if ($t['reading']): ?><div class="kb-reading"><strong><?= $span($t['reading_label_fa'] ?: $readingLabel['fa'], $t['reading_label_en'] ?: $readingLabel['en']) ?></strong><div class="kb-crosslinks"><?php foreach ($t['reading'] as $r): ?><a href="#<?= e($r['target']) ?>" data-kb-jump="<?= e($r['target']) ?>" aria-controls="kb-reader"><?= $span($r['fa'], $r['en']) ?></a><?php endforeach; ?></div></div><?php endif; ?><?php if ($t['terms']): ?><div class="kb-record-index"><div class="kb-source-index-title"><?= $span('تعاریف تخصصی این پژوهش · ' . count($t['terms']), 'Encyclopedia definitions · ' . count($t['terms'])) ?></div><p class="kb-index-note"><?= $span($t['index_note_fa'] ?: $indexNote['fa'], $t['index_note_en'] ?: $indexNote['en']) ?></p><div class="kb-source-list"><?php foreach ($t['terms'] as $tm): ?><div class="kb-source-term" data-term-search="<?= e(Sanitize::text((string) $tm['title_fa']) . ' ' . Sanitize::text((string) $tm['title_en'])) ?>" id="<?= e($tm['id']) ?>" data-kb-related="<?= e((string) $tm['related']) ?>"><div class="kb-source-term-title"><span data-lang-only="fa" lang="fa" dir="rtl"><?= Sanitize::html((string) $tm['title_fa'], 'inline') ?></span><span data-lang-only="en" lang="en" dir="ltr"><?= Sanitize::html((string) $tm['title_en'], 'inline') ?></span></div><div class="kb-term-source" hidden="hidden" aria-hidden="true"><div class="kb-draft" data-lang-only="fa" lang="fa" dir="rtl"><div class="kb-draft-label" lang="fa"><?= e($draftLabel['fa']) ?></div><?= Sanitize::html((string) $tm['draft_fa']) ?></div><div lang="en" dir="ltr" data-lang-only="en" class="kb-draft"><div class="kb-draft-label" lang="en"><?= e($draftLabel['en']) ?></div><?= Sanitize::html((string) $tm['draft_en']) ?></div></div></div><?php endforeach; ?></div></div><?php endif; ?><?php if ($t['references']): ?><div class="kb-references"><strong data-lang-only="fa" lang="fa" dir="rtl"><?= e($t['references_label_fa'] ?: $referencesLabel['fa']) ?></strong><strong data-lang-only="en" lang="en" dir="ltr"><?= e($t['references_label_en'] ?: $referencesLabel['en']) ?></strong><ul><?php foreach ($t['references'] as $r): ?><li><a href="<?= h(Sanitize::safeUrl((string) $r['url']) ? $r['url'] : '#') ?>" target="_blank" rel="noopener noreferrer"><?= $span($r['fa'], $r['en']) ?></a></li><?php endforeach; ?></ul></div><?php endif; ?></div></div>
<?php endforeach; ?>
</div></div></section>
