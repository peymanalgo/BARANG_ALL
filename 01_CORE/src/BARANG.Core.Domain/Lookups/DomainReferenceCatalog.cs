namespace BARANG.Core.Domain.Lookups;

public sealed record DomainReferenceDefinition(string Code, string[] Domains, string English, string Persian, string Arabic, string Spanish, string German, string Dutch, string Italian, string French, string Portuguese, LookupScope Scope)
{
    public string Caption(string culture) => culture.Split('-')[0].ToLowerInvariant() switch { "en" => English, "ar" => Arabic, "es" => Spanish, "de" => German, "nl" => Dutch, "it" => Italian, "fr" => French, "pt" => Portuguese, _ => Persian };
}
public sealed record ReferenceDomainDefinition(string Code, string English, string Persian, string Arabic, string Spanish, string German, string Dutch, string Italian, string French, string Portuguese)
{
    public string Caption(string culture) => culture.Split('-')[0].ToLowerInvariant() switch { "en" => English, "ar" => Arabic, "es" => Spanish, "de" => German, "nl" => Dutch, "it" => Italian, "fr" => French, "pt" => Portuguese, _ => Persian };
}

/// <summary>Audited configurable catalogs only. Entity relationships and system enums are deliberately excluded.</summary>
public static class DomainReferenceCatalog
{
    public static IReadOnlyList<ReferenceDomainDefinition> Domains { get; } =
    [
        new("shared", "Shared Basic Data", "داده‌های پایه مشترک", "البيانات الأساسية المشتركة", "Datos básicos compartidos", "Gemeinsame Stammdaten", "Stamgegevens", "Dati principali condivisi", "Données de base partagées", "Dados básicos compartilhados"),
        new("customers", "Customer Reference Data", "داده‌های پایه مشتریان", "البيانات المرجعية للعملاء", "Datos maestros de clientes", "Kundenstammdaten", "Klantstamgegevens", "Dati principali clienti", "Données de référence clients", "Dados de referência de clientes"),
        new("suppliers", "Supplier Reference Data", "داده‌های پایه تأمین‌کنندگان", "البيانات المرجعية للموردين", "Datos maestros de proveedores", "Lieferantenstammdaten", "Leveranciersstamgegevens", "Dati principali fornitori", "Données de référence fournisseurs", "Dados de referência de fornecedores"),
        new("products", "Product Reference Data", "داده‌های پایه محصولات", "البيانات المرجعية للمنتجات", "Datos maestros de productos", "Produktstammdaten", "Productstamgegevens", "Dati principali prodotti", "Données de référence produits", "Dados de referência de produtos"),
        new("artwork", "Design Bank Reference Data", "داده‌های پایه بانک طرح", "البيانات المرجعية لبنك التصاميم", "Datos maestros del banco de diseños", "Design-Stammdaten", "Ontwerpstamgegevens", "Dati principali design", "Données de référence des designs", "Dados de referência de designs"),
        new("orders", "Orders Reference Data", "داده‌های پایه سفارشات", "البيانات المرجعية للطلبات", "Datos maestros de pedidos", "Bestellstammdaten", "Orderstamgegevens", "Dati principali ordini", "Données de référence des commandes", "Dados de referência de pedidos"),
        new("inventory", "Inventory & Purchasing Reference Data", "داده‌های پایه موجودی و خرید", "البيانات المرجعية للمخزون والمشتريات", "Datos maestros de inventario y compras", "Lager- und Einkaufsstammdaten", "Voorraad- en inkoopstamgegevens", "Dati principali magazzino e acquisti", "Données stocks et achats", "Dados de estoque e compras"),
        new("equipment", "Equipment Reference Data", "داده‌های پایه تجهیزات", "البيانات المرجعية للمعدات", "Datos maestros de equipos", "Anlagenstammdaten", "Apparatuurstamgegevens", "Dati principali attrezzature", "Données de référence des équipements", "Dados de referência de equipamentos"),
        new("production", "Design, Print & Heat Press Reference Data", "داده‌های پایه طراحی و چاپ و پرس", "البيانات المرجعية للتصميم والطباعة والكبس الحراري", "Datos maestros de diseño, impresión y prensa térmica", "Design-, Druck- und Pressestammdaten", "Ontwerp-, druk- en persstamgegevens", "Dati principali design, stampa e presse", "Données conception, impression et presse", "Dados de design, impressão e prensa"),
        new("quality", "Quality Control & Reproduction Reference Data", "داده‌های پایه کنترل کیفی و بازتولید", "البيانات المرجعية للجودة وإعادة الإنتاج", "Datos maestros de control de calidad y reproducción", "Qualitäts- und Reproduktionsstammdaten", "Kwaliteits- en reproductiestamgegevens", "Dati principali controllo qualità e riproduzione", "Données contrôle qualité et reproduction", "Dados de controle de qualidade e reprodução"),
        new("logistics", "Packaging, Shipping & Delivery Reference Data", "داده‌های پایه بسته‌بندی و ارسال و تحویل", "البيانات المرجعية للتغليف والشحن والتسليم", "Datos maestros de embalaje, envío y entrega", "Verpackungs- und Versandstammdaten", "Verpakkings- en verzendstamgegevens", "Dati principali imballaggio e consegna", "Données emballage, expédition et livraison", "Dados de embalagem, envio e entrega"),
    ];
    public static IReadOnlyList<DomainReferenceDefinition> Types { get; } =
    [
        new("supplier.category", ["suppliers"], "Supplier Categories", "دسته‌های تأمین‌کننده", "فئات الموردين", "Categorías de proveedores", "Lieferantenkategorien", "Leverancierscategorieën", "Categorie di fornitori", "Catégories de fournisseurs", "Categorias de fornecedores", LookupScope.Company),
        new("supplier.grade", ["suppliers"], "Supplier Grades", "رتبه‌های تأمین‌کننده", "درجات الموردين", "Niveles de proveedores", "Lieferantenklassen", "Leveranciersklassen", "Classi di fornitori", "Classes de fournisseurs", "Classes de fornecedores", LookupScope.Company),
        new("freight.delivery.term", ["suppliers"], "Freight / Delivery Terms", "شرایط حمل و تحویل", "شروط النقل والتسليم", "Condiciones de transporte y entrega", "Fracht- und Lieferbedingungen", "Vracht- en leveringsvoorwaarden", "Termini di trasporto e consegna", "Conditions de transport et livraison", "Termos de frete e entrega", LookupScope.Company),
        new("supplier.hold.reason", ["suppliers"], "Supplier Hold Reasons", "دلایل مسدودی تأمین‌کننده", "أسباب حظر الموردين", "Motivos de bloqueo de proveedores", "Lieferantensperrgründe", "Redenen voor leveranciersblokkade", "Motivi di blocco dei fornitori", "Motifs de blocage des fournisseurs", "Motivos de bloqueio de fornecedores", LookupScope.Company),
        new("customer.group", ["customers"], "Customer Groups", "گروه‌های مشتری", "مجموعات العملاء", "Grupos de clientes", "Kundengruppen", "Klantengroepen", "Gruppi di clienti", "Groupes de clients", "Grupos de clientes", LookupScope.Company),
        new("price.group", ["shared"], "Price Groups", "گروه‌های قیمت", "مجموعات الأسعار", "Grupos de precios", "Preisgruppen", "Prijsgroepen", "Gruppi di prezzo", "Groupes de prix", "Grupos de preço", LookupScope.Company),
        new("legal.entity.type", ["shared"], "Legal Entity Types", "انواع شخصیت حقوقی", "أنواع الكيانات القانونية", "Tipos de entidad jurídica", "Rechtsformtypen", "Rechtspersoonlijkheidstypen", "Tipi di entità giuridica", "Types d'entité juridique", "Tipos de entidade jurídica", LookupScope.Company),
        new("payment.term", ["shared"], "Payment Terms", "مهلت‌های پرداخت", "آجال الدفع", "Plazos de pago", "Zahlungsbedingungen", "Betalingsvoorwaarden", "Termini di pagamento", "Conditions de paiement", "Prazos de pagamento", LookupScope.Company),
        new("payment.condition", ["shared"], "Payment Conditions", "شرایط پرداخت", "شروط الدفع", "Condiciones de pago", "Zahlungsbedingungen", "Betalingscondities", "Condizioni di pagamento", "Conditions de paiement", "Condições de pagamento", LookupScope.Company),
        new("payment.method", ["shared"], "Payment Methods", "روش‌های پرداخت", "طرق الدفع", "Métodos de pago", "Zahlungsmethoden", "Betaalmethoden", "Metodi di pagamento", "Méthodes de paiement", "Métodos de pagamento", LookupScope.Global),
        new("tax.status", ["shared"], "Tax Statuses", "وضعیت‌های مالیاتی", "الحالات الضريبية", "Estados fiscales", "Steuerstatus", "Belastingstatussen", "Stati fiscali", "Statuts fiscaux", "Situações fiscais", LookupScope.Company),
        new("address.type", ["shared"], "Address Types", "انواع نشانی", "أنواع العناوين", "Tipos de dirección", "Adresstypen", "Adrestypen", "Tipi di indirizzo", "Types d'adresse", "Tipos de endereço", LookupScope.Company),
        new("contact.role", ["shared"], "Contact Roles", "نقش‌های مخاطب", "أدوار جهات الاتصال", "Roles de contacto", "Kontaktrollen", "Contactrollen", "Ruoli di contatto", "Rôles de contact", "Funções de contato", LookupScope.Company),
        new("bank", ["shared"], "Banks", "بانک‌ها", "البنوك", "Bancos", "Banken", "Banken", "Banche", "Banques", "Bancos", LookupScope.Global),
        new("bank.account.type", ["shared"], "Bank Account Types", "انواع حساب بانکی", "أنواع الحسابات البنكية", "Tipos de cuenta bancaria", "Bankkontoarten", "Bankrekeningtypen", "Tipi di conto bancario", "Types de compte bancaire", "Tipos de conta bancária", LookupScope.Company),
        new("product.type", ["products"], "Product Types", "انواع محصول", "أنواع المنتجات", "Tipos de producto", "Produkttypen", "Producttypen", "Tipi di prodotto", "Types de produits", "Tipos de produto", LookupScope.Company),
        new("product.size", ["products"], "Sizes", "اندازه‌ها", "المقاسات", "Tallas", "Größen", "Maten", "Taglie", "Tailles", "Tamanhos", LookupScope.Company),
        new("product.color", ["products"], "Colors", "رنگ‌ها", "الألوان", "Colores", "Farben", "Kleuren", "Colori", "Couleurs", "Cores", LookupScope.Company),
        new("unit.of.measure", ["shared"], "Units of Measure", "واحدهای اندازه‌گیری", "وحدات القياس", "Unidades de medida", "Maßeinheiten", "Meeteenheden", "Unità di misura", "Unités de mesure", "Unidades de medida", LookupScope.Company),
        new("product.brand", ["products"], "Brands", "برندها", "العلامات التجارية", "Marcas", "Marken", "Merken", "Marchi", "Marques", "Marcas", LookupScope.Company),
        new("product.material", ["products"], "Materials / Fabrics", "مواد و پارچه‌ها", "المواد والأقمشة", "Materiales y telas", "Materialien und Stoffe", "Materialen en stoffen", "Materiali e tessuti", "Matériaux et tissus", "Materiais e tecidos", LookupScope.Company),
        new("product.gender", ["products"], "Apparel Gender Classifications", "گروه‌های جنسیتی پوشاک", "تصنيفات جنس الملابس", "Clasificaciones de género de ropa", "Geschlechtsklassen für Bekleidung", "Geslachtscategorieën kleding", "Classificazioni di genere abbigliamento", "Classifications de genre de vêtements", "Classificações de gênero de roupas", LookupScope.Company),
        new("product.fit", ["products"], "Fits", "قالب‌های پوشاک", "قصات الملابس", "Cortes de ropa", "Passformen", "Pasvormen", "Vestibilità", "Coupes", "Cortes", LookupScope.Company),
        new("product.style", ["products"], "Styles", "سبک‌های محصول", "أنماط المنتجات", "Estilos de producto", "Produktstile", "Productstijlen", "Stili di prodotto", "Styles de produits", "Estilos de produto", LookupScope.Company),
        new("artwork.category", ["artwork"], "Artwork Categories", "دسته‌بندی طرح‌ها", "فئات التصاميم", "Categorías de diseños", "Designkategorien", "Ontwerpcategorieën", "Categorie di design", "Catégories de designs", "Categorias de designs", LookupScope.Company),
        new("artwork.subcategory", ["artwork"], "Design Subcategories", "زیرگروه‌های طرح", "الفئات الفرعية للتصاميم", "Subcategorías de diseños", "Design-Unterkategorien", "Ontwerpsubcategorieën", "Sottocategorie di design", "Sous-catégories de designs", "Subcategorias de designs", LookupScope.Company),
        new("artwork.type", ["artwork"], "Design Types", "انواع طرح", "أنواع التصاميم", "Tipos de diseño", "Designarten", "Ontwerptypen", "Tipi di design", "Types de designs", "Tipos de design", LookupScope.Company),
        new("artwork.style", ["artwork"], "Design Styles", "سبک‌های طرح", "أنماط التصاميم", "Estilos de diseño", "Designstile", "Ontwerpstijlen", "Stili di design", "Styles de designs", "Estilos de design", LookupScope.Company),
        new("artwork.theme", ["artwork"], "Design Themes", "موضوعات طرح", "موضوعات التصاميم", "Temas de diseño", "Designmotive", "Ontwerpthema's", "Temi di design", "Thèmes de designs", "Temas de design", LookupScope.Company),
        new("artwork.audience", ["artwork"], "Design Audiences", "مخاطبان طرح", "جمهور التصاميم", "Públicos de diseño", "Designzielgruppen", "Ontwerpdoelgroepen", "Pubblici di design", "Publics de designs", "Públicos de design", LookupScope.Company),
        new("artwork.license", ["artwork"], "Design License Types", "انواع مجوز طرح", "أنواع تراخيص التصميم", "Tipos de licencia de diseño", "Designlizenztypen", "Ontwerplicentietypen", "Tipi di licenza di design", "Types de licence de designs", "Tipos de licença de design", LookupScope.Company),
        new("artwork.usage", ["artwork"], "Design Usage Types", "انواع کاربرد طرح", "أنواع استخدام التصميم", "Tipos de uso de diseño", "Designverwendungsarten", "Ontwerpgebruikstypen", "Tipi di utilizzo del design", "Types d'utilisation des designs", "Tipos de uso de design", LookupScope.Company),
        new("order.type", ["orders"], "Order Types", "انواع سفارش", "أنواع الطلبات", "Tipos de pedido", "Auftragstypen", "Ordertypen", "Tipi di ordine", "Types de commandes", "Tipos de pedido", LookupScope.Company),
        new("inventory.adjustment.reason", ["inventory"], "Inventory Adjustment Reasons", "دلایل تعدیل موجودی", "أسباب تسوية المخزون", "Motivos de ajuste de inventario", "Bestandskorrekturgründe", "Voorraadcorrectieredenen", "Motivi di rettifica dell'inventario", "Motifs d'ajustement de stock", "Motivos de ajuste de estoque", LookupScope.Company),
        // `inventory` is retained as a compatibility alias for the existing route;
        // equipment is the owning master-data domain and the canonical consumer.
        new("equipment.type", ["equipment", "inventory"], "Equipment Types", "انواع تجهیزات", "أنواع المعدات", "Tipos de equipo", "Anlagentypen", "Apparatuurtypen", "Tipi di attrezzatura", "Types d'équipements", "Tipos de equipamento", LookupScope.Company),
        new("equipment.status", ["equipment", "inventory"], "Equipment Operational Statuses", "وضعیت‌های عملیاتی تجهیزات", "الحالات التشغيلية للمعدات", "Estados operativos de equipos", "Anlagenbetriebszustände", "Operationele apparatuurstatussen", "Stati operativi delle attrezzature", "États opérationnels des équipements", "Estados operacionais de equipamentos", LookupScope.Company),
        new("print.method", ["production"], "Print Methods", "روش‌های چاپ", "طرق الطباعة", "Métodos de impresión", "Druckverfahren", "Drukmethoden", "Metodi di stampa", "Méthodes d'impression", "Métodos de impressão", LookupScope.Company),
        new("print.direction", ["production"], "Print Directions", "جهت‌های چاپ", "اتجاهات الطباعة", "Direcciones de impresión", "Druckrichtungen", "Drukrichtingen", "Direzioni di stampa", "Directions d'impression", "Direções de impressão", LookupScope.Company),
        new("print.size", ["production"], "Print Sizes", "اندازه‌های چاپ", "مقاسات الطباعة", "Tamaños de impresión", "Druckgrößen", "Formati di stampa", "Formats d'impression", "Formats d'impression", "Tamanhos de impressão", LookupScope.Company),
        new("defect.category", ["quality"], "Defect Categories", "دسته‌بندی عیوب", "فئات العيوب", "Categorías de defectos", "Defektkategorien", "Defectcategorieën", "Categorie di difetti", "Catégories de défauts", "Categorias de defeitos", LookupScope.Company),
        new("packaging.type", ["shared"], "Packaging Types", "انواع بسته‌بندی", "أنواع التغليف", "Tipos de embalaje", "Verpackungsarten", "Verpakkingssoorten", "Tipi di imballaggio", "Types d'emballage", "Tipos de embalagem", LookupScope.Company),
        new("shipping.method", ["shared"], "Shipping Methods", "روش‌های ارسال", "طرق الشحن", "Métodos de envío", "Versandarten", "Verzendmethoden", "Metodi di spedizione", "Méthodes d'expédition", "Métodos de envio", LookupScope.Company),
        new("shipping.carrier", ["logistics"], "Carriers", "حمل‌کنندگان", "شركات النقل", "Transportistas", "Frachtführer", "Vervoerders", "Vettori", "Transporteurs", "Transportadoras", LookupScope.Company)
    ];
    // Existing structured entities use adapters, never duplicate lookup tables.
    public static IReadOnlyList<DomainReferenceDefinition> Adapters { get; } =
    [
        new("artwork.tag", ["artwork"], "Artwork Tags", "برچسب‌های طرح", "وسوم التصاميم", "Etiquetas de diseño", "Design-Tags", "Ontwerptags", "Tag di design", "Étiquettes de designs", "Tags de designs", LookupScope.Company),
        new("defect.type", ["quality"], "Defect Types", "انواع عیب", "أنواع العيوب", "Tipos de defecto", "Defektarten", "Defecttypen", "Tipi di difetti", "Types de défauts", "Tipos de defeitos", LookupScope.Company)
    ];
    public static DomainReferenceDefinition? Find(string code) => Types.FirstOrDefault(x => x.Code == code);
}
