<?php
/**
 * A complete public form for embedding in a CMS page through the shortcode [form:key].
 * Same markup as the dialog forms ( honeypot, token, .message ) but without the prototype's "demoform" hook.
 * @var array $form @var array $fields @var App\Site\SiteData $sd @var bool $showTitle
 */
$key = (string) $form['key'];
$button = $sd->pair((string) ($form['button_fa'] ?: 'ارسال'), (string) ($form['button_en'] ?: ($form['button_fa'] ?: 'Send')), $form['button_es'] ?? null);
$note = trim(strip_tags($sd->pair((string) $form['note_fa'], (string) $form['note_en'], $form['note_es'] ?? null)));
$title = $sd->pair((string) $form['title_fa'], (string) ($form['title_en'] ?: $form['title_fa']), $form['title_es'] ?? null);
?>
<section class="site-form-wrap">
<?php if ($showTitle && $title !== ''): ?><h3 class="site-form-title"><?= e($title) ?></h3><?php endif; ?>
<form class="form site-form" data-site-form="/form/<?= h($key) ?>" novalidate><input type="hidden" name="__token" value="<?= e(\App\Site\FormToken::make($key)) ?>"/>
<label style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap" aria-hidden="true" tabindex="-1"><input name="website" tabindex="-1" autocomplete="off"/></label><?php foreach ($fields as $f): ?><?= \App\Core\View::fetch('partials/form-field', ['f' => $f, 'sd' => $sd, 'selectId' => '']) ?><?php endforeach; ?>
<div class="wide"><button class="btn gold" type="submit"><?= e($button) ?></button><p class="message" role="status"></p><?php if ($note !== ''): ?><p class="note"><?= e($note) ?></p><?php endif; ?></div></form>
</section>
