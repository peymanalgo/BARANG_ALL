<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Allow-list based HTML cleaner for rich-text fields (no external dependency).
 * Anything not explicitly allowed is removed, so stored markup can be echoed safely.
 */
final class Sanitize
{
    private const DROP_WITH_CONTENT = ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'option', 'link', 'meta', 'base', 'applet', 'canvas', 'audio', 'video', 'source', 'map', 'area', 'frame', 'frameset', 'noscript', 'template', 'math'];
    private const ALLOWED = [
        'p' => ['class', 'lang', 'dir', 'style'], 'div' => ['class', 'lang', 'dir', 'style'], 'span' => ['class', 'lang', 'dir', 'style'], 'bdi' => ['class', 'lang', 'dir', 'style'],
        'br' => [], 'hr' => ['class', 'style'], 'wbr' => [],
        'strong' => ['style'], 'b' => ['style'], 'em' => ['style'], 'i' => ['style'], 'u' => ['style'], 's' => ['style'], 'del' => ['cite'], 'small' => ['style'], 'sub' => ['style'], 'sup' => ['style'],
        'mark' => ['style'], 'abbr' => ['title'], 'code' => ['class'], 'pre' => ['class'], 'kbd' => [],
        'h2' => ['class', 'style'], 'h3' => ['class', 'style'], 'h4' => ['class', 'style'], 'h5' => ['class', 'style'], 'h6' => ['class', 'style'],
        'ul' => ['class', 'style'], 'ol' => ['start', 'class', 'style'], 'li' => ['class', 'style'], 'blockquote' => ['cite', 'class', 'style'], 'figure' => ['class', 'style'], 'figcaption' => ['class', 'style'],
        'a' => ['href', 'title', 'target', 'rel', 'class', 'lang', 'dir', 'style', 'data-kb-jump', 'aria-controls', 'id'],
        'img' => ['src', 'alt', 'width', 'height', 'class', 'style'],
        'table' => ['class', 'style', 'border', 'cellpadding', 'cellspacing'], 'thead' => ['style'], 'tbody' => ['style'], 'tfoot' => ['style'], 'tr' => ['style'],
        'th' => ['colspan', 'rowspan', 'scope', 'style', 'width', 'height'], 'td' => ['colspan', 'rowspan', 'style', 'width', 'height'],
        'caption' => ['class', 'style'], 'colgroup' => ['class', 'style'], 'col' => ['class', 'span', 'style'],
    ];
    private const INLINE_ONLY = ['a', 'b', 'strong', 'em', 'i', 'u', 's', 'span', 'bdi', 'br', 'small', 'sub', 'sup', 'code', 'wbr'];
    /** Inline CSS the rich-text editor may produce: property => allowed value pattern. Everything else is dropped. */
    private const COLOR = '(?:#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0?\.\d+|1|0))?\)|[a-z]{3,20})';
    private const LENGTH = '(?:0|\d{1,4}(?:\.\d+)?(?:px|pt|em|rem|%)|auto)';
    private const BORDER = '(?:\d{1,3}px\s+(?:solid|dashed|dotted|double|groove|ridge|inset|outset|none)\s+' . self::COLOR . ')';
    private const CSS = [
        'font-family' => '/^[\w\s\x{00C0}-\x{024F}\x{0600}-\x{06FF}.,\x27-]{1,120}$/u',
        'font-size' => '/^(?:\d{1,3}(?:\.\d+)?(?:px|pt|em|rem|%)|xx-small|x-small|small|medium|large|x-large|xx-large|larger|smaller)$/',
        'font-style' => '/^(?:normal|italic|oblique)$/', 'font-weight' => '/^(?:normal|bold|[1-9]00)$/',
        'color' => '/^' . self::COLOR . '$/i', 'background-color' => '/^' . self::COLOR . '$/i',
        'text-align' => '/^(?:left|center|right|justify|start|end)$/', 'text-decoration' => '/^(?:none|underline|line-through|underline line-through)$/',
        'text-indent' => '/^' . self::LENGTH . '$/', 'line-height' => '/^(?:\d{1,3}(?:\.\d+)?(?:px|em|rem|%)?|normal)$/',
        'margin' => '/^(?:' . self::LENGTH . ')(?:\s+(?:' . self::LENGTH . ')){0,3}$/',
        'margin-top' => '/^' . self::LENGTH . '$/', 'margin-right' => '/^' . self::LENGTH . '$/', 'margin-bottom' => '/^' . self::LENGTH . '$/', 'margin-left' => '/^' . self::LENGTH . '$/',
        'padding' => '/^(?:' . self::LENGTH . ')(?:\s+(?:' . self::LENGTH . ')){0,3}$/',
        'padding-top' => '/^' . self::LENGTH . '$/', 'padding-right' => '/^' . self::LENGTH . '$/', 'padding-bottom' => '/^' . self::LENGTH . '$/', 'padding-left' => '/^' . self::LENGTH . '$/',
        'width' => '/^' . self::LENGTH . '$/', 'height' => '/^' . self::LENGTH . '$/', 'max-width' => '/^' . self::LENGTH . '$/',
        'float' => '/^(?:left|right|none)$/', 'display' => '/^(?:block|inline|inline-block|table)$/', 'vertical-align' => '/^(?:top|middle|bottom|baseline|sub|super|text-top|text-bottom)$/',
        'border-collapse' => '/^(?:collapse|separate)$/',
        'border' => '/^' . self::BORDER . '$/i', 'border-top' => '/^' . self::BORDER . '$/i', 'border-right' => '/^' . self::BORDER . '$/i',
        'border-bottom' => '/^' . self::BORDER . '$/i', 'border-left' => '/^' . self::BORDER . '$/i',
        'border-style' => '/^(?:none|hidden|solid|dashed|dotted|double|groove|ridge|inset|outset)(?:\s+(?:none|hidden|solid|dashed|dotted|double|groove|ridge|inset|outset)){0,3}$/',
        'border-width' => '/^(?:' . self::LENGTH . ')(?:\s+(?:' . self::LENGTH . ')){0,3}$/', 'border-color' => '/^' . self::COLOR . '(?:\s+' . self::COLOR . '){0,3}$/i',
        'background' => '/^' . self::COLOR . '$/i', 'background-image' => '/^none$/i',
        'list-style-type' => '/^(?:disc|circle|square|decimal|decimal-leading-zero|lower-roman|upper-roman|lower-alpha|upper-alpha|lower-greek|armenian|georgian|none)$/',
        'white-space' => '/^(?:normal|nowrap|pre-wrap)$/',
    ];

    public static function html(string $html, string $profile = 'content'): string
    {
        $html = trim((string) $html);
        if ($html === '') {
            return '';
        }
        if ($profile === 'text') {
            return self::text($html);
        }
        if (!str_contains($html, '<')) {
            return self::cleanTextEntities($html);
        }
        $internal = libxml_use_internal_errors(true);
        $dom = new \DOMDocument();
        $ok = $dom->loadHTML('<meta charset="utf-8"><div id="__barang_root">' . $html . '</div>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD | LIBXML_NOWARNING);
        libxml_clear_errors();
        libxml_use_internal_errors($internal);
        if (!$ok) {
            return self::text($html);
        }
        $root = $dom->getElementById('__barang_root');
        if (!$root) {
            return self::text($html);
        }
        self::walk($root, $profile === 'inline');
        $out = '';
        foreach ($root->childNodes as $child) {
            $out .= $dom->saveHTML($child);
        }
        $out = trim(preg_replace('~<(br|hr|img)\s*/>~i', '<$1>', $out) ?? '');
        return $out;
    }

    public static function text(string $html): string
    {
        $t = html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        return self::cleanTextEntities($t);
    }

    private static function walk(\DOMNode $node, bool $inlineOnly): void
    {
        // iterate over a copy: children may be removed/unwrapped
        foreach (iterator_to_array($node->childNodes) as $child) {
            if ($child instanceof \DOMComment) {
                $node->removeChild($child); // comments carry nothing for the visitor: editor notes, tracker pixels, conditional junk
                continue;
            }
            if (!$child instanceof \DOMElement) {
                continue;
            }
            $tag = strtolower($child->tagName);
            if (in_array($tag, self::DROP_WITH_CONTENT, true) || ($inlineOnly && !in_array($tag, self::INLINE_ONLY, true)) || $tag === 'svg') {
                if (isset(self::ALLOWED[$tag]) || ($inlineOnly && isset(self::ALLOWED[$tag]))) {
                    self::unwrap($child, $inlineOnly); // allowed elsewhere but not in this profile → keep the text
                } else {
                    $child->parentNode?->removeChild($child);
                }
                continue;
            }
            if (!isset(self::ALLOWED[$tag])) {
                self::unwrap($child, $inlineOnly); // unknown but harmless container → keep children
                continue;
            }
            self::filterAttributes($child, $tag);
            self::walk($child, $inlineOnly);
        }
    }

    private static function unwrap(\DOMElement $el, bool $inlineOnly = false): void
    {
        self::walk($el, $inlineOnly);
        while ($el->firstChild) {
            $el->parentNode?->insertBefore($el->firstChild, $el);
        }
        $el->parentNode?->removeChild($el);
    }

    private static function filterAttributes(\DOMElement $el, string $tag): void
    {
        $allowed = self::ALLOWED[$tag];
        foreach (iterator_to_array($el->attributes) as $attr) {
            $name = strtolower($attr->name);
            $value = $attr->value;
            if (!in_array($name, $allowed, true) || str_starts_with($name, 'on')) {
                $el->removeAttributeNode($attr);
                continue;
            }
            if ($name === 'href' || $name === 'src' || $name === 'cite') {
                if (!self::safeUrl($value, $name === 'src')) {
                    $el->removeAttributeNode($attr);
                    continue;
                }
                $el->setAttribute($name, $value);
            } elseif ($name === 'target') {
                $el->setAttribute('target', '_blank');
                $el->setAttribute('rel', 'noopener noreferrer');
            } elseif ($name === 'class') {
                $tokens = array_filter(preg_split('/\s+/', $value) ?: [], static fn ($c): bool => (bool) preg_match('/^[A-Za-z0-9_-]{1,40}$/', $c));
                $classes = implode(' ', array_slice($tokens, 0, 12));
                if ($classes === '') {
                    $el->removeAttributeNode($attr);
                } else {
                    $el->setAttribute('class', $classes);
                }
            } elseif ($name === 'lang') {
                $el->setAttribute('lang', preg_match('/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/', $value) ? $value : 'fa');
            } elseif ($name === 'dir') {
                $el->setAttribute('dir', in_array($value, ['rtl', 'ltr', 'auto'], true) ? $value : 'auto');
            } elseif ($name === 'style') {
                $css = self::css($value);
                if ($css === '') {
                    $el->removeAttributeNode($attr);
                } else {
                    $el->setAttribute('style', $css);
                }
            } elseif ($name === 'id' || $name === 'data-kb-jump' || $name === 'aria-controls') {
                if (!preg_match('/^[A-Za-z][A-Za-z0-9_-]{0,79}$/', $value)) {
                    $el->removeAttributeNode($attr);
                }
            } elseif (in_array($name, ['width', 'height', 'colspan', 'rowspan', 'start', 'border', 'cellpadding', 'cellspacing', 'span'], true)) {
                $el->setAttribute($name, (string) (int) $value);
            } elseif ($name === 'scope' && !in_array($value, ['col', 'row', 'colgroup', 'rowgroup'], true)) {
                $el->removeAttributeNode($attr);
            }
        }
        if ($tag === 'a' && $el->getAttribute('target') === '_blank' && stripos($el->getAttribute('rel'), 'noopener') === false) {
            $el->setAttribute('rel', trim($el->getAttribute('rel') . ' noopener noreferrer'));
        }
    }

    /** Keep only the declarations of an inline style attribute that the CSS allow-list accepts. */
    public static function css(string $style): string
    {
        $out = '';
        $n = 0;
        foreach (preg_split('/;/', html_entity_decode($style, ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?: [] as $decl) {
            $pos = strpos($decl, ':');
            if ($pos === false || $n >= 16) {
                continue;
            }
            $prop = strtolower(trim(substr($decl, 0, $pos)));
            $value = trim(preg_replace('/\s+/', ' ', substr($decl, $pos + 1)) ?? '');
            if (isset(self::CSS[$prop]) && preg_match('/[\\\\<>{}&"\']/', $value) === 0 && preg_match(self::CSS[$prop], $value)) {
                $out .= $prop . ': ' . $value . '; ';
                $n++;
            }
        }
        return rtrim($out, ' ');
    }

    public static function safeUrl(string $url, bool $allowMedia = false): bool
    {
        $url = trim(html_entity_decode($url, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        // a backslash is turned into a slash by every browser: "/\evil.example" would leave the site although it looks relative
        if ($url === '' || preg_match('/[\s\x00-\x1f<>"\\\\]/', $url)) {
            return false;
        }
        if (str_starts_with($url, '#') || str_starts_with($url, '/') || preg_match('#^[a-z0-9._-]+(/[^\s]*)?$#i', $url) && !str_contains($url, ':')) {
            return true;
        }
        if (preg_match('#^(https?:|mailto:|tel:)#i', $url)) {
            return true;
        }
        if ($allowMedia && preg_match('#^data:image/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$#i', $url)) {
            return true;
        }
        return false;
    }

    private static function cleanTextEntities(string $t): string
    {
        return trim(preg_replace('/\s+/u', ' ', $t) ?? $t);
    }
}
