<?php
/**
 * One public form field. The prototype types (text / email / tel / url / number / textarea / select) are rendered
 * exactly like the original markup; checkbox, radio, date and file are CMS additions.
 * @var array $f field row @var App\Site\SiteData $sd @var string $selectId
 */
$type = (string) $f['type'];
$label = $sd->pair((string) $f['label_fa'], (string) ($f['label_en'] ?: $f['label_fa']), $f['label_es'] ?? null);
$wide = $f['wide'] ? ' class="wide"' : '';
if ($type === 'checkbox'): ?>
<label<?= $f['wide'] ? ' class="check wide"' : ' class="check"' ?>><input type="checkbox" name="<?= h($f['name']) ?>" value="1"<?= $f['required'] ? ' required=""' : '' ?>/><span><?= e($label) ?></span></label>
<?php elseif ($type === 'radio'): ?>
<fieldset class="radio-group<?= $f['wide'] ? ' wide' : '' ?>"><legend><?= e($label) ?></legend>
<?php foreach (json_decode((string) $f['options'], true) ?: [] as $o): ?><label class="check"><input type="radio" name="<?= h($f['name']) ?>" value="<?= h($o['value']) ?>"<?= $f['required'] ? ' required=""' : '' ?>/><span><?= e($sd->pair((string) $o['label_fa'], (string) ($o['label_en'] ?? $o['label_fa']), $o['label_es'] ?? null)) ?></span></label><?php endforeach; ?></fieldset>
<?php elseif ($type === 'file'): ?>
<label<?= $wide ?>><?= e($label) ?><input type="file" name="<?= h($f['name']) ?>" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.rar"<?= $f['required'] ? ' required=""' : '' ?>/><small class="file-hint"><?= h($sd->pair('PDF، Word، Excel، PowerPoint یا ZIP — حداکثر ۱۰ مگابایت', 'PDF, Word, Excel, PowerPoint or ZIP — up to 10 MB', 'PDF, Word, Excel, PowerPoint o ZIP — hasta 10 MB')) ?></small></label>
<?php else:
$tag = $type === 'select' ? 'select' : ($type === 'textarea' ? 'textarea' : 'input');
$attrs = ' name="' . h($f['name']) . '"';
$placeholder = ($f['placeholder_fa'] || $f['placeholder_en']) ? ' placeholder="' . h($sd->pair((string) $f['placeholder_fa'], (string) $f['placeholder_en'], $f['placeholder_es'] ?? null)) . '"' : '';
if ($tag === 'select') {
    if ($selectId !== '') {
        $attrs .= ' id="' . h($selectId) . '"';
    }
} elseif ($tag === 'textarea') {
    $attrs .= $placeholder;
} else {
    $attrs .= ' autocomplete="' . h($f['autocomplete'] ?: 'off') . '"';
    if ($type !== 'text') {
        $attrs .= ' type="' . h($type) . '"';
    }
    $attrs .= $placeholder;
}
if ($f['required']) {
    $attrs .= ' required=""';
}
?>
<label<?= $wide ?>><?= e($label) ?><?= '<' . $tag . $attrs . ($tag === 'input' ? '/>' : '>') ?>
<?php if ($tag === 'select'):
// an empty first choice, so nothing is pre-selected: a required list cannot be sent without a choice, an optional one may stay empty
$empty = ($f['placeholder_fa'] || $f['placeholder_en']) ? (string) $sd->pair((string) $f['placeholder_fa'], (string) $f['placeholder_en'], $f['placeholder_es'] ?? null) : '—'; ?>
<option value="" selected=""><?= h($empty) ?></option><?php foreach (json_decode((string) $f['options'], true) ?: [] as $o): ?><option value="<?= h($o['value']) ?>"><?= e($sd->pair((string) $o['label_fa'], (string) ($o['label_en'] ?? $o['label_fa']), $o['label_es'] ?? null)) ?></option><?php endforeach; ?></select>
<?php elseif ($tag === 'textarea'): ?></textarea>
<?php endif; ?></label>
<?php endif; ?>
