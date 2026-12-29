<?php
/** Brand film chapter. @var App\Site\SiteData $sd */
$nextUrl = h($sd->url($sd->s('film', 'next_url', '#system')));
?>
<section class="film-section cinema-chapter" id="film" aria-labelledby="cinema-title">
<div class="film-screen" id="cinema-screen" data-fit="auto">
<img class="cinema-poster" src="<?= h(media_url($sd->s('film', 'poster'))) ?>" alt="<?= e($sd->tx('film', 'poster_alt')) ?>" decoding="async">
<video id="filmvideo" playsinline controls hidden preload="metadata" aria-label="<?= e($sd->tx('film', 'label')) ?>"></video>
<div class="cinema-top"><div class="cinema-label"><span class="cinema-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span dir="ltr"><?= e($sd->s('film', 'label_code')) ?></span><span><?= e($sd->tx('film', 'label')) ?></span></div><div class="cinema-tools" dir="rtl"><button type="button" id="pickfilm" aria-label="<?= e($sd->tx('film', 'pick_aria')) ?>"><?= e($sd->tx('film', 'pick_label')) ?> <span aria-hidden="true">↑</span></button><button type="button" id="cinema-fit" aria-pressed="false" title="<?= e($sd->tx('film', 'fit_title')) ?>"><?= e($sd->tx('film', 'fit_label')) ?></button><button type="button" id="cinema-full" aria-label="<?= e($sd->tx('film', 'full_aria')) ?>" title="<?= e($sd->tx('film', 'full_aria')) ?>"><?= e($sd->s('film', 'full_icon', '⛶')) ?></button></div></div>
<div class="cinema-copy"><span class="cinema-kicker" dir="ltr"><?= e($sd->s('film', 'kicker')) ?></span><h2 id="cinema-title"><?= e($sd->tx('film', 'title')) ?></h2><p dir="ltr" lang="en"><?= e($sd->s('film', 'sub')) ?></p><button class="cinema-play" type="button" id="play" aria-label="<?= e($sd->tx('film', 'play_label')) ?>"><span aria-hidden="true"><?= e($sd->s('film', 'play_icon', '▶')) ?></span> <?= e($sd->tx('film', 'play_label')) ?></button><p class="cinema-note" id="filmstatus" role="status"><?= e($sd->tx('film', 'status')) ?></p></div>
<input id="filmfile" type="file" accept="video/*" hidden>
<a class="cinema-next" href="<?= $nextUrl ?>" aria-label="<?= e($sd->tx('film', 'next_aria')) ?>"><span><?= e($sd->tx('film', 'next_label')) ?></span><span aria-hidden="true"><?= e($sd->s('film', 'next_arrow', '↓')) ?></span></a>
</div></section>
