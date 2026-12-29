<?php
/** @var array $rows @var int $total @var int $page @var int $perPage @var string $q @var string $action @var string $subject @var int $user @var array $actions @var array $subjects @var array $users @var callable $can */
$query = array_filter(['q' => $q, 'action' => $action, 'subject' => $subject, 'user' => $user ? (string) $user : '']);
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
      <input type="search" class="input" name="q" value="<?= h($q) ?>" placeholder="جستجو در نام کاربری، شناسه مورد یا IP…" dir="auto">
      <select class="input" name="action" data-autosubmit aria-label="عملیات">
        <option value="">همه عملیات‌ها</option>
        <?php foreach ($actions as $k => $l): ?><option value="<?= h($k) ?>"<?= $action === $k ? ' selected' : '' ?>><?= e($l) ?></option><?php endforeach; ?>
      </select>
      <select class="input" name="subject" data-autosubmit aria-label="بخش">
        <option value="">همه بخش‌ها</option>
        <?php foreach ($subjects as $k => $l): ?><option value="<?= h($k) ?>"<?= $subject === $k ? ' selected' : '' ?>><?= e($l) ?></option><?php endforeach; ?>
      </select>
      <select class="input" name="user" data-autosubmit aria-label="کاربر">
        <option value="">همه کاربران</option>
        <?php foreach ($users as $u): ?><option value="<?= $u['id'] ?>"<?= $user === (int) $u['id'] ? ' selected' : '' ?>><?= e($u['name']) ?> (@<?= e($u['username']) ?>)</option><?php endforeach; ?>
      </select>
      <button class="btn btn-light" type="submit"><?= admin_icon('search', 15) ?> جستجو</button>
      <?php if ($query): ?><a class="btn btn-ghost" href="<?= admin_url('audit') ?>">حذف فیلتر</a><?php endif; ?>
    </form>
  </div>
  <div class="card-body tight">
    <table class="table">
      <thead><tr><th>زمان</th><th>کاربر</th><th>عملیات</th><th>IP</th><th>جزئیات</th></tr></thead>
      <tbody>
      <?php foreach ($rows as $r): $data = json_decode((string) $r['data'], true); ?>
        <tr>
          <td class="small nowrap"><?= jalali((string) $r['created_at']) ?></td>
          <td><span class="cell-main"><?= e((string) ($r['username'] ?: '—')) ?></span></td>
          <td>
            <?= admin_badge($actions[$r['action']] ?? (string) $r['action'], match ((string) $r['action']) { 'delete' => 'error', 'create' => 'ok', 'update' => 'info', 'login' => 'light', 'logout' => 'light', default => 'warn' }) ?>
            <?= e($subjects[$r['subject']] ?? (string) $r['subject']) ?><?php if ($r['subject_id']): ?> <span class="muted small">#<?= e((string) $r['subject_id']) ?></span><?php endif; ?>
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
  <?= $total > $perPage ? admin_pager($total, $perPage, $page, admin_url('audit'), $query) : '<div class="pager"><span class="pager-info">' . fa_num($total) . ' مورد</span></div>' ?>
</div>
