/**
 * All 40 real typography fonts (20 Persian + 20 English) from BARANG Design Studio v3.1.
 * Font names are proper nouns and must NEVER be translated.
 */
export interface StudioFont {
  family: string;
  label: string;
  group: "fa" | "en";
  weight: "400" | "600" | "700";
}

export const STUDIO_FONTS: StudioFont[] = [
  // 20 Persian Fonts
  { family: "WD Vazirmatn", label: "وزیرمتن — Vazirmatn", group: "fa", weight: "700" },
  { family: "WD Lalezar", label: "لاله‌زار — Lalezar", group: "fa", weight: "400" },
  { family: "WD Markazi Text", label: "مرکزی — Markazi Text", group: "fa", weight: "400" },
  { family: "WD Amiri", label: "امیری — Amiri", group: "fa", weight: "400" },
  { family: "WD Cairo", label: "قاهره — Cairo", group: "fa", weight: "400" },
  { family: "WD Tajawal", label: "تجول — Tajawal", group: "fa", weight: "400" },
  { family: "WD Almarai", label: "المراعی — Almarai", group: "fa", weight: "400" },
  { family: "WD Noto Naskh", label: "نسخ نوتو — Noto Naskh", group: "fa", weight: "400" },
  { family: "WD Noto Kufi", label: "کوفی نوتو — Noto Kufi", group: "fa", weight: "400" },
  { family: "WD Nastaliq", label: "نستعلیق نوتو — Nastaliq", group: "fa", weight: "400" },
  { family: "WD Scheherazade", label: "شهرزاد — Scheherazade", group: "fa", weight: "400" },
  { family: "WD Changa", label: "چنگا — Changa", group: "fa", weight: "400" },
  { family: "WD El Messiri", label: "المسیری — El Messiri", group: "fa", weight: "400" },
  { family: "WD Reem Kufi", label: "ریم کوفی — Reem Kufi", group: "fa", weight: "400" },
  { family: "WD Mada", label: "مدا — Mada", group: "fa", weight: "400" },
  { family: "WD Aref Ruqaa", label: "عارف رقعه — Aref Ruqaa", group: "fa", weight: "400" },
  { family: "WD Katibeh", label: "کتیبه — Katibeh", group: "fa", weight: "400" },
  { family: "WD Gulzar", label: "گلزار — Gulzar", group: "fa", weight: "400" },
  { family: "WD Mirza", label: "میرزا — Mirza", group: "fa", weight: "400" },
  { family: "WD Kufam", label: "کوفام — Kufam", group: "fa", weight: "400" },

  // 20 English Fonts
  { family: "WD Inter", label: "Inter", group: "en", weight: "700" },
  { family: "WD Oswald", label: "Oswald", group: "en", weight: "700" },
  { family: "WD Playfair Display", label: "Playfair Display", group: "en", weight: "400" },
  { family: "WD Roboto", label: "Roboto", group: "en", weight: "700" },
  { family: "WD Open Sans", label: "Open Sans", group: "en", weight: "700" },
  { family: "WD Lato", label: "Lato", group: "en", weight: "700" },
  { family: "WD Montserrat", label: "Montserrat", group: "en", weight: "700" },
  { family: "WD Poppins", label: "Poppins", group: "en", weight: "600" },
  { family: "WD Raleway", label: "Raleway", group: "en", weight: "700" },
  { family: "WD Nunito", label: "Nunito", group: "en", weight: "700" },
  { family: "WD Work Sans", label: "Work Sans", group: "en", weight: "700" },
  { family: "WD Rubik", label: "Rubik", group: "en", weight: "700" },
  { family: "WD Quicksand", label: "Quicksand", group: "en", weight: "700" },
  { family: "WD Merriweather", label: "Merriweather", group: "en", weight: "400" },
  { family: "WD PT Serif", label: "PT Serif", group: "en", weight: "400" },
  { family: "WD EB Garamond", label: "EB Garamond", group: "en", weight: "400" },
  { family: "WD Bebas Neue", label: "Bebas Neue", group: "en", weight: "400" },
  { family: "WD Anton", label: "Anton", group: "en", weight: "400" },
  { family: "WD Archivo Black", label: "Archivo Black", group: "en", weight: "400" },
  { family: "WD Pacifico", label: "Pacifico", group: "en", weight: "400" },
];

export const PERSIAN_STUDIO_FONTS = STUDIO_FONTS.filter((f) => f.group === "fa");
export const ENGLISH_STUDIO_FONTS = STUDIO_FONTS.filter((f) => f.group === "en");
