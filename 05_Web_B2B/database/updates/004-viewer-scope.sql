-- 004 — The built-in «ناظر» role (viewer, "read only") was seeded with EVERY ".view" permission, including the ones
-- that show customers' personal data, staff accounts, site keys and system information: inbox (+ CSV export), users,
-- site settings, activity log, upkeep and updater. Those are taken away from the system viewer role here; an
-- administrator who wants a particular one back grants it on the «نقش‌ها و دسترسی‌ها» page afterwards.
-- Runs once, data only, a no-op where the permission was never granted. Custom roles are not touched.

DELETE rp FROM `role_permissions` rp
  JOIN `roles` r ON r.id = rp.role_id
  JOIN `permissions` p ON p.id = rp.permission_id
  WHERE r.slug = 'viewer' AND r.is_system = 1
    AND p.`key` IN ('settings.view', 'user.view', 'submission.view', 'audit.view', 'system.view', 'update.view');
