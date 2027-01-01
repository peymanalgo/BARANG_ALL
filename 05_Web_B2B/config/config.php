<?php
declare(strict_types=1);

use App\Core\Env;

return [
    'app' => [
        'name'      => Env::get('APP_NAME', 'BARANG B2B'),
        'env'       => Env::get('APP_ENV', 'production'),          // local | production
        'debug'     => Env::bool('APP_DEBUG', false),
        'url'       => rtrim((string) Env::get('APP_URL', ''), '/'), // e.g. https://brng.ir (no trailing slash)
        'timezone'  => Env::get('APP_TIMEZONE', 'Asia/Tehran'),
    ],

    'db' => [
        'host'   => Env::get('DB_HOST', 'localhost'),
        'port'   => (int) Env::get('DB_PORT', 3306),
        'name'   => Env::get('DB_NAME', 'b2b'),
        'user'   => Env::get('DB_USER', 'b2b'),
        'pass'   => Env::get('DB_PASS', ''),
        'prefix' => Env::get('DB_PREFIX', ''),
    ],

    'session' => [
        'name'   => 'barang_sid',
        'lifetime' => 120,        // minutes; also the panel's inactivity timeout (Auth::touch)
        'path'   => '/',
        'domain' => Env::get('SESSION_DOMAIN', ''),
        'secure' => Env::bool('SESSION_SECURE', false), // an extra switch; HTTPS is detected on its own (Request::https())
    ],

    'mail' => [
        'from'      => Env::get('MAIL_FROM', ''),
        'from_name' => Env::get('MAIL_FROM_NAME', 'BARANG'),
    ],

    'upload' => [
        'max_mb'     => 120,
        'image_ext'  => ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'avif'],
        'video_ext'  => ['mp4', 'webm', 'mov', 'm4v'],
        'file_ext'   => ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'rar'],
        'image_mime' => ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'image/avif'],
        'video_mime' => ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'],
        'file_mime'  => ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                         'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                         'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
                         'application/zip', 'application/x-rar-compressed'],
    ],

    // First super administrator (only used when the users table is still empty).
    'admin' => [
        'name'     => Env::get('ADMIN_NAME', 'مدیر سامانه'),
        'username' => Env::get('ADMIN_USERNAME', 'admin'),
        'email'    => Env::get('ADMIN_EMAIL', 'admin@example.com'),
        'password' => Env::get('ADMIN_PASSWORD', 'Admin@12345'),
    ],
];
