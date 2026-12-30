<?php
// Checks the HTML cleaner against markup produced by TinyMCE 8 (run inside the container: php tools/check-sanitize.php).
require dirname(__DIR__) . '/app/Core/Sanitize.php';

use App\Core\Sanitize;

$in = '<h2 style="text-align: right;">تیتر <span style="color: #e03e2d; font-family: Bodoni Moda, serif; font-size: 18pt;">رنگی</span></h2>'
    . '<p dir="rtl" style="text-align: center; line-height: 2;"><strong>پررنگ</strong> <em>مورب</em> <u>زیرخط</u> <s>خط‌خورده</s> <sub>زیر</sub> <sup>بالا</sup> <span style="background-color: #fff6cc;">هایلایت</span></p>'
    . '<p>متن با <bdi class="kb-technical" lang="en" dir="ltr">GSM</bdi> و <a href="https://example.com/a?b=1" target="_blank" rel="noopener">پیوند</a> و <a id="lam"></a>لنگر و 😀 شکلک</p>'
    . '<ul style="list-style-type: square;"><li>یک</li><li>دو</li></ul><ol start="3"><li>سه</li></ol>'
    . '<blockquote cite="https://example.com">نقل</blockquote><hr><figure class="image"><img src="/media/seed/brand/logo.webp" alt="لوگو" width="200" height="169"><figcaption>زیرنویس</figcaption></figure>'
    . '<table style="border-collapse: collapse; width: 100%;" border="1"><colgroup><col style="width: 33.3333%;"><col style="width: 33.3333%;"><col span="2" style="width: 16.66%;"></colgroup><caption>جدول</caption><tbody><tr><td style="border: 1px solid rgb(0, 0, 0); vertical-align: top; width: 33.33%; background-color: #f8fafd;">سلول</td><th scope="col" style="border-style: solid; border-width: 1px; border-color: black;">سر</th><td>س</td><td>د</td></tr></tbody></table>'
    . '<pre class="language-text">code</pre><p><code class="language-php">$x</code> <abbr title="مثال">مثال</abbr> <mark style="background-color: yellow;">علامت</mark></p>'
    . '<script>alert(1)</script><p onclick="x()">بد</p><a href="javascript:alert(1)">بد</a><img src="data:image/svg+xml,x" onerror="y"><iframe src="x"></iframe><p style="position: fixed; top: 0; color: red; background-image: url(x)">استایل</p>';
$out = Sanitize::html($in);
$must = ['font-family: Bodoni Moda', 'color: #e03e2d', 'background-color: #fff6cc', 'class="kb-technical"', 'rel="noopener noreferrer"', 'id="lam"', '😀', 'list-style-type: square', 'start="3"', '<figcaption>', '<colgroup>', 'span="2"', '<caption>', 'border-collapse', 'border-style: solid', 'border-width: 1px', 'border-color: black', 'vertical-align: top', 'background-color: #f8fafd', '<mark', 'abbr title', 'line-height: 2'];
$mustNot = ['<script', 'onclick', 'javascript:', 'onerror', '<iframe', 'position', 'background-image', 'data:image/svg'];
$fail = 0;
foreach ($must as $m) {
    if (!str_contains($out, $m)) { echo "MISSING: $m\n"; $fail++; }
}
foreach ($mustNot as $m) {
    if (str_contains($out, $m)) { echo "LEAKED: $m\n"; $fail++; }
}
echo $out, "\n", $fail ? "FAIL ($fail)\n" : "sanitize OK\n", PHP_EOL;
echo Sanitize::html('<h2>تیتر</h2><p>متن <b>پررنگ</b> <bdi class="kb-technical" lang="en" dir="ltr">DTF</bdi></p><table><tr><td>x</td></tr></table>', 'inline'), "\n";
