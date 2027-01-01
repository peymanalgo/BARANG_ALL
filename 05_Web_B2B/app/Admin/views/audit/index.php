<?php
/** @var array $rows @var int $total @var int $page @var int $perPage @var string $q @var string $action @var string $subject @var int $user @var array $actions @var array $subjects @var array $users @var callable $can */
$query = array_filter(['q' => $q, 'action' => $action, 'subject' => $subject, 'user' => $user ? (string) $user : '']);
$userOptions = [];
foreach ($users as $u) { $userOptions[(string) $u['id']] = $u['name'] . ' (@' . $u['username'] . ')'; }
?>
<div class="page-head">
  <div>
    <h1>گزارش فعالیت‌ها</h1>
    <p class="desc">هر تغییر در محتوا، تنظیمات، کاربران و دسترسی‌ها با زمان، کاربر و نشانی IP ثبت می‌شود. این گزارش فقط خواندنی است.</p>
  </div>
  <div class="actions"><a class="btn btn-light" href="<?= admin_url('audit/export') ?><?= $query ? '?' . h(http_build_query($query)) : '' ?>"><?= admin_icon('download', 15) ?> خروجی Excel (CSV)</a></div>
</div>
<?= admin_alerts() ?>
<div class="card">
  <div class="card-body">
    <form method="get" action="<?= admin_url('audit') ?>" class="media-bar">
      <input type="search" class="input" name="q" value="<?= h($q) ?>" placeholder="جستجو در نام کاربری، شناسه مورد یا IP…" dir="auto" aria-label="جستجو">
      <?= admin_input('select', 'action', $action, ['options' => $actions, 'placeholder' => 'همه عملیات‌ها', 'attrs' => 'data-autosubmit aria-label="عملیات"']) ?>
      <?= admin_input('select', 'subject', $subject, ['options' => $subjects, 'placeholder' => 'همه بخش‌ها', 'attrs' => 'data-autosubmit aria-label="بخش"']) ?>
      <?= admin_input('select', 'user', $user ? (string) $user : '', ['options' => $userOptions, 'placeholder' => 'همه کاربران', 'attrs' => 'data-autosubmit aria-label="کاربر"']) ?>
      <button class="btn btn-light" type="submit"><?= admin_icon('search', 15) ?> جستجو</button>
      <?php if ($query): ?><a class="btn btn-ghost" href="<?= admin_url('audit') ?>">حذف فیلتر</a><?php endif; ?>
    </form>
  </div>
  <div class="card-body tight">
    <div class="table-wrap">
    <table class="table">
      <thead>
      <tr><th scope="col">زمان</th><th scope="col">کاربر</th><th scope="col">عملیات</th><th scope="col">IP</th><th scope="col">جزئیات</th></tr>
      </thead>
      
      <tbody>
      <?php foreach ($rows as $r): $data = json_decode((string) $r['data'], true);
        // what the row is about: sign-in/out concerns the actor himself; a settings save is named by its page
        $isAuth = in_array((string) $r['action'], ['login', 'logout'], true);
        $about = '';
        if (!$isAuth && $r['subject_id']) {
            $about = $r['subject'] === 'settings' && \App\Admin\SettingsSchema::has((string) $r['subject_id'])
                ? ' — ' . \App\Admin\SettingsSchema::get((string) $r['subject_id'])['title']
                : ' <span class="muted small">#' . e((string) $r['subject_id']) . '</span>';
        }
      ?>
        <tr>
          <td class="small nowrap"><?= jalali((string) $r['created_at']) ?></td>
          <td><span class="cell-main"><?= e((string) ($r['username'] ?: '—')) ?></span></td>
          <td>
            <?= admin_badge($actions[$r['action']] ?? (string) $r['action'], match ((string) $r['action']) { 'delete' => 'error', 'create' => 'ok', 'update' => 'info', 'login' => 'light', 'logout' => 'light', default => 'warn' }) ?>
            <?= $isAuth ? '' : e($subjects[$r['subject']] ?? (string) $r['subject']) . $about ?>
          </td>
          <td class="small ltr muted"><?= e((string) ($r['ip'] ?: '—')) ?></td>
          <td class="small">
            <?php if (is_array($data)): $title = (string) ($data['title'] ?? $data['name'] ?? $data['username'] ?? $data['path'] ?? ''); if ($title !== '') { echo e(mb_substr($title, 0, 80)); } ?>
              <details class="inline-details"><summary>جزئیات</summary><pre class="ltr" dir="ltr"><?= e(json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)) ?></pre></details>
            <?php else: ?><span class="muted">—</span><?php endif; ?>
          </td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$rows): ?><tr><td colspan="5" class="empty">فعالیتی با این فیلتر پیدا نشد.</td></tr><?php endif; ?>
      </tbody>
    </table>
    </div>
  </div>
  <?= $total > $perPage ? admin_pager($total, $perPage, $page, admin_url('audit'), $query) : '<div class="pager"><span class="pager-info">' . fa_num($total) . ' مورد</span></div>' ?>
</div>
