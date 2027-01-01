<?php
declare(strict_types=1);

namespace App\Core;

final class Upload
{
    public const KINDS = ['image', 'video', 'file'];

    /**
     * Store one uploaded file under public/media/<folder>/YYYYMM/<random>.<ext>.
     * $folder is "uploads" (the media library) or "submissions" (files visitors send with a public form).
     *
     * @param array{name:string,tmp_name:string,error:int|string,size:int|string,type:string} $file
     * @return array{path:string,mime:string,size:int,width:?int,height:?int,name:string,ext:string}
     */
    public static function save(array $file, string $kind = 'auto', string $folder = 'uploads'): array
    {
        $err = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
        if ($err === UPLOAD_ERR_NO_FILE) {
            throw new \InvalidArgumentException('فایلی انتخاب نشده است.');
        }
        if ($err !== UPLOAD_ERR_OK) {
            throw new \InvalidArgumentException(match ($err) {
                UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'حجم فایل بیش از حد مجاز است.',
                UPLOAD_ERR_PARTIAL => 'فایل به‌طور کامل آپلود نشد؛ دوباره تلاش کنید.',
                default => 'آپلود فایل با خطا مواجه شد.',
            });
        }
        $tmp = (string) ($file['tmp_name'] ?? '');
        if (!is_uploaded_file($tmp)) {
            throw new \InvalidArgumentException('فایل آپلودشده معتبر نیست.');
        }
        $size = (int) $file['size'];
        $max = (int) config('upload.max_mb', 120) * 1048576;
        if ($size > $max) {
            throw new \InvalidArgumentException('حجم فایل بیش از حد مجاز (' . fa_num((int) ($max / 1048576)) . ' مگابایت) است.');
        }
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = (string) $finfo->file($tmp);
        $origName = mb_substr(basename(str_replace('\\', '/', (string) ($file['name'] ?? 'file'))), 0, 200);
        $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));

        $kind = in_array($kind, self::KINDS, true) ? $kind : 'auto';
        if ($kind === 'auto') {
            $kind = str_starts_with($mime, 'image/') ? 'image' : (str_starts_with($mime, 'video/') ? 'video' : 'file');
        }
        $allowedMimes = (array) config('upload.' . $kind . '_mime', []);
        $allowedExts = (array) config('upload.' . $kind . '_ext', []);
        if (!in_array($mime, $allowedMimes, true) && !($kind === 'file' && $ext !== '' && in_array($ext, $allowedExts, true))) {
            throw new \InvalidArgumentException('نوع فایل مجاز نیست. فقط ' . implode('، ', $allowedExts) . '.');
        }
        // The stored extension always comes from the allow-list, or from the detected type: an uploaded name like
        // "x.php5" with permitted content must never keep an extension a server could execute.
        if ($ext === '' || !in_array($ext, $allowedExts, true)) {
            $ext = self::extForMime($mime);
        }
        if ($mime === 'image/svg+xml') {
            file_put_contents($tmp, self::cleanSvg((string) file_get_contents($tmp)));
        }

        $width = $height = null;
        if ($kind === 'image' && $mime !== 'image/svg+xml') {
            $info = @getimagesize($tmp);
            if ($info === false) {
                throw new \InvalidArgumentException('فایل تصویر معتبر نیست.');
            }
            [$width, $height] = [$info[0], $info[1]];
        }

        $folder = in_array($folder, ['uploads', 'submissions'], true) ? $folder : 'uploads';
        $rel = '/media/' . $folder . '/' . date('Ym') . '/' . token(16) . '.' . $ext;
        $dest = PUBLIC_PATH . $rel;
        if (!is_dir(dirname($dest)) && !@mkdir(dirname($dest), 0775, true) && !is_dir(dirname($dest))) {
            throw new \RuntimeException('پوشه آپلود قابل نوشتن نیست (public/media/' . $folder . ').');
        }
        if (!move_uploaded_file($tmp, $dest)) {
            throw new \RuntimeException('ذخیره فایل ممکن نشد؛ دسترسی نوشتن در public/media/uploads را بررسی کنید.');
        }
        @chmod($dest, 0644);
        return ['path' => $rel, 'mime' => $mime, 'size' => $size, 'width' => $width, 'height' => $height, 'name' => $origName, 'ext' => $ext];
    }

    /** Save a file that already sits on disk (used by the media library "import from seed"). */
    public static function import(string $source, string $title = ''): array
    {
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = (string) $finfo->file($source);
        $ext = self::extForMime($mime) ?: strtolower(pathinfo($source, PATHINFO_EXTENSION));
        $rel = '/media/uploads/' . date('Ym') . '/' . token(16) . '.' . $ext;
        $dest = PUBLIC_PATH . $rel;
        if (!is_dir(dirname($dest))) {
            @mkdir(dirname($dest), 0775, true);
        }
        copy($source, $dest);
        $info = @getimagesize($dest);
        return self::register($rel, $mime, (int) filesize($dest), $info ? $info[0] : null, $info ? $info[1] : null, $title ?: basename($source));
    }

    /** Add a file to the media table (idempotent on path). */
    public static function register(string $path, string $mime, int $size, ?int $width, ?int $height, string $title = ''): array
    {
        $existing = Database::fetch('SELECT * FROM media WHERE path = ?', [$path]);
        if ($existing) {
            return $existing;
        }
        Database::insert('media', ['path' => $path, 'filename' => mb_substr(basename($path), 0, 255), 'mime' => $mime, 'size' => $size, 'width' => $width, 'height' => $height, 'title' => mb_substr($title, 0, 200), 'created_at' => now()]);
        return Database::fetch('SELECT * FROM media WHERE path = ?', [$path]);
    }

    public static function extForMime(string $mime): string
    {
        return match ($mime) {
            'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif', 'image/svg+xml' => 'svg', 'image/avif' => 'avif',
            'video/mp4' => 'mp4', 'video/webm' => 'webm', 'video/quicktime' => 'mov', 'application/pdf' => 'pdf', 'application/zip' => 'zip',
            default => 'bin',
        };
    }

    /** Value for the accept attribute of a file input: the configured types, so the file picker only offers what save() keeps. */
    public static function accept(array $kinds = ['image', 'video', 'file']): string
    {
        $list = [];
        foreach ($kinds as $kind) {
            foreach (array_merge((array) config('upload.' . $kind . '_mime', []), array_map(static fn (string $e): string => '.' . $e, (array) config('upload.' . $kind . '_ext', []))) as $type) {
                $list[$type] = true;
            }
        }
        return implode(',', array_keys($list));
    }

    /** Removes a stored file (library upload or a visitor's attachment) from disk and from the media table. */
    public static function delete(string $path): void
    {
        $path = '/' . ltrim($path, '/');
        if ((str_starts_with($path, '/media/uploads/') || str_starts_with($path, '/media/submissions/')) && !str_contains($path, '..') && is_file(PUBLIC_PATH . $path)) {
            @unlink(PUBLIC_PATH . $path);
        }
        Database::delete('media', 'path = ?', [$path]);
    }

    /** Very small SVG cleaner: strips scripts, event handlers, foreign objects and external references. */
    public static function cleanSvg(string $svg): string
    {
        $svg = (string) preg_replace('~<\s*(script|foreignObject|iframe|object|embed|use)\b[^>]*>.*?<\s*/\s*\1\s*>~is', '', $svg);
        $svg = (string) preg_replace('~<\s*(script|foreignObject|iframe|object|embed|use)\b[^>]*/?>~is', '', $svg);
        $svg = (string) preg_replace('~\son[a-z]+\s*=\s*(".*?"|\'.*?\'|[^\s>]+)~is', '', $svg);
        $svg = (string) preg_replace('~(href|xlink:href)\s*=\s*("|\')\s*(javascript:|data:|https?:)~is', '$1=$2', $svg);
        $svg = (string) preg_replace('~javascript\s*:~i', '', $svg);
        // What is left must be harmless even for a browser that decodes entities ("java&#115;cript:") or ignores control
        // characters between the letters of the scheme. Tags are checked as written: an entity-encoded "&lt;script" is text, not a tag.
        $probe = (string) html_entity_decode($svg, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $gap = '[\x00-\x20]*';
        if (preg_match('~j' . $gap . 'a' . $gap . 'v' . $gap . 'a' . $gap . 's' . $gap . 'c' . $gap . 'r' . $gap . 'i' . $gap . 'p' . $gap . 't' . $gap . ':~i', $probe)
            || preg_match('~vbscript' . $gap . ':~i', $probe)
            || preg_match('~<\s*(script|foreignobject|iframe|object|embed|use)\b~i', $svg)) {
            throw new \InvalidArgumentException('فایل SVG حاوی محتوای غیرمجاز (اسکریپت یا نشانی خطرناک) است؛ بدون آن دوباره ذخیره کنید.');
        }
        return $svg;
    }
}
