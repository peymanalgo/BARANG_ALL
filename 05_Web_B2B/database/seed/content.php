<?php
declare(strict_types=1);
namespace App\Install;
/**
 * Default site content, transcribed from the approved UI prototype (UI/BARANG-V42-Centered-Encyclopedia.html).
 *
 * Helper functions (defined at the bottom of app/Install/Seeder.php, same namespace):
 *   T('فارسی')            → ['fa' => effective Persian, 'en' => effective English] using the prototype's own FA/EN table
 *   H('<em>…</em>')       → same, translating every text node of an HTML fragment separately
 *   B('فارسی', 'English') → explicit pair (where the prototype renders one element per language)
 *   S(value)              → plain, non-bilingual value
 *
 * Settings are grouped: group => field => value. All of it is editable later in the control panel.
 */

return static function (): array {
    $seed = '/media/seed';

    $sections = [
        ['slug' => 'hero', 'title_fa' => 'هوم / کلاژ', 'chapter_fa' => 'خانه', 'chapter_en' => 'Identity', 'accent' => '#0C286E'],
        ['slug' => 'story', 'title_fa' => 'داستان ما', 'chapter_fa' => 'داستان ما', 'chapter_en' => 'Our story', 'accent' => '#447E32'],
        ['slug' => 'film', 'title_fa' => 'فیلم برند', 'chapter_fa' => 'فیلم برند', 'chapter_en' => 'Brand film', 'accent' => '#3D7FEA'],
        ['slug' => 'system', 'title_fa' => 'معماری تولید', 'chapter_fa' => 'معماری تولید', 'chapter_en' => 'Production Architecture', 'accent' => '#447E32'],
        ['slug' => 'services', 'title_fa' => 'خدمات و قابلیت‌ها', 'chapter_fa' => 'خدمات', 'chapter_en' => 'Capabilities', 'accent' => '#FEC001'],
        ['slug' => 'knowledge', 'title_fa' => 'دانشنامه و مجله', 'chapter_fa' => 'دانشنامه و مجله', 'chapter_en' => 'Knowledge & journal', 'accent' => '#0C286E'],
        ['slug' => 'partnership', 'title_fa' => 'همکاری و تماس', 'chapter_fa' => 'همکاری و تماس', 'chapter_en' => 'Partnership & contact', 'accent' => '#FEC001'],
    ];

    $settings = [

        'site' => [
            'title' => B('BARANG — برنگ | هنر تولید', 'BARANG — The Art of Production'),
            'description' => B('برنگ رستاک نیک گستر؛ چاپ دیجیتال، تولید مبتنی بر سفارش و فناوری سازمانی در یک ساختار مشترک، برای همکاران تجاری.',
                               'BARANG Rastak Nik Gostar — digital printing, print on demand and enterprise technology within one connected production system, for business partners.'),
            'company' => T('برنگ رستاک نیک گستر'),
            'logo_alt' => S('BARANG Co.'),
            'favicon' => S("$seed/brand/favicon.png"),
            'social_image' => S("$seed/film/poster.webp"),
            'default_lang' => S('fa'),
            'website_url' => S('https://n1xbh67d14r1-d.space-z.ai/'),
            'copyright' => T('© 2026 بَرنگ رستاک نیک گستر'),
            'form_success' => B('درخواست شما با موفقیت ثبت شد. به‌زودی با شما تماس می‌گیریم.', 'Your request has been received. We will contact you shortly.'),
            'form_error' => B('ثبت درخواست ممکن نشد. لطفاً دوباره تلاش کنید یا با ما تماس بگیرید.', 'The request could not be sent. Please try again or contact us directly.'),
        ],

        'header' => [
            'topbar_right' => T('برنگ رستاک نیک گستر — همکاری تخصصی سازمانی'),
            'topbar_left' => T('INDEPENDENT DESIGN STUDY / 2026'),
            'logo' => S("$seed/brand/logo.webp"),
            'brand_text' => T('چاپ و اتصال سازمانی'),
            'cta_label' => T('درخواست همکاری'),
            'cta_arrow' => S('↖'),
            'cta_action' => S('dialog'),
            'cta_url' => S('#partnership'),
            'menu_label' => T('منو'),
            'nav_aria' => T('منوی اصلی'),
            'show_locales' => S(1),
            'home_aria' => T('خانه؛ نمایشگاه تعاملی برنگ'),
        ],

        'hero' => [
            'eyebrow' => S('BARANG / MOTION ATELIER'),
            'word' => S('COLOUR'),
            'word_dot' => S('.'),
            'title' => H('رنگ، هنر،<br>مهندسی تولید.'),
            'text' => T('یک پلتفرم یکپارچه، از سفارش تا تحویل؛ چاپ دیجیتال، POD، مدیریت فرایندهای کسب‌وکار و اتصال هوشمند API برای همکاران تجاری.'),
            'primary_label' => T('شروع همکاری ↖'),
            'primary_action' => S('dialog'),
            'primary_url' => S('#partnership'),
            'secondary_label' => T('تماشای فیلم ←'),
            'secondary_url' => S('#film'),
            'scroll_label' => T('کشف جهان برنگ'),
            'scroll_url' => S('#about'),
            'scroll_arrow' => S('↓'),
            'art_only_label' => S('فقط کلاژ / Art only'),
            'show_text_label' => S('نمایش متن / Show text'),
            'art_only_aria' => T('نمایش بدون متن'),
            'editor_open_label' => S('✥ &nbsp; Edit collage / جابه‌جایی'),
            'editor_exit_label' => S('✥ &nbsp; Exit editor / پایان'),
            'editor_title' => T('Collage studio / استودیو کلاژ'),
            'editor_text' => T('Drag an individual picture. Select a picture for rotation, size or layer order. Arrow keys move the selected piece.'),
            'editor_status' => T('Select an artwork piece.'),
            'editor_rotate_left' => T('↶ Rotate'),
            'editor_rotate_right' => T('↷ Rotate'),
            'editor_smaller' => T('− Size'),
            'editor_larger' => T('＋ Size'),
            'editor_front' => T('↑ Front'),
            'editor_back' => T('↓ Back'),
            'editor_reset' => T('Reset scene'),
            'editor_save' => T('Save layout'),
            'editor_load' => T('Load layout'),
            'editor_done' => T('Done ✓'),
            'physics_aria' => T('Collage play controls'),
            'physics_reveal' => T('Reveal'),
            'physics_reveal_title' => T('Drag to reveal hidden art'),
            'physics_replace' => T('Replace'),
            'physics_replace_title' => T('Release to change artwork'),
            'physics_view' => T('View'),
            'physics_shake' => T('Shake ↝'),
            'physics_reset' => T('Reset ↺'),
            'physics_note' => T('Grab & throw · discover hidden artwork'),
            'tabs_aria' => T('انتخاب کلاژ'),
            'select_aria' => T('ترکیب کلاژ'),
            'select_title' => T('Choose arrangement'),
            'shuffle_aria' => T('کلاژ بعدی'),
            'shuffle_text' => S('↻'),
            'families' => S([[0, 4], [1, 3], [2, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17]]),
            'heritage_map' => S("$seed/hero/heritage/map.webp"),
            'heritage_bird' => S("$seed/hero/heritage/bird.webp"),
            'heritage_tea' => S("$seed/hero/heritage/tea.webp"),
            'heritage_rumi' => S("$seed/hero/heritage/rumi.webp"),
        ],

        'story' => [
            'kicker_fa' => T('۰۲ / داستان ما'),
            'kicker_en' => S('02 / OUR STORY'),
            'edition' => S('BARANG <span>—</span> THE PATH WE BUILD'),
            'art_aria' => T('نمایش تصویری داستان برنگ'),
            'tabs_aria' => T('مراحل داستان'),
            'skip_label' => T('فیلم برند'),
            'skip_sub' => S('Next: film ↓'),
            'skip_url' => S('#film'),
            'film_link_label' => T('مشاهده فیلم برند'),
            'film_link_sub' => S('Watch our brand film'),
            'film_link_url' => S('#film'),
            'film_link_arrow' => S('↙'),
        ],

        'film' => [
            'poster' => S("$seed/film/poster.webp"),
            'poster_alt' => T('نمای پیش‌نمایش فیلم برند برنگ'),
            'video' => S('/media/film/brand-film.mp4'),
            'label_code' => S('BARANG / CHAPTER 03'),
            'label' => T('فیلم برند'),
            'pick_label' => T('انتخاب فیلم'),
            'pick_aria' => T('انتخاب فایل فیلم'),
            'fit_label' => T('اندازه اصلی'),
            'fit_title' => T('نمایش بدون برش'),
            'fit_fill_label' => T('پر کردن صفحه'),
            'fit_fill_title' => T('پر کردن قاب (ممکن است تصویر برش بخورد)'),
            'full_aria' => T('تمام صفحه'),
            'full_icon' => S('⛶'),
            'kicker' => S('MOTION ATELIER · 03 / BRAND FILM'),
            'title' => T('پشت هر رنگ، یک فرایند.'),
            'sub' => S('Behind the colour.'),
            'play_label' => T('پخش فیلم'),
            'play_icon' => S('▶'),
            'status' => T('فیلم رسمی برنگ · آماده پخش'),
            'status_preparing' => T('در حال آماده‌سازی فیلم…'),
            'status_ready' => T('فیلم رسمی برنگ آماده پخش است.'),
            'next_label' => T('فصل بعد · معماری تولید'),
            'next_url' => S('#system'),
            'next_aria' => T('رفتن به فصل معماری تولید'),
            'next_arrow' => S('↓'),
        ],

        'system' => [
            'eyebrow' => T('۰۴ / معماری تولید'),
            'title' => H('یک فرآیند<br/>هوشمند.'),
            'text' => T('اجزای به‌هم‌پیوسته سیستم تولید برنگ، بر اساس ساختار معرفی‌شده در سایت اصلی.'),
            'scroll_label_lat' => S('SCROLL TO EXPLORE'),
            'scroll_label' => T('برای مشاهده مراحل، پیمایش کنید'),
            'progress_aria' => T('Production process / مراحل تولید'),
            'next_label' => T('مرحله بعدی ←'),
            'next_arrow' => S('←'),
            'note' => T('نمایش مفهومی اجزای معرفی‌شده؛ ترتیب انتخاب به معنای ترتیب قطعی عملیات واقعی نیست.'),
        ],

        'services' => [
            'kicker' => T('05 / OUR CAPABILITIES'),
            'title_fa' => T('سامانه‌های تولید هوشمند'),
            'title_en_html' => S('Systems for<br>Intelligent Production'),
            'subtitle' => T('سامانه‌های تولید هوشمند'),
            'text_en' => S('A connected ecosystem of print, technology and operations — from order to delivery.'),
            'text_fa' => T('اکوسیستمی یکپارچه از چاپ، فناوری و عملیات؛ از سفارش تا تحویل.'),
            'explore_label' => T('Explore capabilities'),
            'explore_sub' => T('مشاهده قابلیت‌ها'),
            'explore_url' => S('#cap10-grid'),
            'film_label' => T('▶ Brand film'),
            'film_sub' => T('▶ فیلم برند'),
            'film_url' => S('#film'),
            'film_icon' => S('▶'),
            'hero_image' => S("$seed/services/hero.webp"),
            'hero_alt' => T('Layered digital technology panels and flowing color ribbons'),
            'card_explore_label' => T('Explore'),
            'card_explore_sub' => T('مشاهده بیشتر'),
            'card_explore_icon' => S('↗'),
            'footer_kicker' => T('THE BARANG ADVANTAGE'),
            'footer_title' => T('One connected production ecosystem.'),
            'footer_sub' => T('یک اکوسیستم یکپارچه برای تولید و رشد.'),
            'footer_values' => [['icon' => '◇', 'label' => T('Integrated')], ['icon' => '✧', 'label' => T('Intelligent')], ['icon' => '↗', 'label' => T('Scalable')]],
            'contact_label' => T('Talk to our team'),
            'contact_sub' => T('گفت‌وگو با تیم برنگ'),
            'contact_service' => S('other'),
            'note_fa' => T('تصاویر این بخش مفهومی هستند و نمایشگر تجهیزات، محصولات یا شاخص‌های تأییدشده واقعی نیستند.'),
            'note_en' => S('Concept artwork; not verified equipment, products or performance data.'),
            'dialog_kicker' => T('BARANG / CAPABILITY'),
            'dialog_close_aria' => T('Close / بستن'),
            'dialog_copy_label' => T('Copy text'),
            'dialog_copied' => T('متن کپی شد.'),
            'dialog_source_fa' => T('منبع'),
            'dialog_source_en' => S('Source'),
            'dialog_discuss_label' => T('Discuss collaboration'),
            'dialog_discuss_sub' => T('درخواست همکاری'),
        ],

        // Explorer labels are static language spans in the prototype, so both texts are stored explicitly.
        'knowledge' => [
            'eyebrow' => B('۰۶ / دانشنامه و مجله برنگ', '06 / BARANG Knowledge & Journal'),
            'title' => B('دانش تخصصی، برای تولید بهتر.', 'Specialist knowledge. Better production.'),
            'intro' => B('دانشنامه و مجله برنگ، پژوهش‌های تخصصی و تعاریف مستند چاپ سفارشی، تولید مبتنی بر تقاضا، فناوری و تجارت سازمانی را در یک ساختار پیوسته گردآورده است. هر موضوع شامل تحلیل کاربردی، واژگان مرتبط و منابع مطالعه است.', 'BARANG Knowledge & Journal brings specialist research and documented definitions on custom printing, on-demand production, technology and B2B commerce into one integrated reference. Each topic connects practical analysis, relevant terminology and further reading.'),
            'location_aria' => S('مسیر موضوعی'),
            'back_label' => B('قبلی', 'Back'),
            'forward_label' => B('بعدی', 'Forward'),
            'step_topics' => B('موضوعات', 'Subjects'),
            'step_branches' => B('شاخه‌ها', 'Branches'),
            'step_reader' => B('مطالعه', 'Read'),
            'pane_topics_title' => B('موضوعات دانشنامه', 'Knowledge subjects'),
            'pane_branches_title' => B('شاخه‌های مرتبط', 'Explore branches'),
            'pane_reader_title' => B('مطالعه', 'Reading'),
        ],

        'partnership' => [
            'eyebrow' => T('۰۷ / همکاری سازمانی'),
            'title' => T('مسیر همکاری خود را انتخاب کنید.'),
            'text' => T('با الهام از تفکیک مسیرهای تجاری JOOR، از همان ابتدا نوع همکاری را مشخص کنید.'),
            'unified_label' => T('ثبت درخواست رسمی همکاری ↖'),
            'unified_url' => S('#join'),
            'dialog_code' => T('B2B / PARTNERSHIP'),
            'dialog_title' => T('ثبت درخواست رسمی همکاری سازمانی'),
            'dialog_close_aria' => T('بستن'),
        ],

        'contact' => [
            'eyebrow' => T('تماس با ما / CONTACT'),
            'title' => H('بیایید چیزی<br/>بسازیم.'),
            'text' => T('برای گفت‌وگو درباره همکاری سازمانی با برنگ در ارتباط باشید.'),
            'phone_text' => T('۰۲۱-۶۶۰۵۸۱۳۶'),
            'phone_href' => S('tel:+982166058136'),
            'email' => S('info@brng.ir'),
            'address' => T('تهران، خیابان زنجان شمالی، بلوار شهید مهندس علی تیموری، کوچه آرام (ساختمان اداری آرام)، پلاک ۱، طبقه دوم، واحد ۱۳'),
            'website_label' => T('وب‌سایت اصلی ↗'),
        ],

        'guide' => [
            'enabled' => S(1),
            'title' => T('یادداشت انتقال به سایت عملیاتی'),
            'lead' => T('مبنای محتوایی:'),
            'link_label' => T('نسخه جدید وب‌سایت برنگ'),
            'link_url' => S('https://n1xbh67d14r1-d.space-z.ai/'),
            'text' => T('. شش خدمت، اجزای فرایند، منوی اصلی و اطلاعات تماس از صفحه قابل مشاهده بازآرایی شدند. محتوای کامل صفحات داخلی، تصویر نمادهای مجوز و اتصال به سرور باید از پروژه اصلی منتقل شوند. فرم‌ها نمایشی هستند. فیلم تبلیغاتی را می‌توان در بخش فیلم به‌صورت محلی پیش‌نمایش کرد. بخش‌های پوشاک و گالری از پروتوتایپ قبلی حفظ شده‌اند و نیازمند تأیید محتوایی هستند.'),
        ],

        'footer' => [
            'brand' => S('BARANG Co.'),
            'brand_sub' => T('برنگ رستاک نیک گستر'),
            'tagline' => T('THE ART OF PRODUCTION'),
            'licenses_title' => T('نماد مجوزها — عناوین سایت اصلی'),
            'licenses' => T("اتحادیه صنف پوشاک تهران<br>اتحادیه صنف چاپخانه‌داران و صحاف تهران<br>اتحادیه کشوری کسب و کارهای مجازی<br>وزارت فرهنگ و ارشاد اسلامی استان تهران"),
            'website_label' => T('سایت اصلی / FA · EN ↗'),
            'website_url' => S('https://n1xbh67d14r1-d.space-z.ai/'),
            'note' => T('قوانین و مقررات · حریم خصوصی · نقشه سایت: انتقال از نسخه اصلی'),
        ],

        'chapters' => [
            'rail_aria' => T('فصل‌های صفحه'),
            'prev_aria' => T('فصل قبلی'),
            'prev_text' => S('↑'),
            'index_aria' => T('فهرست فصل‌ها'),
            'next_aria' => T('فصل بعدی'),
            'next_text' => S('↓'),
            'motion_title' => T('روشن یا خاموش کردن حرکت‌های بصری'),
            'motion_on' => T('حرکت: روشن'),
            'motion_off' => T('حرکت: خاموش'),
            'dialog_code' => T('BARANG / EXHIBITION INDEX'),
            'dialog_title' => T('فصل‌های برنگ'),
            'dialog_close_aria' => T('بستن'),
        ],
    ];

    $story = [
        [
            'index_fa' => '01', 'index_en' => 'THE BELIEF', 'concept' => '01C', 'has_film_link' => 0,
            'title' => H('ایمان ما بر <em>ساختن مسیر</em> است،<br>نه انتخاب میان‌بُرها.'),
            'en_line' => S('We believe in building the path.<br>Not taking shortcuts.'),
            'intro_fa' => S('<p>در برنگ، هر محصول با یک ایده آغاز می‌شود؛ اما فاصله میان ایده و محصول نهایی، تنها با یک دستگاه چاپ پر نمی‌شود. ما به پیوند خلاقیت، فناوری و مهندسی فرایند باور داریم؛ پیوندی که طراحی، سفارش و تولید را به مسیری روشن، منظم و قابل پیگیری برای کسب‌وکارها تبدیل می‌کند.</p><p>چشم‌انداز برنگ رستاک نیک گستر، ساختن اکوسیستمی یکپارچه برای چاپ سفارشی و تولید بر اساس سفارش است؛ جایی که داده، دانش تخصصی و تجربه انسانی در کنار هم قرار می‌گیرند تا کیفیت، انعطاف‌پذیری و قابلیت اعتماد از آغاز سفارش تا تحویل نهایی حفظ شود. هدف ما فقط چاپ نیست؛ ساختن مسیر همکاری پایدار است.</p>'),
            'intro_en' => S('<p>At BARANG, every product begins with an idea. Yet bridging the gap between an idea and a finished product requires more than a printing machine. We believe in connecting creativity, technology and process engineering to transform design, ordering and manufacturing into a clear, coordinated and traceable journey for businesses.</p><p>Our vision is to build an integrated ecosystem for custom printing and print-on-demand, where data, specialist knowledge and human expertise come together to support quality, flexibility and reliability from the initial order to final delivery. Our purpose goes beyond printing: we are building the foundations for lasting partnerships.</p>'),
            'plate_image' => "$seed/story/plate-1.webp", 'plate_alt' => S('Golden human mind with illuminated neural pathways'),
            'plate_label' => T('ذهن انسان، سرچشمه اندیشه و نوآوری'), 'plate_label_en' => S('VISION / THOUGHT / INNOVATION'),
            'tab' => T('باور'), 'tab_en' => S('Belief'),
            'values' => [],
        ],
        [
            'index_fa' => '02', 'index_en' => 'THE SYSTEM', 'concept' => '02A', 'has_film_link' => 0,
            'title' => H('یک ساختار،<br><em>یک مسیر مشترک.</em>'),
            'en_line' => S('One connected production system.'),
            'small' => T('برنگ رستاک نیک گستر؛ چاپ دیجیتال، تولید مبتنی بر سفارش و فناوری سازمانی در یک ساختار مشترک. در برنگ رستاک نیک گستر، کیفیت هرگز فدای سرعت غیررسمی نمی‌شود.'),
            'caption' => S('Digital printing, print on demand and enterprise technology within a shared structure. Quality is never sacrificed for shortcuts.'),
            'plate_image' => "$seed/story/plate-2.webp", 'plate_alt' => S('Connected production ecosystem surrounding a glass globe'),
            'plate_label' => T('اکوسیستم یکپارچه تولید'), 'plate_label_en' => S('CONNECTED PRODUCTION ECOSYSTEM'),
            'tab' => T('سیستم'), 'tab_en' => S('System'),
            'values' => [],
        ],
        [
            'index_fa' => '03', 'index_en' => 'THE COMMITMENT', 'concept' => '03C', 'has_film_link' => 1,
            'title' => H('سه اصل.<br><em>یک تعهد.</em>'),
            'en_line' => S('Three principles. One commitment.'),
            'plate_image' => "$seed/story/plate-3.webp", 'plate_alt' => S('Golden quality seal with checkmark and colored ribbons'),
            'plate_label' => T('تعهد به کیفیت'), 'plate_label_en' => S('COMMITMENT TO QUALITY'),
            'tab' => T('تعهد'), 'tab_en' => S('Commitment'),
            'values' => [
                ['color' => '#3D7FEA', 'name' => T('سیستم'), 'desc' => T('ساختار مهندسی‌شده تولید')],
                ['color' => '#32A34F', 'name' => T('کیفیت'), 'desc' => T('پایداری در فرایند چاپ')],
                ['color' => '#EA4035', 'name' => T('تعهد'), 'desc' => T('استاندارد و نظم در همکاری')],
            ],
        ],
    ];

    $processFa = [
        ['code' => '01 / ERP', 'core' => 'ERP', 'name' => 'یکپارچه‌سازی ERP', 'desc' => 'هماهنگی منابع و عملیات سازمانی در یک ساختار مشترک.', 'image' => "$seed/process/step-1.webp"],
        ['code' => '02 / POD', 'core' => 'POD', 'name' => 'POD مستقل', 'desc' => 'تولید مبتنی بر تقاضا در ساختاری مستقل.', 'image' => "$seed/process/step-2.webp"],
        ['code' => '03 / DATA', 'core' => 'DATA', 'name' => 'دیتابیس فرآیندها', 'desc' => 'ثبت و سازماندهی داده‌های مرتبط با فرایندها.', 'image' => "$seed/process/step-3.webp"],
        ['code' => '04 / SUPPORT', 'core' => 'SUPPORT', 'name' => 'سیستم‌های پشتیبان', 'desc' => 'پشتیبانی از جریان تولید و خدمات وابسته.', 'image' => "$seed/process/step-4.webp"],
        ['code' => '05 / EVALUATION', 'core' => 'EVAL', 'name' => 'دستورالعمل ارزیابی', 'desc' => 'ارزیابی فرایندها بر مبنای دستورالعمل‌های تعریف‌شده.', 'image' => "$seed/process/step-5.webp"],
        ['code' => '06 / FLOW', 'core' => 'FLOW', 'name' => 'نظم در فرآیند، سرعت در امر', 'desc' => 'هماهنگی مراحل کار برای دستیابی به تولید منظم و سریع.', 'image' => "$seed/process/step-6.webp"],
    ];
    $process = [];
    foreach ($processFa as $i => $p) {
        $process[] = [
            'sort' => $i, 'code' => $p['code'], 'core' => $p['core'], 'image' => $p['image'],
            'name' => T($p['name']), 'desc' => T($p['desc']),
        ];
    }

    // Capabilities: card copy from the prototype + the dialog stories exported by tools/extract.cjs
    $stories = json_decode((string) file_get_contents(dirname(__FILE__) . '/services.json'), true) ?: [];
    $cardFa = [
        ['آماده‌سازی آنلاین طرح و ثبت سفارش چاپ برای محصولات شخصی‌سازی‌شده، از جمله تی‌شرت، کلاه و ساک پارچه‌ای با چاپ DTF.', ['سفارش آنلاین', 'شخصی‌سازی', 'محصولات چاپی']],
        ['هماهنگی منابع سازمانی، سفارش‌ها و فرایندهای تولید در یک سامانه یکپارچه.', ['عملیات', 'گردش کار', 'منابع']],
        ['چاپ دیجیتال صنعتی با تمرکز بر کیفیت رنگ و تولید منعطف بر اساس تقاضا.', ['رنگ', 'دقت', 'تولید']],
        ['اتصال وب‌سایت‌ها و سامانه‌های فروش به جریان تولید از طریق یکپارچه‌سازی سیستم‌ها.', ['یکپارچه‌سازی', 'اتصال', 'جریان داده']],
        ['هماهنگی سفارش‌ها، منابع، تولید و تحویل در یک جریان کاری متصل.', ['موجودی', 'تولید', 'تحویل']],
        ['بهره‌گیری از تحلیل داده و ابزارهای هوشمند برای پشتیبانی از تصمیم‌گیری عملیاتی و برنامه‌ریزی تولید.', ['داده', 'تحلیل', 'هوشمندی']],
    ];
    $cardMeta = [
        ['accent' => '#FBBA00', 'image' => "$seed/services/service-1.webp", 'alt' => 'Web to Print concept artwork'],
        ['accent' => '#32A34F', 'image' => "$seed/services/service-2.webp", 'alt' => 'ERP concept artwork'],
        ['accent' => '#EA4035', 'image' => "$seed/services/service-3.webp", 'alt' => 'Digital Printing concept artwork'],
        ['accent' => '#3D7FEA', 'image' => "$seed/services/service-4.webp", 'alt' => 'API concept artwork'],
        ['accent' => '#32A34F', 'image' => "$seed/services/service-5.webp", 'alt' => 'Supply Chain concept artwork'],
        ['accent' => '#FBBA00', 'image' => "$seed/services/service-6.webp", 'alt' => 'AI concept artwork'],
    ];
    $services = [];
    foreach ($stories as $i => $row) {
        $services[] = [
            'sort' => $i, 'accent' => $cardMeta[$i]['accent'], 'image' => $cardMeta[$i]['image'], 'alt' => T($cardMeta[$i]['alt']),
            'title' => T($row['fa']), 'title_en' => $row['en'],
            'desc' => T($cardFa[$i][0]),
            'fa_text' => $row['faText'], 'en_text' => $row['enText'],
            'source_url' => $row['sourceUrl'], 'source_name' => $row['sourceName'], 'service' => $row['service'],
            'tags' => array_map(static fn ($t) => T($t), $cardFa[$i][1]),
        ];
    }

    $routes = [
        [
            'label' => T('01 / PRINT PARTNERS'), 'title' => T('برای برندها و همکاران چاپ'), 'desc' => T('گفت‌وگو درباره نیاز چاپ DTF، نمونه‌کارها و شرایط همکاری تجاری.'),
            'buttons' => [['label' => T('درخواست همکاری چاپ ↖'), 'style' => 'gold', 'service' => 'DTF']],
        ],
        [
            'label' => T('02 / SYSTEM PARTNERS'), 'title' => T('برای کسب‌وکارهای سازمانی'), 'desc' => T('بررسی BPMS اختصاصی و مدل اتصال سازمانی، متناسب با نیاز کسب‌وکار.'),
            'buttons' => [
                ['label' => T('درخواست همکاری BPMS ↖'), 'style' => 'out', 'service' => 'BPMS'],
                ['label' => T('درخواست اتصال API ↖'), 'style' => 'out', 'service' => 'API'],
            ],
        ],
    ];

    $menus = ['main' => ['name' => 'منوی اصلی'], 'footer' => ['name' => 'منوی فوتر']];
    $nav = [
        ['خانه ما', '#home'], ['داستان ما', '#about'], ['فیلم برند', '#film'], ['معماری تولید', '#system'],
        ['خدمات ما', '#services'], ['دانشنامه و مجله', '#glossary'], ['همکاری و تماس', '#partnership'],
    ];
    $menuItems = [];
    foreach (['main', 'footer'] as $m) {
        foreach ($nav as $i => [$fa, $url]) {
            $menuItems[$m][] = ['title' => T($fa), 'url' => $url, 'sort' => $i];
        }
    }

    $opt = static fn (string $value, string $fa): array => ['value' => $value, 'label' => T($fa)];
    $forms = [
        [
            'key' => 'contact', 'title' => B('فرم تماس با ما', 'Contact form'), 'button' => T('بررسی فرم تماس ↖'),
            'note' => B('اطلاعات شما فقط برای پاسخ‌گویی استفاده می‌شود.', 'Your details are only used to answer your request.'),
            'enabled' => 1, 'notify' => 0,
            'fields' => [
                ['name' => 'name', 'type' => 'text', 'label' => T('نام و نام خانوادگی'), 'required' => 1, 'autocomplete' => 'name'],
                ['name' => 'company', 'type' => 'text', 'label' => T('نام شرکت'), 'autocomplete' => 'organization'],
                ['name' => 'email', 'type' => 'email', 'label' => T('ایمیل'), 'required' => 1, 'autocomplete' => 'email'],
                ['name' => 'tel', 'type' => 'tel', 'label' => T('شماره تماس'), 'autocomplete' => 'tel'],
                ['name' => 'subject', 'type' => 'select', 'label' => T('موضوع'), 'wide' => 1, 'options' => [$opt('DTF', 'خدمات چاپ DTF'), $opt('BPMS', 'BPMS'), $opt('API', 'API و اتصال سازمانی'), $opt('other', 'سایر')]],
                ['name' => 'message', 'type' => 'textarea', 'label' => T('پیام'), 'required' => 1, 'wide' => 1],
            ],
        ],
        [
            'key' => 'partner', 'title' => B('فرم درخواست همکاری سازمانی', 'Partnership form'), 'button' => T('بررسی درخواست ↖'),
            'note' => B('درخواست شما به‌صورت محرمانه ثبت و بررسی می‌شود.', 'Your inquiry is recorded securely and reviewed by our team.'),
            'enabled' => 1, 'notify' => 0,
            'fields' => [
                ['name' => 'name', 'type' => 'text', 'label' => T('نام و نام خانوادگی نماینده'), 'required' => 1, 'wide' => 1, 'autocomplete' => 'name'],
                ['name' => 'company', 'type' => 'text', 'label' => T('نام شرکت / هلدینگ سازمانی'), 'required' => 1, 'wide' => 1, 'autocomplete' => 'organization'],
                ['name' => 'email', 'type' => 'email', 'label' => T('پست الکترونیک سازمانی'), 'required' => 1, 'autocomplete' => 'email'],
                ['name' => 'tel', 'type' => 'tel', 'label' => T('شماره همراه مستقیم'), 'required' => 1, 'autocomplete' => 'tel'],
                ['name' => 'service', 'type' => 'select', 'label' => T('محور همکاری و مدل اتصال درخواستی'), 'wide' => 1, 'options' => [$opt('API', 'اتصال مستقیم API و وب‌هوک (سفارش اتوماتیک)'), $opt('DTF', 'همکاری چاپ DTF'), $opt('BPMS', 'BPMS اختصاصی'), $opt('other', 'سایر همکاری‌ها')]],
                ['name' => 'message', 'type' => 'textarea', 'label' => T('توضیح درباره زیرساخت یا وب‌سایت شما'), 'wide' => 1, 'placeholder' => T('توضیح نیاز کسب‌وکار و نحوه همکاری')],
            ],
        ],
    ];

    $pages = [
        [
            'slug' => 'about', 'title' => B('درباره برنگ', 'About BARANG'), 'status' => 'published', 'sort' => 0,
            'body' => B('<p>برنگ رستاک نیک گستر در حوزه چاپ دیجیتال، تولید مبتنی بر سفارش (POD) و فناوری سازمانی فعالیت می‌کند.</p><p>این یک متن نمونه است و از کنترل‌پنل قابل ویرایش است.</p>',
                         '<p>BARANG Rastak Nik Gostar works across digital printing, print on demand (POD) and enterprise technology.</p><p>This is sample text and can be edited from the control panel.</p>'),
        ],
        [
            'slug' => 'terms', 'title' => B('قوانین و مقررات', 'Terms and Conditions'), 'status' => 'published', 'sort' => 1,
            'body' => B('<p>متن قوانین و مقررات استفاده از وب‌سایت از نسخه اصلی منتقل شود.</p>', '<p>Terms and conditions to be migrated from the original website.</p>'),
        ],
        [
            'slug' => 'privacy', 'title' => B('حریم خصوصی', 'Privacy Policy'), 'status' => 'published', 'sort' => 2,
            'body' => B('<p>متن حریم خصوصی از نسخه اصلی وب‌سایت منتقل شود.</p>', '<p>Privacy policy to be migrated from the original website.</p>'),
        ],
    ];

    return [
        'sections' => $sections, 'settings' => $settings, 'story' => $story, 'process' => $process, 'services' => $services,
        'routes' => $routes, 'menus' => $menus, 'menu_items' => $menuItems, 'forms' => $forms, 'pages' => $pages,
    ];
};
