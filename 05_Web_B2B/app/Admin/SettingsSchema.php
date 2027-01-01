<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;

/**
 * Control-panel definition of every site setting (table `settings`, group => name).
 * Field: [label, type?, bi?, hint?, options?, rows?, ltr?, section?]
 *   type: text (default) | textarea | html | url | email | image | video | select | checkbox | json | repeater
 *   bi:   trilingual value ['fa' => …, 'en' => …, 'es' => …] → three inputs (Persian mandatory, the others fall back to it)
 *   plain: true for textarea fields that must stay plain text (no rich-text editor)
 *   html fields and textareas without "plain" open the rich-text editor (TinyMCE) and are sanitised with app/Core/Sanitize.php
 */
final class SettingsSchema
{
    /** @return array<string, array{title:string, perm:string, nav:string, desc:string, fields:array}> */
    public static function groups(): array
    {
        $L = ['ltr' => true];
        $arrow = ['hint' => 'یک نماد یا حروف کوتاه؛ برای نمونه ↖ یا ←.'];
        $act = ['options' => ['dialog' => 'باز کردن فرم همکاری (دیالوگ)', 'link' => 'پیوند به نشانی', 'scroll' => 'پیمایش به یک بخش صفحه']];

        return [
            'site' => ['title' => 'تنظیمات عمومی سایت', 'perm' => 'settings', 'nav' => 'settings', 'desc' => 'اطلاعات پایه سایت، عنوان مرورگر، لوگو و پیام‌های فرم‌ها.', 'fields' => [
                'title' => ['عنوان سایت (تب مرورگر)', 'bi' => true, 'required' => true],
                'description' => ['توضیح سایت (متا)', 'type' => 'textarea', 'plain' => true, 'bi' => true],
                'company' => ['نام شرکت', 'bi' => true, 'required' => true],
                'logo_alt' => ['متن جایگزین لوگو', 'bi' => true, 'hint' => 'برای دسترس‌پذیری و موتورهای جستجو.'],
                'favicon' => ['آیکون سایت (favicon)', 'type' => 'image', 'hint' => 'فایل PNG با ابعاد مربع؛ نسخه‌های ۳۲ و ۱۸۰ پیکسلی هم به‌طور خودکار استفاده می‌شوند.'],
                'social_image' => ['تصویر اشتراک‌گذاری اجتماعی (OG)', 'type' => 'image', 'hint' => 'وقتی نشانی سایت در شبکه‌های اجتماعی یا پیام‌رسان‌ها به اشتراک گذاشته می‌شود نمایش داده می‌شود؛ ترجیحاً ۱۲۰۰×۶۳۰ پیکسل.'],
                'default_lang' => ['زبان پیش‌فرض سایت', 'type' => 'select', 'options' => ['fa' => 'فارسی', 'en' => 'English', 'es' => 'Español']],
                'website_url' => ['نشانی وب‌سایت اصلی', 'type' => 'url', 'hint' => 'برای پیوند «وب‌سایت اصلی» در فوتر و بخش تماس.'],
                'copyright' => ['متن کپی‌رایت', 'bi' => true],
                'form_success' => ['پیام موفقیت فرم‌ها', 'type' => 'textarea', 'plain' => true, 'bi' => true, 'hint' => 'پیش‌فرض؛ هر فرم می‌تواند پیام اختصاصی داشته باشد.'],
                'form_error' => ['پیام خطای فرم‌ها', 'type' => 'textarea', 'plain' => true, 'bi' => true],
                'allow_robots' => ['اجازه ایندکس موتورهای جستجو', 'type' => 'checkbox', 'hint' => 'در robots.txt نوشته می‌شود؛ برای سایت در حال ساخت خاموش کنید.'],
                // the maintenance switch itself lives on one page only («نگهداشت سامانه»), so it has one permission and one audit trail
                'maintenance_message' => ['پیام حالت تعطیلی', 'type' => 'textarea', 'plain' => true, 'bi' => true, 'section' => 'حالت تعطیلی', 'hint' => 'روشن و خاموش کردن حالت تعطیلی در «نگهداشت سامانه» انجام می‌شود.'],
            ]],
            'header' => ['title' => 'هدر و لوگو', 'perm' => 'header', 'nav' => 'header', 'desc' => 'نوار بالا، لوگو، برند، دکمه اصلی و برچسب‌های منو.', 'fields' => [
                'logo' => ['لوگو', 'type' => 'image', 'hint' => 'تصویر WebP یا PNG با پس‌زمینه شفاف؛ نسبت تصویر در هدر حفظ می‌شود.'],
                'brand_text' => ['متن کنار لوگو', 'bi' => true],
                'topbar_right' => ['متن نوار بالا (سمت راست)', 'bi' => true],
                'topbar_left' => ['متن نوار بالا (سمت چپ)', 'bi' => true],
                'cta_label' => ['متن دکمه اصلی هدر', 'bi' => true],
                'cta_action' => ['عمل دکمه اصلی هدر', 'type' => 'select'] + $act,
                'cta_url' => ['نشانی دکمه اصلی هدر', 'ltr' => true, 'hint' => 'نشانی نسبی مثل #partnership یا نشانی کامل.'],
                'cta_arrow' => ['نماد دکمه اصلی'] + $arrow,
                'menu_label' => ['برچسب دکمه منو (موبایل)', 'bi' => true],
                'nav_aria' => ['متن دسترس‌پذیری منوی اصلی', 'bi' => true],
                'show_locales' => ['نمایش دکمه‌های تغییر زبان (فا / EN / ES)', 'type' => 'checkbox'],
                'home_aria' => ['متن دسترس‌پذیری پیوند خانه', 'bi' => true],
            ]],
            'hero' => ['title' => 'هیرو و کلاژ — متن‌ها', 'perm' => 'hero', 'nav' => 'hero', 'desc' => 'متن‌های بخش آغازین، دکمه‌ها، برچسب‌های ویرایشگر کلاژ و تصاویر میراث. چیدمان کلاژ و دنیاها را با دکمه‌ی «دنیاها، صحنه‌ها و قطعه‌ها» بالای همین صفحه مدیریت کنید.', 'fields' => [
                'eyebrow' => ['سطر معرفی بالای عنوان', 'ltr' => true],
                'word' => ['واژه نمایشی (COLOUR)', 'ltr' => true],
                'word_dot' => ['نقطه رنگی واژه', 'ltr' => true, 'hint' => 'فقط کاراکتر نقطه؛ رنگ آن در طراحی سایت تعریف شده است.'],
                'title' => ['عنوان اصلی', 'type' => 'textarea', 'bi' => true, 'required' => true, 'hint' => 'برای شکست خط، در ویرایشگر Shift+Enter را بزنید.'],
                'text' => ['متن توضیحی', 'type' => 'textarea', 'bi' => true],
                'primary_label' => ['متن دکمه اصلی', 'bi' => true],
                'primary_action' => ['عمل دکمه اصلی', 'type' => 'select'] + $act,
                'primary_url' => ['نشانی دکمه اصلی', 'ltr' => true],
                'secondary_label' => ['متن دکمه ثانویه', 'bi' => true],
                'secondary_url' => ['نشانی دکمه ثانویه', 'ltr' => true],
                'scroll_label' => ['برچسب پیمایش به پایین', 'bi' => true],
                'scroll_url' => ['نشانی پیمایش به پایین', 'ltr' => true],
                'scroll_arrow' => ['نماد پیمایش'] + $arrow,
                'art_only_label' => ['برچسب دکمه «فقط کلاژ»'],
                'show_text_label' => ['برچسب دکمه «نمایش متن»'],
                'art_only_aria' => ['متن دسترس‌پذیری حالت فقط کلاژ', 'bi' => true],
                'tabs_aria' => ['متن دسترس‌پذیری نوار انتخاب کلاژ', 'bi' => true],
                'select_aria' => ['متن دسترس‌پذیری انتخاب ترکیب', 'bi' => true],
                'select_title' => ['عنوان انتخاب ترکیب', 'bi' => true],
                'shuffle_aria' => ['متن دسترس‌پذیری دکمه کلاژ بعدی', 'bi' => true],
                'shuffle_text' => ['نماد دکمه کلاژ بعدی'],
                'heritage_map' => ['تصویر میراث — نقشه', 'type' => 'image'],
                'heritage_bird' => ['تصویر میراث — پرنده', 'type' => 'image'],
                'heritage_tea' => ['تصویر میراث — چای', 'type' => 'image'],
                'heritage_rumi' => ['تصویر میراث — خوشنویسی', 'type' => 'image'],
                'editor_title' => ['ویرایشگر کلاژ — عنوان', 'bi' => true, 'section' => 'ویرایشگر کلاژ (دکمه «جابه‌جایی تصاویر»)'],
                'editor_text' => ['ویرایشگر کلاژ — راهنما', 'type' => 'textarea', 'plain' => true, 'bi' => true],
                'editor_status' => ['ویرایشگر کلاژ — پیام وضعیت', 'bi' => true],
                'editor_rotate_left' => ['چرخش چپ', 'bi' => true],
                'editor_rotate_right' => ['چرخش راست', 'bi' => true],
                'editor_smaller' => ['کوچک‌تر', 'bi' => true],
                'editor_larger' => ['بزرگ‌تر', 'bi' => true],
                'editor_front' => ['جلو', 'bi' => true],
                'editor_back' => ['عقب', 'bi' => true],
                'editor_reset' => ['بازنشانی صحنه', 'bi' => true],
                'editor_save' => ['ذخیره چیدمان', 'bi' => true],
                'editor_load' => ['بارگذاری چیدمان', 'bi' => true],
                'editor_open_label' => ['برچسب دکمه «جابه‌جایی تصاویر» (باز کردن ویرایشگر)', 'type' => 'html', 'hint' => 'یک متن دوزبانه؛ نماد ✥ و فاصله با &nbsp; قابل استفاده است.'],
                'editor_done' => ['پایان', 'bi' => true],
                'physics_aria' => ['کنترل‌های کلاژ — متن دسترس‌پذیری', 'bi' => true, 'section' => 'کنترل‌های تعاملی کلاژ'],
                'physics_reveal' => ['دکمه «نمایش لایه زیرین»', 'bi' => true],
                'physics_reveal_title' => ['عنوان کمکی «نمایش لایه زیرین»', 'bi' => true],
                'physics_replace' => ['دکمه «جایگزینی»', 'bi' => true],
                'physics_replace_title' => ['عنوان کمکی «جایگزینی»', 'bi' => true],
                'physics_view' => ['دکمه «نمایش»', 'bi' => true],
                'physics_shake' => ['دکمه «لرزش»', 'bi' => true],
                'physics_reset' => ['دکمه «بازنشانی»', 'bi' => true],
                'physics_note' => ['یادداشت تعاملی', 'bi' => true],
            ]],
            'story' => ['title' => 'داستان ما — متن‌های بخش', 'perm' => 'story', 'nav' => 'story', 'desc' => 'عنوان فصل، پیوند فیلم و برچسب‌های عمومی. صحنه‌های داستان را با دکمه‌ی «صحنه‌ها و مقادیر» بالای همین صفحه مدیریت کنید.', 'fields' => [
                'kicker_fa' => ['سطر بالای عنوان', 'bi' => true],
                'kicker_en' => ['سطر انگلیسی کنار عنوان (فقط در حالت فارسی سایت)', 'ltr' => true],
                'kicker_es' => ['سطر اسپانیایی کنار عنوان (در حالت اسپانیایی)', 'ltr' => true],
                'edition' => ['سطر «چاپ» زیر عنوان', 'type' => 'html', 'plain' => true, 'hint' => 'از <span> برای جدا کردن بخش‌ها استفاده کنید.'],
                'art_aria' => ['متن دسترس‌پذیری تصویر داستان', 'bi' => true],
                'tabs_aria' => ['متن دسترس‌پذیری زبانه‌های داستان', 'bi' => true],
                'skip_label' => ['برچسب پیوند «فیلم برند»', 'bi' => true],
                'skip_sub' => ['زیرنویس پیوند «فیلم برند»', 'ltr' => true],
                'skip_url' => ['نشانی پیوند «فیلم برند»', 'ltr' => true],
                'film_link_label' => ['برچسب «مشاهده فیلم برند»', 'bi' => true],
                'film_link_sub' => ['زیرنویس «مشاهده فیلم برند»', 'ltr' => true],
                'film_link_url' => ['نشانی «مشاهده فیلم برند»', 'ltr' => true],
                'film_link_arrow' => ['نماد پیوند فیلم'] + $arrow,
            ]],
            'film' => ['title' => 'فیلم برند', 'perm' => 'film', 'nav' => 'film', 'desc' => 'ویدیوی برند، پوستر و متن‌های پخش‌کننده.', 'fields' => [
                'video' => ['فایل ویدیو', 'type' => 'video', 'hint' => 'MP4 یا WebM. برای پخش روان، حجم فایل را کم نگه دارید.'],
                'poster' => ['تصویر پوستر', 'type' => 'image'],
                'poster_alt' => ['متن جایگزین پوستر', 'bi' => true],
                'label_code' => ['کد فصل', 'ltr' => true],
                'label' => ['برچسب فصل', 'bi' => true],
                'kicker' => ['سطر بالای عنوان', 'ltr' => true],
                'title' => ['عنوان فیلم', 'bi' => true],
                'sub' => ['زیرعنوان', 'ltr' => true],
                'pick_label' => ['برچسب دکمه انتخاب فیلم', 'bi' => true],
                'pick_aria' => ['متن دسترس‌پذیری انتخاب فیلم', 'bi' => true],
                'play_label' => ['برچسب دکمه پخش', 'bi' => true],
                'play_icon' => ['نماد دکمه پخش'],
                'fit_label' => ['دکمه «اندازه اصلی»', 'bi' => true],
                'fit_title' => ['عنوان کمکی «اندازه اصلی»', 'bi' => true],
                'fit_fill_label' => ['دکمه «پر کردن صفحه»', 'bi' => true],
                'fit_fill_title' => ['عنوان کمکی «پر کردن صفحه»', 'bi' => true],
                'full_aria' => ['دکمه تمام‌صفحه', 'bi' => true],
                'full_icon' => ['نماد تمام‌صفحه'],
                'status' => ['پیام وضعیت پخش', 'bi' => true],
                'status_preparing' => ['پیام «در حال آماده‌سازی»', 'bi' => true],
                'status_ready' => ['پیام «آماده پخش»', 'bi' => true],
                'next_label' => ['برچسب «فصل بعد»', 'bi' => true],
                'next_url' => ['نشانی «فصل بعد»', 'ltr' => true],
                'next_aria' => ['متن دسترس‌پذیری «فصل بعد»', 'bi' => true],
                'next_arrow' => ['نماد «فصل بعد»'] + $arrow,
            ]],
            'system' => ['title' => 'معماری تولید — متن‌های بخش', 'perm' => 'process', 'nav' => 'process', 'desc' => 'عنوان و توضیح بخش معماری تولید. مراحل را با دکمه‌ی «مراحل تولید» بالای همین صفحه مدیریت کنید.', 'fields' => [
                'eyebrow' => ['سطر معرفی', 'bi' => true],
                'title' => ['عنوان بخش', 'type' => 'textarea', 'bi' => true],
                'text' => ['متن توضیحی', 'type' => 'textarea', 'bi' => true],
                'scroll_label_lat' => ['برچسب پیمایش (لاتین)', 'ltr' => true],
                'scroll_label' => ['برچسب پیمایش', 'bi' => true],
                'progress_aria' => ['متن دسترس‌پذیری نوار پیشرفت', 'bi' => true],
                'next_label' => ['برچسب «مرحله بعدی»', 'bi' => true],
                'next_arrow' => ['نماد «مرحله بعدی»'] + $arrow,
                'note' => ['یادداشت پایین بخش', 'type' => 'textarea', 'bi' => true],
            ]],
            'services' => ['title' => 'خدمات و قابلیت‌ها — متن‌های بخش', 'perm' => 'services', 'nav' => 'services', 'desc' => 'عنوان بخش، کارت‌های پایین، دیالوگ توضیح هر خدمت و یادداشت. خود کارت‌ها را با دکمه‌ی «کارت‌های خدمات» بالای همین صفحه مدیریت کنید.', 'fields' => [
                'kicker' => ['سطر معرفی', 'bi' => true],
                'title_fa' => ['عنوان بخش (فارسی)', 'hint' => 'انگلیسی و اسپانیایی همین عنوان در دو فیلد زیر جداگانه وارد می‌شود.'],
                'title_en_html' => ['عنوان بخش (انگلیسی، با فرمت)', 'type' => 'textarea', 'ltr' => true],
                'title_es_html' => ['عنوان بخش (اسپانیایی، با فرمت)', 'type' => 'textarea', 'ltr' => true],
                'subtitle' => ['زیرعنوان بخش', 'bi' => true],
                'text_fa' => ['متن توضیحی', 'type' => 'textarea', 'bi' => true],
                'text_en' => ['متن توضیحی انگلیسی', 'type' => 'textarea', 'ltr' => true],
                'text_es' => ['متن توضیحی اسپانیایی', 'type' => 'textarea', 'ltr' => true],
                'hero_image' => ['تصویر بزرگ بالای بخش', 'type' => 'image'],
                'hero_alt' => ['متن جایگزین تصویر بزرگ', 'bi' => true],
                'explore_label' => ['دکمه «مشاهده قابلیت‌ها»', 'bi' => true],
                'explore_sub' => ['زیرنویس دکمه', 'bi' => true],
                'explore_url' => ['نشانی دکمه', 'ltr' => true],
                'film_label' => ['دکمه «فیلم برند»', 'bi' => true],
                'film_sub' => ['زیرنویس دکمه فیلم', 'bi' => true],
                'film_url' => ['نشانی دکمه فیلم', 'ltr' => true],
                'film_icon' => ['نماد دکمه فیلم'],
                'card_explore_label' => ['برچسب دکمه کارت‌ها', 'bi' => true],
                'card_explore_sub' => ['زیرنویس دکمه کارت‌ها', 'bi' => true],
                'card_explore_icon' => ['نماد دکمه کارت‌ها'],
                'footer_kicker' => ['سطر معرفی پایین بخش', 'bi' => true, 'section' => 'نوار پایین بخش'],
                'footer_title' => ['عنوان نوار پایین', 'bi' => true],
                'footer_sub' => ['زیرعنوان نوار پایین', 'bi' => true],
                'footer_values' => ['مزیت‌های برنگ', 'type' => 'repeater', 'hint' => 'هر ردیف: نماد + عنوان به سه زبان.', 'section' => 'مزیت‌ها'],
                'contact_label' => ['دکمه «گفت‌وگو با تیم برنگ»', 'bi' => true],
                'contact_sub' => ['زیرنویس دکمه گفت‌وگو', 'bi' => true],
                'contact_service' => ['مقدار «محور همکاری» برای این دکمه', 'hint' => 'با مقادیر فیلد «محور همکاری» در فرم همکاری هم‌خوان باشد (مثلاً other).'],
                'note_fa' => ['یادداشت پایین بخش', 'type' => 'textarea', 'bi' => true],
                'note_en' => ['یادداشت پایین بخش (انگلیسی)', 'type' => 'textarea', 'ltr' => true],
                'note_es' => ['یادداشت پایین بخش (اسپانیایی)', 'type' => 'textarea', 'ltr' => true],
                'dialog_kicker' => ['دیالوگ خدمت — سطر معرفی', 'bi' => true, 'section' => 'دیالوگ توضیح هر خدمت'],
                'dialog_close_aria' => ['دیالوگ — متن دسترس‌پذیری دکمه بستن', 'bi' => true],
                'dialog_copy_label' => ['دیالوگ — دکمه کپی متن', 'bi' => true],
                'dialog_copied' => ['دیالوگ — پیام «کپی شد»', 'bi' => true],
                'dialog_source_fa' => ['دیالوگ — برچسب «منبع»', 'bi' => true],
                'dialog_source_en' => ['دیالوگ — برچسب «Source»', 'ltr' => true],
                'dialog_source_es' => ['دیالوگ — برچسب «Fuente» (اسپانیایی)', 'ltr' => true],
                'dialog_discuss_label' => ['دیالوگ — دکمه درخواست همکاری', 'bi' => true],
                'dialog_discuss_sub' => ['دیالوگ — زیرنویس دکمه همکاری', 'bi' => true],
            ]],
            'knowledge' => ['title' => 'متن‌های بخش دانشنامه', 'perm' => 'knowledge', 'nav' => 'knowledge-texts', 'module' => ['knowledge', 'موضوعات و شاخص‌ها (درخت دانشنامه)'], 'desc' => 'عنوان بخش دانشنامه، برچسب‌های مرورگر و متن «درباره دانشنامه». موضوعات و شاخص‌های مرتبط را از منوی «دانشنامه و مجله» مدیریت کنید.', 'fields' => [
                'eyebrow' => ['سطر معرفی', 'bi' => true],
                'title' => ['عنوان بخش', 'bi' => true],
                'intro' => ['متن توضیحی', 'type' => 'textarea', 'bi' => true],
                'default_topic' => ['موضوع پیش‌فرض هنگام باز شدن بخش', 'type' => 'select', 'options' => self::topicOptions()],
                'about_title' => ['عنوان «درباره دانشنامه»', 'bi' => true, 'section' => 'درباره دانشنامه (اولین مورد فهرست موضوعات)'],
                'about_intro_fa' => ['متن درباره دانشنامه — فارسی', 'type' => 'html', 'rows' => 8],
                'about_intro_en' => ['متن درباره دانشنامه — انگلیسی', 'type' => 'html', 'ltr' => true, 'rows' => 8],
                'about_intro_es' => ['متن درباره دانشنامه — اسپانیایی', 'type' => 'html', 'ltr' => true, 'rows' => 8],
                'location_aria' => ['متن دسترس‌پذیری مسیر موضوعی', 'bi' => true, 'section' => 'برچسب‌های مرورگر دانشنامه'],
                'back_label' => ['دکمه «قبلی»', 'bi' => true],
                'forward_label' => ['دکمه «بعدی»', 'bi' => true],
                'step_topics' => ['گام ۱ — موضوعات', 'bi' => true],
                'step_branches' => ['گام ۲ — شاخه‌ها', 'bi' => true],
                'step_reader' => ['گام ۳ — مطالعه', 'bi' => true],
                'pane_topics_title' => ['عنوان ستون موضوعات', 'bi' => true],
                'pane_branches_title' => ['عنوان ستون شاخه‌ها', 'bi' => true],
                'pane_reader_title' => ['عنوان ستون مطالعه', 'bi' => true],
                'draft_label' => ['برچسب «تعریف تخصصی»', 'bi' => true, 'section' => 'برچسب‌های پیش‌فرض اصطلاحات'],
                'reading_label' => ['برچسب «مفاهیم مرتبط»', 'bi' => true],
                'references_label' => ['برچسب «منابع مطالعه»', 'bi' => true],
                'index_note' => ['یادداشت فهرست تعاریف', 'type' => 'textarea', 'plain' => true, 'bi' => true],
            ]],
            'partnership' => ['title' => 'همکاری و تماس — متن‌های بخش', 'perm' => 'partnership', 'nav' => 'partnership', 'desc' => 'عنوان بخش همکاری، دکمه اصلی و دیالوگ درخواست همکاری. مسیرهای همکاری را از همین بخش (زیرصفحه «مسیرها») و اطلاعات تماس را از «تماس با ما» مدیریت کنید.', 'fields' => [
                'eyebrow' => ['سطر معرفی', 'bi' => true],
                'title' => ['عنوان بخش', 'type' => 'textarea', 'bi' => true],
                'text' => ['متن توضیحی', 'type' => 'textarea', 'bi' => true],
                'unified_label' => ['دکمه «ثبت درخواست رسمی همکاری»', 'bi' => true],
                'dialog_code' => ['دیالوگ همکاری — کد', 'bi' => true, 'section' => 'دیالوگ درخواست همکاری'],
                'dialog_title' => ['دیالوگ همکاری — عنوان', 'bi' => true],
                'dialog_close_aria' => ['دیالوگ — متن دسترس‌پذیری بستن', 'bi' => true],
            ]],
            'contact' => ['title' => 'تماس با ما', 'perm' => 'contact', 'nav' => 'partnership', 'desc' => 'اطلاعات تماس و متن‌های بخش تماس. فیلدهای فرم تماس را از بخش «فرم‌ها» مدیریت کنید.', 'fields' => [
                'eyebrow' => ['سطر معرفی', 'bi' => true],
                'title' => ['عنوان بخش تماس', 'type' => 'textarea', 'bi' => true],
                'text' => ['متن توضیحی', 'type' => 'textarea', 'bi' => true],
                'phone_text' => ['متن شماره تلفن', 'bi' => true],
                'phone_href' => ['پیوند تلفن', 'ltr' => true, 'hint' => 'مثال: tel:+982166058136'],
                'email' => ['ایمیل', 'type' => 'email'],
                'address' => ['نشانی', 'type' => 'textarea', 'plain' => true, 'bi' => true],
                'website_label' => ['برچسب پیوند «وب‌سایت اصلی»', 'bi' => true],
            ]],
            'guide' => ['title' => 'یادداشت انتقال (راهنمای سایت)', 'perm' => 'partnership', 'nav' => 'partnership', 'desc' => 'بلوک بازشونده «یادداشت انتقال به سایت عملیاتی» که بعد از فرم تماس نمایش داده می‌شود.', 'fields' => [
                'enabled' => ['نمایش بلوک یادداشت', 'type' => 'checkbox'],
                'title' => ['عنوان بلوک', 'bi' => true],
                'lead' => ['متن آغازین', 'type' => 'textarea', 'plain' => true, 'bi' => true],
                'link_label' => ['برچسب پیوند', 'bi' => true],
                'link_url' => ['نشانی پیوند', 'type' => 'url'],
                'text' => ['ادامه متن', 'type' => 'textarea', 'plain' => true, 'bi' => true],
            ]],
            'footer' => ['title' => 'فوتر', 'perm' => 'footer', 'nav' => 'footer', 'desc' => 'نام برند، شعار، مجوزها، پیوند وب‌سایت اصلی و شبکه‌های اجتماعی. پیوندهای فوتر از بخش «منوها» مدیریت می‌شوند.', 'fields' => [
                'brand' => ['نام برند'],
                'brand_sub' => ['زیرنویس برند', 'bi' => true],
                'tagline' => ['شعار', 'bi' => true],
                'licenses_title' => ['عنوان فهرست مجوزها', 'bi' => true],
                'licenses' => ['فهرست مجوزها', 'type' => 'textarea', 'bi' => true, 'hint' => 'هر مجوز در یک خط؛ برای خط جدید Shift+Enter را بزنید.'],
                'website_label' => ['برچسب پیوند «وب‌سایت اصلی»', 'bi' => true],
                'website_url' => ['نشانی وب‌سایت اصلی', 'type' => 'url'],
                'social_instagram' => ['اینستاگرام', 'type' => 'url', 'section' => 'شبکه‌های اجتماعی (فقط شبکه‌هایی که نشانی دارند در فوتر نمایش داده می‌شوند)', 'dir' => 'ltr'],
                'social_linkedin' => ['لینکدین', 'type' => 'url', 'dir' => 'ltr'],
                'social_whatsapp' => ['واتس‌اپ', 'type' => 'url', 'hint' => 'مثل https://wa.me/989120000000', 'dir' => 'ltr'],
                'social_telegram' => ['تلگرام', 'type' => 'url', 'dir' => 'ltr'],
                'social_youtube' => ['یوتیوب', 'type' => 'url', 'dir' => 'ltr'],
                'note' => ['یادداشت پایین فوتر', 'type' => 'textarea', 'plain' => true, 'bi' => true],
            ]],
            'chapters' => ['title' => 'نوار فصل‌ها', 'perm' => 'sections', 'nav' => 'sections', 'desc' => 'برچسب‌های نوار فصل‌های صفحه (پایین صفحه)، دکمه حرکت و دیالوگ فهرست فصل‌ها. نام، ترتیب و نمایش فصل‌ها را با دکمه‌ی «ترتیب و نمایش فصل‌ها» بالای همین صفحه تغییر دهید.', 'fields' => [
                'rail_aria' => ['متن دسترس‌پذیری نوار فصل‌ها', 'bi' => true],
                'prev_aria' => ['دکمه فصل قبلی', 'bi' => true],
                'prev_text' => ['نماد فصل قبلی'],
                'index_aria' => ['دکمه فهرست فصل‌ها', 'bi' => true],
                'next_aria' => ['دکمه فصل بعدی', 'bi' => true],
                'next_text' => ['نماد فصل بعدی'],
                'motion_title' => ['عنوان دکمه حرکت', 'bi' => true],
                'motion_on' => ['متن «حرکت: روشن»', 'bi' => true],
                'motion_off' => ['متن «حرکت: خاموش»', 'bi' => true],
                'dialog_code' => ['دیالوگ فهرست فصل‌ها — کد', 'bi' => true],
                'dialog_title' => ['دیالوگ فهرست فصل‌ها — عنوان', 'bi' => true],
                'dialog_close_aria' => ['دیالوگ — متن دسترس‌پذیری بستن', 'bi' => true],
            ]],
        ];
    }

