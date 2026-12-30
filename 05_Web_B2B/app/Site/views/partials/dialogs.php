<?php
/** @var App\Site\SiteData $sd */
use App\Core\Database;

// Partnership dialog — fields come from the "partner" form definition.
$partner = Database::fetch("SELECT * FROM forms WHERE `key` = 'partner' AND enabled = 1");
$partnerFields = $partner ? Database::fetchAll('SELECT * FROM form_fields WHERE form_id = ? ORDER BY sort, id', [$partner['id']]) : [];
$serviceChoice = '';
foreach ($partnerFields as $f) {
    if ($f['name'] === 'service') {
        $serviceChoice = 'servicechoice';
    }
}
?>
<dialog id="partnerdialog"><div class="dialog-head"><div><span class="lat"><?= e($sd->tx('partnership', 'dialog_code')) ?></span><h3><?= e($sd->tx('partnership', 'dialog_title')) ?></h3></div><button aria-label="<?= e($sd->tx('partnership', 'dialog_close_aria')) ?>" class="close">×</button></div>
<?php if ($partner): ?>
<form class="form demoform" data-site-form="/form/partner" novalidate><input type="hidden" name="__token" value="<?= e(App\Site\FormToken::make('partner')) ?>"/><label style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap" aria-hidden="true" tabindex="-1"><input name="website" tabindex="-1" autocomplete="off"/></label><?php foreach ($partnerFields as $f): ?><?= App\Core\View::fetch('partials/form-field', ['f' => $f, 'sd' => $sd, 'selectId' => $f['name'] === 'service' ? 'servicechoice' : '']) ?><?php endforeach; ?><div class="wide"><button class="btn gold" type="submit"><?= e($sd->pair($partner['button_fa'], $partner['button_en'], $partner['button_es'] ?? null)) ?></button><p class="message" role="status"></p><p class="note"><?= e($sd->pair($partner['note_fa'], $partner['note_en'], $partner['note_es'] ?? null)) ?></p></div></form>
<?php endif; ?>
</dialog>
<?php if ($isHome): ?>
<dialog id="cap10-dialog" aria-labelledby="cap10-dialog-title"><button type="button" class="cap10-close" aria-label="<?= e($sd->tx('services', 'dialog_close_aria')) ?>">×</button><img id="cap10-dialog-art" alt=""><div class="cap10-dialog-copy" dir="ltr"><div class="cap10-kicker"><?= e($sd->tx('services', 'dialog_kicker')) ?></div><h2 id="cap10-dialog-title"></h2><h3 id="cap10-dialog-fa" dir="rtl" lang="fa"></h3><article id="cap10-dialog-en" class="cap10-article" lang="en" dir="ltr" data-lang-only="en" data-lang-hide="es"><h4></h4><p></p><p></p></article><article id="cap10-dialog-es" class="cap10-article" lang="es" dir="ltr" data-lang-only="es"><h4></h4><p></p><p></p></article><article id="cap10-dialog-detail" class="cap10-article" dir="rtl" lang="fa" data-lang-only="fa"><h4></h4><p></p><p></p></article><div class="cap10-detail-actions"><button type="button" class="cap10-copytext" id="cap10-copytext"><?= e($sd->tx('services', 'dialog_copy_label')) ?></button><a class="cap10-source" id="cap10-source" target="_blank" rel="noopener noreferrer"><span data-lang-only="fa" lang="fa"><?= e($sd->tx('services', 'dialog_source_fa')) ?></span><span data-lang-only="en" lang="en" data-lang-hide="es"><?= e($sd->tx('services', 'dialog_source_en')) ?></span><span data-lang-only="es" lang="es" dir="ltr"><?= e($sd->s('services', 'dialog_source_es')) ?></span><span aria-hidden="true"> · </span><bdi id="cap10-source-name"></bdi><span aria-hidden="true"> ↗</span></a><button class="cap10-contact" id="cap10-discuss"><?= e($sd->tx('services', 'dialog_discuss_label')) ?> <small lang="fa"><?= e($sd->tx('services', 'dialog_discuss_sub')) ?></small></button></div><p class="cap10-copy-status" id="cap10-copy-status" role="status" aria-live="polite"></p></div></dialog>
<?php endif; ?>
