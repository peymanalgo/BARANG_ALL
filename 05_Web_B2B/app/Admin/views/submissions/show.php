<?php
/** @var array $row @var array $values @var array $labels @var array $statuses @var array $files @var array $replies @var callable $can */
$canEdit = $can('submission.edit');
$ltr = static fn (string $k): bool => (bool) preg_match('/^(email|tel|url|website|site|mobile|phone)/', $k);
$email = \App\Admin\SubmissionsController::senderEmail($values);
$replySubject = 'پاسخ: ' . (string) ($row['form_title'] ?: 'پیام شما');
$replyBody = "سلام " . (string) ($values['name'] ?? '') . ",\n\n\n\n--\n" . config('app.name');
?>
<div class="page-head">
  <div>
    <h1><?= e($title) ?></h1>
    <p class="desc"><?= jalali((string) $row['created_at']) ?> · IP <span class="ltr"><?= e((string) $row['ip']) ?></span> · زبان: <?= e(strtoupper((string) ($row['lang'] ?: 'fa'))) ?></p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('submissions') ?>"><?= admin_icon('chevron-right', 14) ?> همه پیام‌ها</a></div>
</div>
<?= admin_alerts() ?>
<div class="split">
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>متن پیام</h2><span class="sub"><?= e($row['form_title'] ?: (string) $row['form_key']) ?></span></div>
      <div class="card-body">
        <dl class="kv">
          <?php foreach ($values as $k => $v): if (str_starts_with((string) $k, '_')) { continue; } ?>
            <dt><?= e($labels[$k] ?? (string) $k) ?></dt>
            <dd class="<?= $ltr((string) $k) ? 'ltr' : '' ?>"><?php
              if (filter_var((string) $v, FILTER_VALIDATE_EMAIL)) { echo '<a href="mailto:' . h((string) $v) . '" dir="ltr">' . h((string) $v) . '</a>'; }
              elseif (preg_match('#^https?://#', (string) $v)) { echo '<a href="' . h((string) $v) . '" target="_blank" rel="noopener" dir="ltr">' . h((string) $v) . '</a>'; }
              else { echo nl2br(h((string) $v)); } ?></dd>
          <?php endforeach; ?>
          <?php foreach ($files as $f): ?>
            <dt><?= e($f['label']) ?></dt>
            <dd class="ltr"><a href="<?= h(media_url($f['path'])) ?>" target="_blank" rel="noopener"><?= e($f['name']) ?></a> <span class="muted small">(<?= e(bytes_format($f['size'])) ?>)</span></dd>
          <?php endforeach; ?>
          <?php if ($values === [] && $files === []): ?><dt>—</dt><dd class="muted">مقداری ثبت نشده است.</dd><?php endif; ?>
        </dl>
      </div>
    </div>
    <?php if ($replies): ?>
      <div class="card">
        <div class="card-head"><h2>پاسخ‌های ارسال‌شده</h2><span class="sub"><?= fa_num(count($replies)) ?> پاسخ</span></div>
        <div class="card-body tight">
          <div class="table-wrap">
          <table class="table">
            <thead>
            <tr><th scope="col">تاریخ</th><th scope="col">گیرنده</th><th scope="col">موضوع</th><th scope="col">ارسال</th><th scope="col">کاربر</th></tr>
            </thead>
            
            <tbody>
              <?php foreach ($replies as $r): ?>
                <tr>
                  <td class="nowrap"><?= e(jalali((string) $r['created_at'])) ?></td>
                  <td class="ltr small"><?= e((string) $r['email_to']) ?></td>
                  <td class="cell-main"><?= e((string) $r['subject']) ?><div class="cell-sub"><?= e(str_limit((string) $r['body'], 120)) ?></div></td>
                  <td><?= $r['sent'] ? admin_badge('ارسال شد', 'ok') : admin_badge('ناموفق', 'danger') ?></td>
                  <td class="cell-sub"><?= e($r['user_name'] ?? '—') ?></td>
                </tr>
                <tr><td colspan="5" class="reply-body"><?= nl2br(h((string) ($r['body'] ?? ''))) ?></td></tr>
              <?php endforeach; ?>
            </tbody>
          </table>
          </div>
        </div>
      </div>
    <?php endif; ?>
    <div class="card">
      <div class="card-head"><h2>اطلاعات فنی</h2></div>
      <div class="card-body">
        <dl class="kv">
          <dt>مرورگر</dt><dd class="small"><?= e(mb_substr((string) $row['user_agent'], 0, 200) ?: '—') ?></dd>
          <dt>IP</dt><dd class="ltr"><?= e((string) $row['ip']) ?></dd>
          <dt>دریافت</dt><dd><?= jalali((string) $row['created_at']) ?></dd>
        </dl>
      </div>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px">
    <div class="card">
      <div class="card-head"><h2>ارسال پاسخ</h2></div>
      <div class="card-body">
        <?php if ($canEdit): ?>
          <?php if ($email !== ''): ?>
          <?= admin_form_open(admin_url('submissions/' . $row['id'] . '/reply'), ['id' => 'reply-form', 'data-confirm' => 'پاسخ برای گیرنده ارسال شود؟']) ?>
          <div class="form">
            <?= admin_field(['name' => 'email_to', 'label' => 'گیرنده', 'dir' => 'ltr', 'value' => (string) admin_old('email_to', $email), 'required' => true, 'autocomplete' => 'off']) ?>
            <?= admin_field(['name' => 'subject', 'label' => 'موضوع', 'value' => (string) admin_old('subject', $replySubject), 'required' => true]) ?>
            <?= admin_field(['name' => 'body', 'label' => 'متن پاسخ', 'type' => 'textarea', 'rows' => 10, 'value' => (string) admin_old('body', $replyBody), 'required' => true, 'hint' => 'متن ساده ارسال می‌شود؛ پس از ارسال، وضعیت پیام «پاسخ داده‌شده» می‌شود و پاسخ در پرونده پیام می‌ماند.']) ?>
            <div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('mail', 15) ?> ارسال پاسخ</button>
              <a class="btn btn-light" href="mailto:<?= h($email) ?>?<?= h(http_build_query(['subject' => (string) admin_old('subject', $replySubject), 'body' => (string) admin_old('body', $replyBody)], '', '&', PHP_QUERY_RFC3986)) ?>" title="باز شدن در برنامه‌ی ایمیل شما با همین موضوع و متن"><?= admin_icon('external', 14) ?> برنامه ایمیل</a></div>
          </div>
          </form>
          <?php else: ?>
            <p class="hint">این پیام نشانی ایمیل معتبری ندارد؛ با تلفن یا سایر اطلاعات تماس پاسخ دهید.</p>
          <?php endif; ?>
        <?php else: ?>
          <p class="hint">برای ارسال پاسخ به دسترسی «ویرایش پیام‌ها» نیاز است.</p>
        <?php endif; ?>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h2>وضعیت و یادداشت</h2></div>
      <div class="card-body">
        <?= admin_form_open(admin_url('submissions/' . $row['id']), ['id' => 'submission-form']) ?>
        <div class="form">
          <?= admin_field(['name' => 'status', 'label' => 'وضعیت', 'type' => 'select', 'options' => $statuses, 'value' => (string) $row['status'], 'readonly' => !$canEdit]) ?>
          <?= admin_field(['name' => 'note', 'label' => 'یادداشت داخلی', 'type' => 'textarea', 'rows' => 6, 'value' => (string) admin_old('note', (string) ($row['note'] ?? '')), 'readonly' => !$canEdit, 'hint' => 'فقط در کنترل پنل دیده می‌شود.']) ?>
          <?php if ($canEdit): ?><div class="form-actions"><button class="btn btn-primary" type="submit"><?= admin_icon('check') ?> ذخیره</button></div><?php endif; ?>
        </div>
        </form>
      </div>
    </div>
    <?php if ($canEdit): ?>
      <form method="post" action="<?= admin_url('submissions/' . $row['id'] . '/delete') ?>" data-confirm="این پیام حذف شود؟"><?= \App\Core\Csrf::field() ?><button class="btn btn-danger" type="submit"><?= admin_icon('trash', 15) ?> حذف پیام</button></form>
    <?php endif; ?>
  </div>
</div>