    public static function has(string $group): bool
    {
        return isset(self::groups()[$group]);
    }

    public static function get(string $group): array
    {
        return self::groups()[$group];
    }

    /** Groups the current user may open. */
    public static function visible(): array
    {
        $out = [];
        foreach (self::groups() as $key => $g) {
            if (\App\Core\Auth::can($g['perm'] . '.view')) {
                $out[$key] = $g;
            }
        }
        return $out;
    }

    /** All stored values of a group: name => decoded value. */
    public static function values(string $group): array
    {
        $out = [];
        foreach (Database::fetchAll('SELECT name, value FROM settings WHERE grp = ?', [$group]) as $r) {
            $out[$r['name']] = json_decode((string) $r['value'], true);
        }
        return $out;
    }

    /** Sub-fields of repeater settings: name => [label, bi, ltr]. */
    public static function repeater(string $name): array
    {
        return match ($name) {
            'footer_values' => ['icon' => ['نماد', 'half' => true, 'ltr' => true], 'label' => ['عنوان', 'bi' => true]],
            default => [],
        };
    }

    private static function topicOptions(): array
    {
        try {
            $o = [];
            foreach (Database::fetchAll('SELECT id, title_fa FROM kb_topics WHERE enabled = 1 ORDER BY sort, id') as $t) {
                $o[$t['id']] = $t['id'] . ' — ' . strip_tags((string) $t['title_fa']);
            }
            return $o;
        } catch (\Throwable $e) {
            return [];
        }
    }
}
