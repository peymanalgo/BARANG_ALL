<?php
/**
 * The definitions of every term of one knowledge topic — an HTML fragment (Site::knowledgeTerms()); knowledge.js inserts
 * each block into its term the first time a term of the topic is opened.
 * @var array $t @var array $draftLabel
 */
use App\Core\Sanitize;
?><div class="kb-terms" data-topic="<?= e($t['id']) ?>"><?php foreach ($t['terms'] as $tm): ?><div class="kb-term-source" data-for="<?= e($tm['id']) ?>" hidden="hidden" aria-hidden="true"><div class="kb-draft" lang="fa" dir="rtl" data-lang-only="fa"><div class="kb-draft-label" lang="fa"><?= e($draftLabel['fa']) ?></div><?= Sanitize::html((string) $tm['draft_fa']) ?></div><div lang="en" dir="ltr" data-lang-only="en" data-lang-hide="es" class="kb-draft"><div class="kb-draft-label" lang="en"><?= e($draftLabel['en']) ?></div><?= Sanitize::html((string) ($tm['draft_en'] ?: $tm['draft_fa'])) ?></div><div lang="es" dir="ltr" data-lang-only="es" class="kb-draft"><div class="kb-draft-label" lang="es"><?= e($draftLabel['es']) ?></div><?= Sanitize::html((string) (($tm['draft_es'] ?? '') ?: ($tm['draft_en'] ?: $tm['draft_fa']))) ?></div></div><?php endforeach; ?></div>
