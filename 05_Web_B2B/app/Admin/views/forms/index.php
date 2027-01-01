<?php
/** @var array $rows @var callable $can */
$canEdit = $can('form.edit');
?>
<div class="page-head">
  <div>
    <h1>فرم‌ها</h1>
    <p class="desc">فرم «تماس با ما» و «درخواست همکاری» و هر فرم دیگری که بسازید. فیلدها، ترتیب آن‌ها، متن دکمه ارسال و پیام موفقیت را اینجا ویرایش کنید. پیام‌های ارسال‌شده در «پیام‌های دریافتی» می‌نشینند.</p>
  </div>
  <div class="actions">
    <a class="btn btn-light" href="<?= admin_url('submissions') ?>"><?= admin_icon('inbox', 15) ?> پیام‌های دریافتی</a>
    <?php if ($canEdit): ?><a class="btn btn-primary" href="<?= admin_url('forms/new') ?>"><?= admin_icon('plus', 16) ?> فرم جدید</a><?php endif; ?>
  </div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><th scope="col">فرم</th><th scope="col">کلید</th><th scope="col">فیلدها</th><th scope="col">پیام‌ها</th><th scope="col">اعلان ایمیل</th><th scope="col">نمایش</th><th scope="col" style="text-align:end">عملیات</th></tr>
      </thead>
      
      <tbody>
      <?php foreach ($rows as $r): ?>
        <tr>
          <td><span class="cell-main"><?= e($r['title_fa'] ?: $r['title_en']) ?></span><div class="cell-sub ltr"><?= e((string) $r['title_en']) ?></div></td>
          <td class="ltr small muted"><?= e($r['key']) ?></td>
          <td><?= fa_num((int) $r['fields']) ?></td>
          <td><?php if ((int) $r['fresh']): ?><a href="<?= admin_url('submissions?form=' . (int) $r['id'] . '&status=new') ?>"><?= admin_badge(fa_num((int) $r['fresh']) . ' جدید', 'gold') ?></a><?php endif; ?> <span class="muted"><?= fa_num((int) $r['submissions']) ?> کل</span></td>
          <td><?php if ($r['notify']): ?><?= admin_badge('فعال', 'ok') ?> <span class="ltr small" title="نشانی گیرنده اعلان"><?= e(str_limit((string) $r['email_to'], 48)) ?></span><?php else: ?><span class="muted">—</span><?php endif; ?></td>
          <td><?= $r['enabled'] ? admin_badge('فعال', 'ok') : admin_badge('غیرفعال', 'light') ?></td>
          <td class="row-actions"><a class="btn btn-light btn-xs" href="<?= admin_url('forms/' . $r['id']) ?>"><?= admin_icon('edit', 13) ?> <?= $canEdit ? 'ویرایش' : 'مشاهده' ?></a></td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="7" class="empty">فرمی تعریف نشده است.</td></tr><?php endif; ?>
      </tbody>
    </table>
    </div>
  </div>
</div>
