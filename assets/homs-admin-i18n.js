/* HOMS TECH admin: Dutch / Arabic interface switch.
 *
 * Dutch is the source language of the admin. When Arabic is selected the text
 * of the page (and of everything the admin renders later) is translated from
 * the dictionary below and the layout switches to right-to-left.
 * Switching language reloads the page, so Dutch is always restored exactly.
 * Strings that are not in the dictionary simply stay Dutch; they are collected
 * in window.HOMS_I18N_MISSING so they can be added later.
 */
(function () {
  "use strict";
  var KEY = "homsAdminLang";
  var lang = "nl";
  try { lang = localStorage.getItem(KEY) === "ar" ? "ar" : "nl"; } catch (e) {}

  // Dutch -> Arabic. Keys are matched with or without a leading icon.
  var D = {
    // navigation
    "Direct naar hoofdinhoud": "انتقل إلى المحتوى الرئيسي",
    "Menu openen": "فتح القائمة", "Menu sluiten": "إغلاق القائمة",
    "— Admin": "— لوحة التحكم",
    "Website & pagina's": "الموقع والصفحات",
    "Announcement bars": "شريط الإعلانات", "Voordelenbalk": "شريط المزايا",
    "Reviews & beoordelingen": "التقييمات والمراجعات",
    "Inhoud beheren": "إدارة المحتوى", "Homepage": "الصفحة الرئيسية",
    "Diensten": "الخدمات", "Reparatiepagina": "صفحة التصليح",
    "Producten & voorraad": "المنتجات والمخزون",
    "Telefoons & prijzen": "الهواتف والأسعار", "Shop producten": "منتجات المتجر",
    "Kortingen": "الخصومات", "Aanvragen": "الطلبات",
    "Voorraad & magazijn": "المخزون والمستودع", "Partners": "الشركاء",
    "Toestelregister": "سجل الأجهزة", "Uw toestel verkopen": "بيع جهازك",
    "Waarom HOMS TECH": "لماذا HOMS TECH",
    "Klanten & bestellingen": "الزبائن والطلبات",
    "Live Chat": "المحادثة المباشرة", "Klanten": "الزبائن",
    "E-mail inbox": "صندوق البريد", "Facturen": "الفواتير",
    "Alle bestellingen": "كل الطلبات", "Orderinstellingen": "إعدادات الطلبات",
    "Beheer & instellingen": "الإدارة والإعدادات", "Zoeken": "بحث", "Admins": "المشرفون",
    "Uitloggen": "تسجيل الخروج", "Telefoonbestellingen": "طلبات الهواتف",
    "Shop": "المتجر", "Inkoop": "الشراء من الزبائن", "Repair": "التصليح",
    // app bar
    "Chat": "محادثة", "Orders": "الطلبات", "Menu": "القائمة", "Snelle navigatie": "تنقّل سريع",
    // overview
    "Dashboard": "لوحة التحكم", "Welkom": "أهلاً", "Beheer je winkel, reparaties, producten en bestellingen.": "أدِر متجرك وتصليحاتك ومنتجاتك وطلباتك.",
    "Vernieuwen": "تحديث", "↻ Vernieuwen": "↻ تحديث", "Bestellingen": "الطلبات", "Reparaties (open)": "التصليحات (مفتوحة)", "Omzet (30 dagen)": "الإيرادات (30 يوم)",
    "Klanten": "الزبائن", "geregistreerd": "مسجّلين", "Omzet": "الإيرادات", "(laatste 30 dagen)": "(آخر 30 يوم)", "Verkoop per categorie": "المبيعات حسب الفئة",
    "Recente bestellingen": "آخر الطلبات", "Recente reparaties": "آخر التصليحات", "Alles bekijken →": "عرض الكل ←", "Telefoons": "الهواتف", "Reparaties": "التصليحات",
    "Inkoop": "الشراء", "Shop": "المتجر", "aanvragen": "طلبات", "Apparaat": "الجهاز", "Klant": "الزبون", "Bedrag": "المبلغ", "Nog geen gegevens.": "ما في بيانات بعد.",
    "Nog geen aanvragen in de laatste 30 dagen.": "ما في طلبات خلال آخر 30 يوم.", "Alles is bijgewerkt. Er is nu niets dat aandacht nodig heeft. ✓": "كل شي محدّث. ما في شي بحاجة لانتباهك هلق ✓",
    "Telefoonbestellingen": "طلبات الهواتف", "Shop bestellingen": "طلبات المتجر", "E-mail": "البريد", "Producten": "المنتجات", "Prijzen": "الأسعار", "Voorraad": "المخزون",
    "Facturen": "الفواتير", "Marketing": "التسويق", "Instellingen": "الإعدادات", "Live Chat": "الدردشة المباشرة",
    "Overzicht": "نظرة عامة", "Alles wat vandaag aandacht nodig heeft.": "كل ما يحتاج انتباهك اليوم.",
    "Vraagt uw aandacht": "يحتاج انتباهك", "Aanvragen per maand": "الطلبات حسب الشهر",
    "Populairste reparaties": "أكثر التصليحات طلباً", "Laatste aanvragen": "آخر الطلبات",
    "nieuwe reparatieaanvragen": "طلبات تصليح جديدة",
    "klanten akkoord met offerte, klaar om te repareren": "زبائن وافقوا على العرض، جاهزة للتصليح",
    "betaalde bestellingen om te verzenden": "طلبات مدفوعة بانتظار الشحن",
    "inkoopaanvragen om te beoordelen": "طلبات شراء بانتظار التقييم", "open chatgesprekken": "محادثات مفتوحة",
    "Open reparaties": "تصليحات مفتوحة", "Bestellingen (30 dagen)": "الطلبات (30 يوم)",
    "Omzet (30 dagen)": "الإيرادات (30 يوم)", "Inkoopaanvragen": "طلبات الشراء", "Open chats": "محادثات مفتوحة",
    "alleen betaald": "المدفوعة فقط", "wachten op actie": "بانتظار إجراء", "webshop": "المتجر",
    "Alles is bijgewerkt. Er is nu niets dat aandacht nodig heeft. ✓": "كل شي محدّث. ما في شي يحتاج انتباه حالياً. ✓",
    "Nog geen gegevens.": "لا توجد بيانات بعد.", "Nog geen aanvragen.": "لا توجد طلبات بعد.",
    // login
    "Admin login": "تسجيل دخول المشرف", "Log in om de website te beheren.": "سجّل الدخول لإدارة الموقع.",
    "Gebruikersnaam": "اسم المستخدم", "Wachtwoord": "كلمة المرور", "Inloggen": "دخول",
    // common actions
    "Vernieuwen": "تحديث", "Opslaan": "حفظ", "Annuleren": "إلغاء", "Verwijderen": "حذف",
    "Sluiten": "إغلاق", "Bewerken": "تعديل", "Toevoegen": "إضافة", "Verstuur": "إرسال",
    "Versturen": "إرسال", "Terug": "رجوع", "Zoek": "بحث", "Details": "التفاصيل",
    "Filters wissen": "مسح الفلاتر", "Wijziging opslaan": "حفظ التعديل",
    "Wijzigingen opslaan": "حفظ التعديلات", "Laden…": "جارٍ التحميل…", "Laden...": "جارٍ التحميل...",
    "Opgeslagen.": "تم الحفظ.", "Ja": "نعم", "Nee": "لا", "Alle": "الكل", "Actief": "فعّال",
    "Verlopen": "منتهي", "Vorige": "السابق", "Volgende": "التالي", "← Vorige": "← السابق",
    "Volgende →": "التالي →", "Gesprek sluiten": "إغلاق المحادثة",
    "Gesprekken laden…": "جارٍ تحميل المحادثات…", "Selecteer een gesprek": "اختر محادثة",
    "Typ je antwoord…": "اكتب ردّك…", "Wijzigingen nog niet opgeslagen": "التعديلات غير محفوظة بعد",
    "Opslaan als": "حفظ باسم",
    // statuses
    "Alle statussen": "كل الحالات", "Nieuw": "جديد", "In behandeling": "قيد المعالجة",
    "Wacht op klant": "بانتظار الزبون", "Wacht op leverancier": "بانتظار المورّد",
    "Resultaat ontvangen": "وصلت النتيجة", "Mislukt": "فشل", "Voltooid": "مكتمل",
    "Geannuleerd": "ملغي", "Akkoord door klant": "وافق الزبون", "Afgewezen door klant": "رفضها الزبون",
    "Betaald": "مدفوع", "Niet betaald": "غير مدفوع", "Gedeeltelijk betaald": "مدفوع جزئياً",
    "Verzonden": "مُرسل", "Afgerond": "منتهي", "Onbekende klant": "زبون غير معروف",
    // repair requests
    "Repair Requests": "طلبات التصليح", "Totaal orders": "إجمالي الطلبات",
    "Klant": "الزبون", "E-mail": "البريد الإلكتروني", "Telefoon": "الهاتف",
    "Status": "الحالة", "Toestel / service": "الجهاز / الخدمة", "Aangemaakt": "تاريخ الإنشاء",
    "Probleem / klacht": "المشكلة / الشكوى", "Offerte aan klant": "عرض سعر للزبون",
    "Prijs (€)": "السعر (€)", "Geschatte duur": "المدة المتوقعة", "Geldig": "صالح لمدة",
    "Bericht aan klant": "رسالة للزبون", "Offerte opslaan & verzenden": "حفظ وإرسال عرض السعر",
    "Aanvraag ontvangen": "تم استلام الطلب", "Extra foto gevraagd": "طلب صورة إضافية",
    "Extra informatie": "معلومات إضافية", "Tijdlijn & notities": "السجل والملاحظات",
    "Stuur statusupdate naar klant": "إرسال تحديث الحالة للزبون",
    "Zichtbaar voor de klant (op de volgpagina)": "ظاهرة للزبون (في صفحة التتبّع)",
    "Notitie of bericht aan de klant...": "ملاحظة أو رسالة للزبون...",
    "Nog geen gebeurtenissen.": "لا توجد أحداث بعد.", "Interne notitie": "ملاحظة داخلية",
    "Bericht aan klant (zichtbaar)": "رسالة للزبون (ظاهرة)",
    "E-mail verzonden.": "تم إرسال البريد.",
    "Nog geen repair requests gevonden.": "لا توجد طلبات تصليح بعد.",
    "Zoeken op klant, e-mail, telefoon, toestel...": "ابحث بالزبون أو البريد أو الهاتف أو الجهاز...",
    "Zoeken op klant, e-mail, telefoon, ordernummer, postcode...": "ابحث بالزبون أو البريد أو الهاتف أو رقم الطلب أو الرمز البريدي...",
    "Zoek op afzender of onderwerp…": "ابحث بالمرسل أو الموضوع…",
    "Zoek dienst…": "ابحث عن خدمة…",
    // customers
    "Klanten beheren": "إدارة الزبائن", "Klant aanmaken": "إنشاء زبون", "Nieuwe klant aanmaken": "إنشاء زبون جديد",
    "Voornaam *": "الاسم الأول *", "Achternaam *": "اسم العائلة *", "E-mail *": "البريد الإلكتروني *",
    "Postcode *": "الرمز البريدي *", "Huisnummer *": "رقم المنزل *", "Straatnaam *": "اسم الشارع *",
    "Plaatsnaam *": "المدينة *", "Telefoon (optioneel)": "الهاتف (اختياري)", "Account aanmaken": "إنشاء الحساب",
    "Klantgegevens wijzigen": "تعديل بيانات الزبون", "Postcode": "الرمز البريدي", "Huisnummer": "رقم المنزل",
    "Straatnaam": "اسم الشارع", "Plaatsnaam": "المدينة", "Wachtwoord instellen": "تعيين كلمة مرور",
    "Wachtwoord opslaan": "حفظ كلمة المرور", "Terug naar klant": "رجوع للزبون",
    // orders / payments
    "Webshop Bestellingen": "طلبات المتجر", "Alle bestelstatussen": "كل حالات الطلب",
    "Alle betaalstatussen": "كل حالات الدفع", "Bestelling": "الطلب", "Bestellingen": "الطلبات",
    "Betaling": "الدفع", "Verzending": "الشحن", "Betaalmethode": "طريقة الدفع", "Betaalstatus": "حالة الدفع",
    "Verzending opslaan": "حفظ الشحن", "Betaalmodus": "وضع الدفع",
    "Betalen bij ontvangst": "الدفع عند الاستلام", "PayPal opslaan": "حفظ PayPal", "Mollie opslaan": "حفظ Mollie",
    // buyback
    "Alle aanvragen": "كل الطلبات", "Alleen verkoop": "بيع فقط", "Inruil": "مقايضة",
    // stock
    "Voorraadartikelen": "أصناف المخزون", "Catalogus": "الكتالوج", "Totale stuks": "إجمالي القطع",
    "Bijna op": "شارف على النفاد", "Uitverkocht": "نفد", "Productvoorraad": "مخزون المنتجات",
    "Telefoons": "الهواتف", "Lage voorraad": "مخزون منخفض", "Voorraad wijzigen": "تعديل المخزون",
    "Voorraadgeschiedenis": "سجل المخزون", "Voorraadmutatie opslaan": "حفظ حركة المخزون",
    "Aantal stuks *": "عدد القطع *", "Selecteer een product": "اختر منتجاً",
    // invoices
    "Nieuwe factuur": "فاتورة جديدة", "Opgeslagen facturen": "الفواتير المحفوظة", "Particulier": "فرد",
    "Zakelijk / bedrijf": "شركة / عمل", "Bedrijfsnaam": "اسم الشركة", "Omschrijving": "الوصف",
    "Aantal": "الكمية", "Prijs per stuk": "سعر القطعة", "BTW": "ضريبة القيمة المضافة",
    "Subtotaal excl. BTW": "المجموع بدون الضريبة", "Totaal incl. BTW": "المجموع مع الضريبة",
    "Factuur opslaan als concept": "حفظ الفاتورة كمسودة", "PDF-voorbeeld bekijken": "معاينة PDF",
    "Vervaldatum": "تاريخ الاستحقاق", "Opmerkingen": "ملاحظات",
    // partners / admins
    "Schakelpartners": "الشركاء", "Nieuwe partner": "شريك جديد", "Bestaande partners": "الشركاء الحاليون",
    "Partner aanmaken": "إنشاء شريك", "Nieuwe admin": "مشرف جديد", "Bestaande admins": "المشرفون الحاليون",
    "Admin aanmaken": "إنشاء مشرف", "Rechten": "الصلاحيات", "Partnerbestellingen": "طلبات الشركاء",
    // catalogue / homepage
    "Homepage instellingen": "إعدادات الصفحة الرئيسية", "Dienst toevoegen": "إضافة خدمة",
    "Telefoon toevoegen": "إضافة هاتف", "Product toevoegen": "إضافة منتج", "Korting toevoegen": "إضافة خصم",
    "Optie toevoegen": "إضافة خيار", "Categorie toevoegen": "إضافة فئة", "Voordeel toevoegen": "إضافة ميزة",
    "Voorbeeld openen": "فتح المعاينة", "Shop bekijken": "عرض المتجر", "Telefoons te koop": "هواتف للبيع",
    "Alle kortingen": "كل الخصومات", "Categorie": "الفئة", "Alle categorieën": "كل الفئات",
    "Gekozen": "المختارة", "Niet gekozen": "غير المختارة", "Synchroniseren": "مزامنة",
    "Verbinding testen": "اختبار الاتصال", "Aanvragen van klanten": "طلبات الزبائن",
    "Merk": "الماركة", "Model": "الموديل", "Apparaten & categorieën": "الأجهزة والفئات",
    "Zo goed als nieuw": "كالجديد", "Licht gebruikt": "استخدام خفيف", "Zichtbaar gebruikt": "استخدام ظاهر",
    "Waarom HOMS TECH?": "لماذا HOMS TECH؟",
    // email inbox
    "E-mail Inbox": "صندوق البريد", "Inbox": "الوارد", "Bijlagen": "المرفقات", "Nieuw bericht": "رسالة جديدة",
    "Aan": "إلى", "Onderwerp": "الموضوع", "E-mail versturen": "إرسال البريد", "Alle berichten": "كل الرسائل",
    "Berichten": "الرسائل", "Selecteer een e-mail": "اختر رسالة", "Bijlage toevoegen": "إضافة مرفق",
    "Foto toevoegen": "إضافة صورة", "Vet": "عريض", "Cursief": "مائل", "Onderstrepen": "تسطير", "Opsomming": "قائمة",
    "Typ hier uw bericht…": "اكتب رسالتك هنا…",
    // descriptions
    "Zoek klanten en bestellingen vanuit één plek.": "ابحث عن الزبائن والطلبات من مكان واحد.",
    "Beheer de reparatiediensten die op de website verschijnen.": "إدارة خدمات التصليح الظاهرة في الموقع.",
    "Beheer de telefoons die HOMS TECH verkoopt.": "إدارة الهواتف التي تبيعها HOMS TECH.",
    "Beheer de voordelen die op de homepage verschijnen.": "إدارة المزايا الظاهرة في الصفحة الرئيسية.",
    "Klanten bekijken, aanpassen, aanmaken, wachtwoord wijzigen of verwijderen.": "عرض الزبائن وتعديلهم وإنشاؤهم وتغيير كلمة المرور أو الحذف.",
    "Bestellingen uit de webshop, met klantgegevens, producten en status.": "طلبات المتجر مع بيانات الزبون والمنتجات والحالة.",
    "Prijsaanvragen voor toestelreparaties, apart van Reparatieaanvragen.": "طلبات أسعار تصليح الأجهزة.",
    "Beantwoord berichten van bezoekers rechtstreeks vanuit deze pagina.": "ردّ على رسائل الزوّار مباشرة من هذه الصفحة.",
    "Reparatie- en prijsaanvragen": "طلبات التصليح والأسعار",
    "Bestellingen uit de HOMS TECH webshop": "طلبات متجر HOMS TECH",
    "Telefoons die klanten aan HOMS TECH verkopen": "هواتف يبيعها الزبائن لـ HOMS TECH",
    "Contact": "تواصل",
    "Voorbeeld": "معاينة",
    "Aan huis": "بالبيت",
    "Beoordelingen laden…": "عم يحمّل التقييمات…",
    "· REVIEWS": "· التقييمات",
    "betaalde telefoonbestellingen om te verzenden": "طلبات هواتف مدفوعة لازم تنبعت",
    "• Alle": "• الكل",
    "1 jaar garantie": "كفالة سنة",
    "Snel geleverd": "توصيل سريع",
    "Betaalbare prijzen": "أسعار مناسبة",
    "px/sec": "px/ث",
    // legacy pages (2026-12)
    "(optioneel voor particulier)": "(اختياري للأفراد)",
    "(optioneel)": "(اختياري)",
    "+ Eerste merk toevoegen": "+ أضف أول ماركة",
    ". Deze instellingen gelden voor alle telefoons.": ". هالإعدادات بتنطبق على كل الهواتف.",
    ". Foto's: maximaal 1,2 MB per foto. Voor een video kun je de YouTube-link invullen en de video-optie aanzetten.": ". الصور: حد أقصى 1,2 MB للصورة. للفيديو حط رابط YouTube وشغّل خيار الفيديو.",
    ". Gebruik de lege string voor een product zonder varianten.": ". استعمل نص فاضي لمنتج بدون خيارات.",
    "01 · PARTNER AANMAKEN": "01 · إنشاء شريك",
    "02 · PRODUCTEN TOEKENNEN": "02 · تخصيص المنتجات",
    "03 · GEGEVENS AAN DE BOUWER": "03 · المعلومات للمبرمج",
    "04 · TESTEN": "04 · التجربة",
    "1. Zo goed als nieuw": "1. شبه جديد",
    "2. Licht gebruikt": "2. مستعمل خفيف",
    "3. Zichtbaar gebruikt": "3. مستعمل واضح",
    "API-koppeling instellen": "إعداد ربط الـ API",
    "API-sleutel ontbreekt op de server": "مفتاح الـ API ناقص عالسيرفر",
    "API-status controleren...": "عم نتأكد من حالة الـ API...",
    "ARCHIEF": "الأرشيف",
    "Admin": "مشرف",
    "Admin zoeken": "بحث المشرف",
    "Admins beheren": "إدارة المشرفين",
    "Admins laden...": "عم يحمّل المشرفين...",
    "Adresgegevens": "معلومات العنوان",
    "Afbeelding": "الصورة",
    "Afbeelding van de dienst": "صورة الخدمة",
    "Afbeelding verwijderen": "حذف الصورة",
    "Afbeelding uploaden": "رفع صورة",
    "Afspraak aan huis": "موعد بالبيت",
    "Algemeen bekijken": "عرض العام",
    "Alle telefoons die klanten aan HOMS TECH verkopen: losse verkoop en inruil bij aankoop.": "كل الهواتف يلي بيبيعها الزبائن لـ HOMS TECH: بيع لحالو أو استبدال مع الشراء.",
    "Alles van de homepage op één plek": "كل شي بالصفحة الرئيسية بمكان واحد",
    "Anders": "غير ذلك",
    "Antwoorden op mail@inbound.homs-tech.nl komen in deze inbox.": "الردود على mail@inbound.homs-tech.nl بتوصل لهالصندوق.",
    "Apparaatstructuur": "ترتيب الأجهزة",
    "Apparaten & categorieën bekijken": "عرض الأجهزة والفئات",
    "BTW-ID": "الرقم الضريبي",
    "BTW-identificatienummer": "رقم التعريف الضريبي",
    "Bankoverschrijving": "تحويل بنكي",
    "Banners": "البانرات",
    "Base URL": "Base URL",
    "Bedragen in euro. BTW per regel instelbaar.": "المبالغ باليورو. الضريبة بتنضبط لكل سطر.",
    "Bedrijfsgegevens opslaan": "حفظ بيانات الشركة",
    "Bedrijfsnaam *": "اسم الشركة *",
    "Bedrijfsprofiel voor op de factuur": "بيانات الشركة على الفاتورة",
    "Begin met een Test API-key; echte betalingen werken pas met een actieve Live API-key. Leeg laten om een opgeslagen sleutel te behouden.": "ابدأ بمفتاح Test؛ الدفع الحقيقي بيشتغل بس بمفتاح Live فعّال. اتركه فاضي لتحافظ عالمفتاح المحفوظ.",
    "Beheer HOMS TECH-voorraad en klanttoestellen gescheiden, met eigen statussen, kosten en rapportages.": "إدارة مخزون HOMS TECH وأجهزة الزبائن بشكل منفصل، مع حالات وتكاليف وتقارير.",
    "Beheer accessoires en onderdelen apart van de telefooncatalogus. Per product maximaal 4 foto's en optioneel een uitlegvideo.": "إدارة الإكسسوارات والقطع بعيد عن كتالوج الهواتف. حد أقصى 4 صور لكل منتج وفيديو اختياري.",
    "Beheer alle onderdelen die zichtbaar zijn op de HOMS TECH homepage. Elke groep opent apart.": "إدارة كل الأقسام الظاهرة بالصفحة الرئيسية. كل مجموعة بتنفتح لحالها.",
    "Beheer de algemene instellingen van je website en winkel.": "إدارة الإعدادات العامة للموقع والمتجر.",
    "Beheer de blokken zoals iPhones, iPads, Mac, Watches, Samsung en accessoires op de homepage.": "إدارة البلوكات متل iPhone وiPad وMac وWatch وSamsung والإكسسوارات بالصفحة الرئيسية.",
    "Beheer de volledige pagina Reparaties: teksten, knoppen, kaarten, stappen, voordelen en afbeeldingen.": "إدارة صفحة التصليح كاملة: النصوص والأزرار والبطاقات والخطوات والمزايا والصور.",
    "Beheer hier verzending en betaalmethodes van de webshop.": "إدارة الشحن وطرق الدفع للمتجر من هون.",
    "Beheer je inkooptoestellen eenvoudig: Merk → Telefoon. Kies eerst een merk en daarna direct het toestel.": "إدارة أجهزة الشراء بسهولة: ماركة ← هاتف. اختار الماركة بالأول وبعدين الجهاز.",
    "Beheer klantberichten en verstuur professionele e-mails vanuit één plek.": "إدارة رسائل الزبائن وإرسال إيميلات احترافية من مكان واحد.",
    "Beheer tijdelijke productkortingen voor de HOMS TECH-webshop.": "إدارة الخصومات المؤقتة لمتجر HOMS TECH.",
    "Beheer verkooppartners, stel per telefoonuitvoering een groothandelsprijs in en behandel partnerbestellingen.": "إدارة شركاء البيع، وضبط سعر الجملة لكل نسخة هاتف، ومعالجة طلبات الشركاء.",
    "Bekijk PDF-bestanden of verstuur de factuur naar de klant.": "اعرض ملفات PDF أو ابعت الفاتورة للزبون.",
    "Belangrijk over bestellingen": "مهم عن الطلبات",
    "Beschadigd / verlies (−)": "تالف / ضايع (−)",
    "Beschrijving": "الوصف",
    "Bestaande toestellen blijven behouden. De nieuwe structuur wordt er veilig omheen gebouwd.": "الأجهزة الموجودة بتضل. الترتيب الجديد بينبني حواليها بأمان.",
    "Bestelaanvraag · POST": "طلب شراء · POST",
    "Bestellingen laden…": "عم يحمّل الطلبات…",
    "Betalen bij ontvangst in- of uitschakelen": "تشغيل/إيقاف الدفع عند الاستلام",
    "Betaling & extra": "الدفع والإضافات",
    "Betrouwbaar": "موثوق",
    "Bewerk hier de gegevens van deze dienst.": "عدّل معلومات هالخدمة من هون.",
    "Bewerken ▾": "تعديل ▾",
    "CONTROLE & AUDIT": "الرقابة والتدقيق",
    "Categorieën en zichtbaarheid": "الفئات والظهور",
    "Centraal overzicht van telefoons, onderdelen en accessoires. Elke wijziging wordt geregistreerd.": "نظرة شاملة على الهواتف والقطع والإكسسوارات. كل تعديل بينسجّل.",
    "Conditie": "الحالة",
    "Contact & Footer": "التواصل والفوتر",
    "Contactgegevens en footer": "معلومات التواصل والفوتر",
    "Contactpersoon": "الشخص المسؤول",
    "Contant": "كاش",
    "Contant bij ontvangst": "كاش عند الاستلام",
    "Contante betaling bij bezorging. Geldt ook voor bestellingen met inruil.": "دفع كاش عند التوصيل. بيشمل كمان طلبات الاستبدال.",
    "Controleer klant- en verzendgegevens, bevestig of wijs aanvragen af en voeg interne notities toe.": "راجع معلومات الزبون والشحن، أكّد أو ارفض الطلبات وضيف ملاحظات داخلية.",
    "Controleer vóór livegang": "تأكد قبل التشغيل",
    "DHL in- of uitschakelen": "تشغيل/إيقاف DHL",
    "De laatste 100 voorraadmutaties, inclusief automatische webshopverkopen.": "آخر 100 حركة مخزون، مع مبيعات المتجر التلقائية.",
    "Defect": "معطّل",
    "Deze uitleg hoort bij HOMS TECH als geheel en wordt gebruikt voor alle verkochte telefoons. Je hoeft de foto's dus niet opnieuw per telefoon toe te voegen.": "هالشرح عام لـ HOMS TECH وبينستعمل لكل الهواتف المباعة. ما في داعي تضيف الصور لكل هاتف.",
    "Diensten bekijken": "عرض الخدمات",
    "Door heel Nederland": "بكل هولندا",
    "E-mailadres": "الإيميل",
    "E-mails laden…": "عم يحمّل الإيميلات…",
    "EIGEN APPARAAT": "جهاز خاص",
    "Eigen toestellen": "أجهزتنا",
    "Eigen voorraad": "مخزوننا",
    "Er zijn nog geen partnerbestellingen ontvangen.": "ما وصل طلبات شركاء لسا.",
    "Ervaren monteurs": "فنيين خبرة",
    "Export Excel": "تصدير Excel",
    "Import Excel": "استيراد Excel",
    "Facturen laden…": "عم يحمّل الفواتير…",
    "Factuurregels": "أسطر الفاتورة",
    "Filter categorie": "فلتر الفئة",
    "Filter inkoopaanvragen": "فلتر طلبات الشراء",
    "Filter op periode": "فلتر حسب الفترة",
    "Filter op status": "فلتر حسب الحالة",
    "Filter voorraadstatus": "فلتر حالة المخزون",
    "Foto's en documenten": "صور ومستندات",
    "GROOTHANDEL": "الجملة",
    "Ga naar ‘Bestaande partners’ en schakel de betreffende partner uit of verwijder deze wanneer nodig. Daarmee wordt de toegang met die sleutel ingetrokken. Gebruik voor iedere winkel een eigen partner en eigen sleutel; deel nooit één sleutel tussen meerdere winkels.": "روح على ‘الشركاء الحاليين’ ووقّف الشريك أو احذفه عند الحاجة. هيك بينسحب الوصول بهالمفتاح. استعمل لكل متجر شريك ومفتاح خاص؛ لا تشارك مفتاح بين أكتر من متجر.",
    "Garantie, levering en vertrouwen": "الكفالة والتوصيل والثقة",
    "Gebruik de exacte waarden uit de productfeed, bijvoorbeeld": "استعمل القيم الدقيقة من قائمة المنتجات، مثلاً",
    "Gebruik dit stappenplan telkens wanneer je een nieuwe webshop koppelt.": "استعمل هالخطوات كل ما تربط متجر جديد.",
    "Gebruikt": "مستعمل",
    "Geef alleen de eigen API-sleutel van die partner. Deel nooit je HOMS TECH-adminlogin, databasegegevens of servergeheimen.": "اعطي بس مفتاح الـ API الخاص بهالشريك. لا تشارك أبداً دخول الأدمن أو بيانات قاعدة البيانات أو أسرار السيرفر.",
    "Gegevens laden...": "عم يحمّل البيانات...",
    "Gegevens van HOMS TECH": "معلومات HOMS TECH",
    "Geheugen": "الذاكرة",
    "Gerealiseerde winst": "الربح المحقق",
    "Geschiedenis laden…": "عم يحمّل السجل…",
    "Getelde voorraad": "المخزون المعدود",
    "Goed": "جيد",
    "HOMS TECH Inbox": "صندوق HOMS TECH",
    "HOMS TECH bepaalt de groothandelsprijs. De partner kiest zelf de verkoopprijs en houdt het verschil. Partnerbestellingen zijn aanvragen: voorraad wordt bij ontvangst niet automatisch afgeboekt.": "HOMS TECH بتحدد سعر الجملة. الشريك بيختار سعر البيع وبياخد الفرق. طلبات الشركاء هي طلبات: المخزون ما بينقص تلقائياً.",
    "HOMS TECH · CUSTOMER SUPPORT": "HOMS TECH · خدمة الزبائن",
    "Handelsnaam": "الاسم التجاري",
    "Handleiding openen ▾": "فتح الدليل ▾",
    "Header": "Header",
    "Hero / Hoofdbanner": "البانر الرئيسي",
    "Hero tekst": "نص البانر",
    "Hero tonen": "إظهار البانر",
    "Icoon": "الأيقونة",
    "Icoon / emoji": "أيقونة / إيموجي",
    "Inkoop / levering (+)": "شراء / توريد (+)",
    "Inkoopprijs (€)": "سعر الشراء (€)",
    "Instelling laden...": "عم يحمّل الإعداد...",
    "Instellingen geladen.": "انحمّلت الإعدادات.",
    "Instellingen laden...": "عم يحمّل الإعدادات...",
    "JPG, PNG, WEBP, PDF, DOC, DOCX, XLS, XLSX en TXT · max. 10 MB per bestand · 20 MB totaal": "JPG وPNG وWEBP وPDF وDOC وDOCX وXLS وXLSX وTXT · حد أقصى 10 MB للملف · 20 MB بالمجموع",
    "JPG, PNG, WebP of GIF · maximaal 1,5 MB": "JPG أو PNG أو WebP أو GIF · حد أقصى 1,5 MB",
    "Juridische bedrijfsnaam": "الاسم القانوني للشركة",
    "KVK-nummer": "رقم السجل التجاري (KvK)",
    "Kies de toegestane uitvoeringen": "اختار النسخ المسموحة",
    "Kies een artikel en registreer de reden van de wijziging.": "اختار منتج وسجّل سبب التعديل.",
    "Kies een bericht uit de lijst om de inhoud te bekijken.": "اختار رسالة من القائمة لتشوف محتواها.",
    "Kies het type klant en vul de gegevens in.": "اختار نوع الزبون وعبّي المعلومات.",
    "Kies hieronder de rechten.": "اختار الصلاحيات تحت.",
    "Kies uw service": "اختار خدمتك",
    "Klaar voor verkoop": "جاهز للبيع",
    "Klanten aanmaken en wijzigen": "إنشاء وتعديل الزبائن",
    "Klanten bekijken": "عرض الزبائن",
    "Klanten verwijderen": "حذف الزبائن",
    "Klantreparaties": "تصليحات الزبائن",
    "Kleur": "اللون",
    "Klik op één onderdeel om het te openen. Er wordt niets automatisch aangepast: wijzigingen worden pas opgeslagen wanneer je onderaan op «Wijzigingen opslaan» drukt.": "اضغط على قسم لتفتحه. ما في شي بيتغير تلقائياً: التعديلات بتنحفظ بس لما تكبس «حفظ التعديلات» تحت.",
    "Knop 1 link": "رابط الزر 1",
    "Knop 1 tekst": "نص الزر 1",
    "Knop 2 link": "رابط الزر 2",
    "Knop 2 tekst": "نص الزر 2",
    "Knop actie": "إجراء الزر",
    "Knoptekst": "نص الزر",
    "Kopieer API-sleutel": "نسخ مفتاح الـ API",
    "Kopieer deze sleutel en bewaar hem veilig. Later kan HOMS TECH hem niet opnieuw tonen.": "انسخ هالمفتاح واحفظه بمكان آمن. ما رح يرجع يبيّن.",
    "Korte tekst": "نص قصير",
    "Kortingen laden…": "عم يحمّل الخصومات…",
    "Land": "البلد",
    "Let op: de sleutels worden nu alleen gebruikt om PostNL of DHL te kunnen kiezen bij een bestelling. Verzendlabels en trackingnummers worden nog niet automatisch aangemaakt; die voeg je zelf toe in de bestelling.": "انتبه: المفاتيح هلق بس لاختيار PostNL أو DHL بالطلب. ملصقات الشحن وأرقام التتبع ما بتنعمل تلقائياً؛ بتضيفها إنت بالطلب.",
    "Leverdatum / reparatiedatum": "تاريخ التسليم / التصليح",
    "Live — echte betalingen ontvangen": "Live — استلام دفعات حقيقية",
    "Sandbox — testen zonder echte betalingen": "Sandbox — تجربة بدون دفعات حقيقية",
    "MAGAZIJNOVERZICHT": "نظرة على المستودع",
    "Maak een afspraak": "احجز موعد",
    "Maak eerst een aparte partner aan": "اعمل شريك جديد بالأول",
    "Maak eerst een partner aan.": "اعمل شريك بالأول.",
    "Maak extra admins aan en bepaal exact wat iedere admin mag doen.": "اعمل مشرفين إضافيين وحدد شو بيقدر يعمل كل واحد.",
    "Maak, bekijk en verstuur professionele facturen voor HOMS TECH.": "اعمل واعرض وابعت فواتير احترافية لـ HOMS TECH.",
    "Max. 5 MB. Wordt op de kaart gebruikt.": "حد أقصى 5 MB. بتنستعمل عالبطاقة.",
    "Meldingen": "التنبيهات",
    "Merchant ID": "Merchant ID",
    "Mollie API-key": "مفتاح Mollie API",
    "Mollie Dashboard ↗": "لوحة Mollie ↗",
    "Mollie is nog niet ingesteld.": "Mollie مش مضبوط لسا.",
    "Mollie is nog niet ingesteld; iDEAL / Wero is nog niet beschikbaar.": "Mollie مش مضبوط لسا؛ iDEAL / Wero مش متاح.",
    "Naam conditie": "اسم الحالة",
    "Naam dienst": "اسم الخدمة",
    "Naam klant": "اسم الزبون",
    "Naam gebied": "اسم المنطقة",
    "Nederlandse betaalmethodes via je Mollie-account.": "طرق دفع هولندية عن طريق حساب Mollie.",
    "Niet ingesteld": "مش مضبوط",
    "Nog niet ingesteld": "مش مضبوط لسا",
    "Nieuw tijdelijk wachtwoord (minimaal 8 tekens)": "كلمة سر مؤقتة جديدة (8 أحرف على الأقل)",
    "Nieuwe API-sleutel — alleen nu zichtbaar": "مفتاح API جديد — ظاهر هلق بس",
    "Nog geen categorieën. Voeg er één toe.": "ما في فئات لسا. ضيف وحدة.",
    "Nog geen extra admins aangemaakt.": "ما في مشرفين إضافيين لسا.",
    "Nog geen merk toegevoegd.": "ما في ماركة لسا.",
    "Nog geen partners aangemaakt.": "ما في شركاء لسا.",
    "Nog geen voordeel toegevoegd.": "ما في ميزة لسا.",
    "Nog geen voordelen toegevoegd.": "ما في مزايا لسا.",
    "ORDERBEHEER": "إدارة الطلبات",
    "Omzet per dag, laatste 30 dagen": "الإيرادات باليوم، آخر 30 يوم",
    "Online betaling": "دفع أونلاين",
    "Online betalingen via je eigen PayPal Business-app.": "دفع أونلاين عن طريق تطبيق PayPal Business.",
    "Op of onder minimum": "عند الحد الأدنى أو أقل",
    "Opmerking / reden *": "ملاحظة / سبب *",
    "Overzicht actieve methodes": "الطرق الشغّالة",
    "PARTNERBEHEER": "إدارة الشركاء",
    "POST maakt een aanvraag aan. De prijs wordt door HOMS TECH berekend op basis van de opgeslagen partnerprijs; een ingestuurde prijs wordt genegeerd. De aanvraag reserveert of vermindert de voorraad niet automatisch. Controleer en keur de aanvraag goed in Partnerbestellingen.": "POST بيعمل طلب. السعر بتحسبه HOMS TECH من سعر الشريك المحفوظ؛ أي سعر مبعوت بينتجاهل. الطلب ما بيحجز ولا بينقص المخزون تلقائياً. راجع ووافق عالطلب بطلبات الشركاء.",
    "Partners laden…": "عم يحمّل الشركاء…",
    "PayPal Dashboard ↗": "لوحة PayPal ↗",
    "PayPal in- of uitschakelen": "تشغيل/إيقاف PayPal",
    "PayPal is nog niet volledig ingesteld.": "PayPal مش مضبوط كامل لسا.",
    "PayPal-status controleren...": "عم نتأكد من حالة PayPal...",
    "Periode: Alle": "الفترة: الكل",
    "Periode: Deze maand": "الفترة: هالشهر",
    "Periode: Laatste 30 dagen": "الفترة: آخر 30 يوم",
    "Periode: Laatste 7 dagen": "الفترة: آخر 7 أيام",
    "Periode: Vandaag": "الفترة: اليوم",
    "Phone Repair & Refurbished": "تصليح وهواتف مجددة",
    "Pin": "بطاقة",
    "Plaats": "المدينة",
    "Populaire apparaten": "الأجهزة الأكثر طلباً",
    "PostNL in- of uitschakelen": "تشغيل/إيقاف PostNL",
    "Prijsafspraak": "اتفاق السعر",
    "Product / uitvoering *": "المنتج / النسخة *",
    "Product verwijderen": "حذف المنتج",
    "Producten ophalen · GET": "جلب المنتجات · GET",
    "Referentie (optioneel)": "مرجع (اختياري)",
    "Referentie / ordernummer": "مرجع / رقم الطلب",
    "Refurbished apparaten": "أجهزة مجددة",
    "Registratietype": "نوع التسجيل",
    "Render Environment Variables:": "متغيرات Render:",
    "Reparatie aan huis · Afspraak aan huis": "تصليح بالبيت · موعد بالبيت",
    "Reparatieaanvraag-status wijzigen": "تغيير حالة طلب التصليح",
    "Reparatieaanvragen bekijken": "عرض طلبات التصليح",
    "Reparatieaanvragen verwijderen": "حذف طلبات التصليح",
    "Retour ontvangen (+)": "مرتجع مستلم (+)",
    "Schakelaar omzetten en daarna op \"Mollie opslaan\" klikken.": "شغّل الزر وبعدين اكبس \"حفظ Mollie\".",
    "Schakelaar omzetten en daarna op \"PayPal opslaan\" klikken.": "شغّل الزر وبعدين اكبس \"حفظ PayPal\".",
    "Schrijf een bericht aan je klant": "اكتب رسالة لزبونك",
    "Selecteer conditie": "اختار الحالة",
    "Selecteer de telefoonvarianten en stel de groothandelsprijzen in. Alleen actieve, toegewezen varianten met een opgeslagen prijs komen in de productfeed. Varianten met expliciet voorraad 0 worden weggelaten.": "اختار نسخ الهواتف واضبط أسعار الجملة. بس النسخ الشغّالة والمخصصة مع سعر محفوظ بتطلع بالقائمة. النسخ يلي مخزونها 0 بتنشال.",
    "Selecteer een partner": "اختار شريك",
    "Selecteer een product om de huidige voorraad te bekijken.": "اختار منتج لتشوف المخزون الحالي.",
    "Selecteer links een partner om de productprijzen te beheren.": "اختار شريك لتدير أسعار المنتجات.",
    "Shop / onderdelen": "المتجر / القطع",
    "Shop-pagina aan of uit": "صفحة المتجر شغّالة أو مطفية",
    "Snelle service": "خدمة سريعة",
    "Status laden...": "عم يحمّل الحالة...",
    "Stel een tijdelijk wachtwoord in en deel dit veilig met de klant. Gebruik geen wachtwoord dat de klant elders gebruikt.": "حط كلمة سر مؤقتة وابعتها للزبون بأمان. لا تستعمل كلمة سر بيستعملها الزبون بمكان تاني.",
    "Stel hier één keer de uitleg in voor": "اضبط الشرح مرة وحدة لـ",
    "Straat en huisnummer": "الشارع ورقم البيت",
    "Stuur de API-sleutel privé naar de verantwoordelijke bouwer. Laat die sleutel uitsluitend server-side opslaan als environment secret; nooit in browser-JavaScript, openbare pagina's of logs.": "ابعت مفتاح الـ API بشكل خاص للمبرمج المسؤول. لازم ينحفظ بس عالسيرفر كـ environment secret؛ أبداً بالمتصفح أو بصفحات عامة أو بالسجلات.",
    "Stuur deze API-gegevens": "ابعت معلومات الـ API هي",
    "Stuur uw toestel naar ons · Toestel opsturen": "ابعتلنا جهازك · إرسال الجهاز",
    "Support": "الدعم",
    "Technische documentatie:": "التوثيق التقني:",
    "Telefoons & prijzen bekijken": "عرض الهواتف والأسعار",
    "Telefoons & prijzen wijzigen": "تعديل الهواتف والأسعار",
    "Telefoonvorm in hero tonen": "إظهار شكل الهاتف بالبانر",
    "Test eerst de GET-feed met de partnerkey. Controleer productnaam, kleur, opslag, conditie, wholesalePrice, currency, stock en images. Per variant kunnen maximaal vier afbeeldingen worden teruggegeven. Test daarna pas een bestelaanvraag.": "جرّب بالأول قائمة GET بمفتاح الشريك. تأكد من الاسم واللون والذاكرة والحالة والسعر والعملة والمخزون والصور. لكل نسخة حد أقصى 4 صور. بعدين جرّب طلب شراء.",
    "Test eerst met Sandbox. Kies Live pas na een geslaagde test.": "جرّب بالأول بـ Sandbox. اختار Live بس بعد تجربة ناجحة.",
    "Thuisservice-banner": "بانر الخدمة بالبيت",
    "Tijdelijk wachtwoord (minimaal 8 tekens) *": "كلمة سر مؤقتة (8 أحرف على الأقل) *",
    "Titel": "العنوان",
    "Titel en reparatiediensten": "العنوان وخدمات التصليح",
    "Titel regel 1": "العنوان سطر 1",
    "Titel regel 2": "العنوان سطر 2",
    "Titel, aantal en selectie": "العنوان والعدد والاختيار",
    "Titel, tekst en knoppen": "العنوان والنص والأزرار",
    "Toestel opsturen": "إرسال الجهاز",
    "Toestellen laden…": "عم يحمّل الأجهزة…",
    "Toestelregister bekijken": "عرض سجل الأجهزة",
    "Toestelregister wijzigen": "تعديل سجل الأجهزة",
    "Toon archief": "عرض الأرشيف",
    "Top Bar (bovenste balk)": "الشريط العلوي",
    "Type klant": "نوع الزبون",
    "Type mutatie *": "نوع الحركة *",
    "Type registratie": "نوع التسجيل",
    "Uitleg voor de klant": "الشرح للزبون",
    "Upload hier de afbeelding met de 3 condities. Deze afbeelding wordt centraal gebruikt op alle productpagina's.": "ارفع هون صورة الحالات التلاتة. هالصورة بتنستعمل بكل صفحات المنتجات.",
    "Uw toestel verkopen + Refurbished": "بيع جهازك + أجهزة مجددة",
    "VOORRAAD MUTEREN": "تعديل المخزون",
    "Variant herkennen": "تمييز النسخة",
    "Verdeling van aanvragen": "توزيع الطلبات",
    "Verificatiecode (2FA)": "رمز التحقق (2FA)",
    "Verkocht": "مباع",
    "Verkoop / afboeking (−)": "بيع / خصم (−)",
    "Verkoop omzet": "إيرادات البيع",
    "Verkoopaanvraag-status wijzigen": "تغيير حالة طلب البيع",
    "Verkoopaanvragen bekijken": "عرض طلبات البيع",
    "Verkoopaanvragen verwijderen": "حذف طلبات البيع",
    "Vestigingsadres": "عنوان الشركة",
    "Vink alleen uitvoeringen aan die deze partner mag inkopen.": "علّم بس النسخ يلي بيقدر هالشريك يشتريها.",
    "Voeg alleen de plaatsnamen toe, bijvoorbeeld Rotterdam of Den Haag. Buiten deze gebieden blijft opsturen per post mogelijk.": "ضيف بس أسماء المدن، مثلاً Rotterdam أو Den Haag. برا هالمناطق بيضل الإرسال بالبريد ممكن.",
    "Voordelen": "المزايا",
    "Voordelen in deze kaart": "المزايا بهالبطاقة",
    "Voordelen en vertrouwen": "المزايا والثقة",
    "Voorraad investering": "استثمار المخزون",
    "Voorraad laden…": "عم يحمّل المخزون…",
    "Voorraad nul": "المخزون صفر",
    "Voorraadcorrectie (+ / −)": "تصحيح المخزون (+ / −)",
    "Vraag de API-gegevens aan via je zakelijke account bij PostNL en DHL. Plaats geheime sleutels niet in deze pagina, GitHub of de browser.": "اطلب معلومات الـ API من حسابك التجاري عند PostNL وDHL. لا تحط المفاتيح السرية بهالصفحة أو GitHub أو المتصفح.",
    "Vul de productgegevens in en druk daarna bovenaan op": "عبّي معلومات المنتج وبعدين اكبس فوق على",
    "Vul de toestelgegevens in en sla ze op in het eigen register.": "عبّي معلومات الجهاز واحفظها بالسجل.",
    "Vul links de bedrijfsnaam en het e-mailadres in bij ‘Nieuwe partner’. Na het aanmaken verschijnt de API-sleutel één keer. Kopieer hem direct en bewaar hem veilig. De sleutel kan later niet opnieuw worden getoond.": "عبّي اسم الشركة والإيميل بـ ‘شريك جديد’. بعد الإنشاء بيطلع مفتاح الـ API مرة وحدة. انسخه فوراً واحفظه بأمان.",
    "Waarom HOMS TECH bekijken": "عرض ليش HOMS TECH",
    "Wachtwoord (minimaal 8 tekens)": "كلمة السر (8 أحرف على الأقل)",
    "Webshop bestellingen bekijken": "عرض طلبات المتجر",
    "Webshop bestellingen verwijderen": "حذف طلبات المتجر",
    "Webshop order-status wijzigen": "تغيير حالة طلب المتجر",
    "Website": "الموقع",
    "Website gebruikt": "الموقع بيستعمل",
    "Websitegegevens opslaan": "حفظ بيانات الموقع",
    "Welkom 👋": "أهلاً 👋",
    "Wij komen bij u thuis": "منجي لعندك عالبيت",
    "Wij repareren uw toestel": "منصلّح جهازك",
    "Wijzig rechten, schakel accounts uit of verander een wachtwoord.": "غيّر الصلاحيات، وقّف حسابات أو غيّر كلمة سر.",
    "Wordt direct opgeslagen zodra je de schakelaar omzet.": "بينحفظ فوراً لما تغيّر الزر.",
    "Wordt versleuteld opgeslagen. Leeg laten om de huidige sleutel te behouden.": "بينحفظ مشفّر. اتركه فاضي لتحافظ عالمفتاح الحالي.",
    "Zet de schakelaar op AAN of UIT en druk daarna op Wijziging opslaan. Producten, foto's, prijzen en voorraad blijven altijd bewaard.": "حط الزر عـ تشغيل أو إيقاف وبعدين اكبس حفظ. المنتجات والصور والأسعار والمخزون بيضلوا محفوظين.",
    "Zo geef je een andere winkel veilig toegang tot HOMS TECH-producten": "هيك بتعطي متجر تاني وصول آمن لمنتجات HOMS TECH",
    "Zoek op product, uitvoering, categorie of SKU.": "ابحث بالمنتج أو النسخة أو الفئة أو SKU.",
    "Zoekopdracht wissen": "مسح البحث",
    "beheerder": "مشرف",
    "eigenaar": "المالك",
    "toont elk product zonder merkfilter": "بيعرض كل منتج بدون فلتر ماركة",
    "in de HOMS TECH repository. Deel met de bouwer alleen wat nodig is voor de koppeling.": "بمستودع HOMS TECH. شارك المبرمج بس يلي لازم للربط.",
    "— API-sleutel van PostNL": "— مفتاح API من PostNL",
    "— API-token/sleutel van DHL Parcel": "— مفتاح/توكن API من DHL Parcel",
    "— optioneel, alleen als DHL dit voor jouw account opgeeft": "— اختياري، بس إذا DHL عطتك ياه",
    "Wissen": "مسح",
    "Samsung": "Samsung",
    "iPad": "iPad",
    "Uitgeschakeld — verborgen bij afrekenen": "مطفي — مخفي عند الدفع",
    "Gegevens van de geopende pagina geladen": "انحمّلت بيانات الصفحة المفتوحة",
    "Wijzigingen worden pas opgeslagen wanneer jij op «Wijzigingen opslaan» drukt.": "التعديلات بتنحفظ بس لما تكبس «حفظ التعديلات».",
    "Voordeel 1": "ميزة 1",
    "Voordeel 2": "ميزة 2",
    "Voordeel 3": "ميزة 3",
    "Voordeel 4": "ميزة 4",
    "Gebied toevoegen": "إضافة منطقة",
    "Map toevoegen": "إضافة مجلد",
    "Nieuwe registratie": "تسجيل جديد",
    "Regel toevoegen": "إضافة سطر",
    "Shop-pagina aan / uit": "صفحة المتجر تشغيل / إيقاف",
    "Collectieve prijzen": "أسعار جماعية",
    "Conditie-uitleg — één keer instellen": "شرح الحالات — ضبط مرة وحدة",
    "Servicegebieden HOMS TECH-auto": "مناطق خدمة سيارة HOMS TECH",
    "API & Partner Handleiding": "دليل الـ API والشركاء",
    "Alle telefoons": "كل الهواتف",
    "Nieuw apparaat": "جهاز جديد",
    "Toestelregister & Reparaties": "سجل الأجهزة والتصليحات",
    "Toegang intrekken": "سحب الوصول",
    "Stap 1": "خطوة 1",
    "Stap 2": "خطوة 2",
    "Stap 3": "خطوة 3",
    "Eén afbeelding voor «Wat is dat?»": "صورة وحدة لـ «شو يعني؟»",
    "Optie 1": "خيار 1",
    "Optie 2": "خيار 2",
    "Bovenkant (hero)": "الواجهة (البانر)",
    "Titel, tekst, vinkjes en de grote foto.": "العنوان والنص والعلامات والصورة الكبيرة.",
    "Klein label boven de titel": "عنوان صغير فوق العنوان",
    "Blauw deel van de titel": "الجزء الأزرق من العنوان",
    "Tekst onder de titel": "النص تحت العنوان",
    "Groene vinkjes": "العلامات الخضرا",
    "Grote foto in de bovenkant · max. 5 MB": "الصورة الكبيرة بالواجهة · حد أقصى 5 MB",
    "Hoofdfoto": "الصورة الرئيسية",
    "Kaarten: manier van repareren": "بطاقات طريقة التصليح",
    "Elke kaart heeft een titel, tekst, voordelen, knop en foto. Je kunt kaarten toevoegen.": "كل بطاقة فيها عنوان ونص ومزايا وزر وصورة. فيك تضيف بطاقات.",
    "Zo werkt het": "كيف بتشتغل",
    "Titel en stappen onder de kaarten.": "العنوان والخطوات تحت البطاقات.",
    "Blok diensten": "قسم الخدمات",
    "Alleen de titel van het blok. De diensten zelf beheer je bij «Diensten».": "بس عنوان القسم. الخدمات نفسها بتديرها من «الخدمات».",
    "Voordelen onderaan": "المزايا تحت",
    "Punten zoals snelle service, betrouwbaarheid en ervaring.": "نقاط متل الخدمة السريعة والموثوقية والخبرة.",
    "Klein label": "عنوان صغير",
    "Tekst": "النص",
    "Kaart toevoegen": "إضافة بطاقة",
    "Stap": "خطوة",
    "Voordeel": "ميزة",
    "Nieuw punt": "نقطة جديدة",
    "Elke wijziging hier is direct zichtbaar op de pagina": "كل تعديل هون بيبيّن مباشرة عالصفحة",
    ". Foto's, teksten en opties worden pas opgeslagen met «Wijzigingen opslaan» onderaan.": ". الصور والنصوص والخيارات بتنحفظ بس بـ «حفظ التعديلات» تحت.",
    "Zoek model, kleur, geheugen...": "ابحث بالموديل أو اللون أو الذاكرة...",
    "Naam van de winkel": "اسم المتجر",
    "Naam, e-mail, telefoon, IMEI, ordernummer...": "الاسم، الإيميل، الهاتف، IMEI، رقم الطلب...",
    "Model, IMEI, HT-code, klant…": "الموديل، IMEI، كود HT، الزبون…",
    "Client ID": "Client ID",
    "Client Secret": "Client Secret",
    "Vul je PayPal Client Secret in": "حط PayPal Client Secret",
    "PayPal Client ID": "PayPal Client ID",
    "PayPal Merchant ID": "PayPal Merchant ID",
    "iDEAL / Wero in- of uitschakelen": "تشغيل/إيقاف iDEAL / Wero",
    "Apparaten": "الأجهزة",
    "Over ons": "من نحن",
    "Productdetail": "تفاصيل المنتج",
    "Account": "الحساب",
    "Winkelwagen": "السلة",
    "Afrekenen": "الدفع",
    "Privacy": "الخصوصية",
    "Design preview": "معاينة التصميم",
    "Rechts naar links": "من اليمين لليسار",
    "Links naar rechts": "من اليسار لليمين",
    "Bewegend": "متحرك",
    "Statisch": "ثابت",
    "Announcement Bar Manager": "إدارة شريط الإعلانات",
    "Beheer de bovenste berichtenbalk per pagina. Wijzigingen worden alleen op de gekozen pagina opgeslagen.": "إدارة شريط الرسائل العلوي لكل صفحة. التعديلات بتنحفظ بس عالصفحة المختارة.",
    "Pagina": "الصفحة",
    "Deze balk tonen op deze pagina": "إظهار الشريط بهالصفحة",
    "Berichten (één per regel, maximaal 8)": "الرسائل (وحدة بكل سطر، حد أقصى 8)",
    "Achtergrondkleur": "لون الخلفية",
    "Tekstkleur": "لون النص",
    "Accentkleur": "لون التمييز",
    "Snelheid:": "السرعة:",
    "Beweegrichting": "اتجاه الحركة",
    "Weergave": "العرض",
    "Hoogte:": "الارتفاع:",
    "Tekstgrootte:": "حجم الخط:",
    "Voorbeeld bijwerken": "تحديث المعاينة",
    "Instellingen opslaan": "حفظ الإعدادات",
    "Instellingen geladen": "انحمّلت الإعدادات",
    "Live voorbeeld": "معاينة مباشرة",
    "Dit voorbeeld toont de kleuren, tekst en bewegingssnelheid.": "هالمعاينة بتعرض الألوان والنص وسرعة الحركة.",
    "← Terug naar dashboard": "← رجوع للوحة التحكم",
    "← Announcement bars": "← شريط الإعلانات",
    "Voordelenbalk beheren": "إدارة شريط المزايا",
    "Beheer deze balk los van de bovenste Announcement bar. De wijzigingen worden apart opgeslagen.": "إدارة هالشريط بشكل منفصل عن شريط الإعلانات العلوي. التعديلات بتنحفظ لحالها.",
    "Voordelenbalk tonen op de website": "إظهار شريط المزايا عالموقع",
    "Teksten (één per regel, maximaal 10)": "النصوص (وحدة بكل سطر، حد أقصى 10)",
    "Symbolen / emoji (één per regel, in dezelfde volgorde als de teksten)": "رموز / إيموجي (وحدة بكل سطر، بنفس ترتيب النصوص)",
    "Voorbeelden: 🔧 📱 🚚 🏠 ♻️ ✓ €": "أمثلة: 🔧 📱 🚚 🏠 ♻️ ✓ €",
    "Voorbeeld van koppeling": "مثال الربط",
    "Elke regel hierboven hoort bij dezelfde regel in het tekstvak. Laat een regel leeg voor een klein bolletje.": "كل سطر فوق بيروح مع نفس السطر بالنص. اترك سطر فاضي لنقطة صغيرة.",
    "Achtergrond": "الخلفية",
    "Vinkjeskleur": "لون العلامات",
    "Letterdikte": "سماكة الخط",
    "Letterstijl": "نمط الخط",
    "Zo wordt de voordelenbalk bovenaan de website weergegeven.": "هيك بيبيّن شريط المزايا بأعلى الموقع.",
    "Normaal": "عادي",
    "Medium": "متوسط",
    "Semi-bold": "نص عريض",
    "Extra vet": "عريض جداً",
    "Recht": "مستقيم",
    "Schuin": "مائل",
    "Terug naar admin": "رجوع للوحة",
    "Beheer klantbeoordelingen en reageer namens HOMS TECH.": "إدارة تقييمات الزبائن والرد باسم HOMS TECH.",
    "Uitnodiging direct versturen": "إرسال دعوة فوراً",
    "Gebruik dit pas nadat de reparatie daadwerkelijk is meegegeven of de telefoonbestelling is afgeleverd. Voor afgeronde inkoop wordt de uitnodiging automatisch klaargezet na bevestigde uitbetaling.": "استعمله بس بعد ما يتسلّم التصليح فعلياً أو يوصل طلب الهاتف. للشراء المكتمل بتنجهّز الدعوة تلقائياً بعد تأكيد الدفع.",
    "Type": "النوع",
    "Ordernummer": "رقم الطلب",
    "Bevestig en verstuur direct": "أكّد وابعت فوراً",
    "Gemiddelde score": "متوسط التقييم",
    "Gepubliceerde reviews": "التقييمات المنشورة",
    "Gepubliceerd": "منشور",
    "Zichtbaar op website": "ظاهر عالموقع",
    "Te beoordelen": "للمراجعة",
    "Vooral 1- en 2-sterren": "غالباً 1 و2 نجوم",
    "Verborgen / afgewezen": "مخفي / مرفوض",
    "Niet openbaar zichtbaar": "مش ظاهر للعموم",
    "Verborgen": "مخفي",
    "Afgewezen": "مرفوض",
    "Verbergen": "إخفاء",
    "Antwoorden": "رد",
    "Reparatie — meegegeven": "تصليح — تم التسليم",
    "Telefoon — afgeleverd": "هاتف — تم التوصيل"
  };

  // Dynamic text (counters, dates in sentences).
  var RULES = [
    [/^Welkom, (.+?) 👋$/, function (m) { return "أهلاً " + m[1] + " 👋"; }],
    [/^(\d+) van (\d+) repair request\(s\) zichtbaar$/, function (m) { return m[1] + " من " + m[2] + " طلب تصليح ظاهر"; }],
    [/^Reparatieaanvraag #(\d+)$/, function (m) { return "طلب تصليح #" + m[1]; }],
    [/^(\d+) ongelezen$/, function (m) { return m[1] + " غير مقروءة"; }],
    [/^(\d+) berichten$/, function (m) { return m[1] + " رسائل"; }],
    [/^Offerte verstuurd per e-mail op (.+) · € (.+)$/, function (m) { return "تم إرسال عرض السعر بالبريد في " + m[1] + " · € " + m[2]; }],
    [/^Statusupdate per e-mail verzonden: (.+)$/, function (m) { return "تم إرسال تحديث الحالة بالبريد: " + m[1]; }],
    [/^(\d+) in totaal$/, function (m) { return m[1] + " بالمجموع"; }],
    [/^Status: (.+)$/, function (m) { return "الحالة: " + (D[m[1]] || m[1]); }],
    [/^(\d+) producten · zelfde catalogus als de website$/, function (m) { return m[1] + " منتج · نفس كتالوج الموقع"; }],
    [/^(\d+) producten · alfabetisch en per geheugen\/kleur$/, function (m) { return m[1] + " منتج · أبجدياً وحسب الذاكرة/اللون"; }],
    [/^Op voorraad · (\d+)$/, function (m) { return "متوفر · " + m[1]; }],
    [/^Laag · (\d+)$/, function (m) { return "قليل · " + m[1]; }],
    [/^(\d+) admin\(s\) gevonden$/, function (m) { return m[1] + " مشرف"; }],
    [/^(\d+) partnerbestellingen geladen\.$/, function (m) { return "انحمّل " + m[1] + " طلب شركاء."; }],
    [/^(Apple|Samsung|Google) · (.+)$/, function (m) { return m[1] + " · " + (D[m[2]] || m[2]); }]
  ];

  var missing = (window.HOMS_I18N_MISSING = window.HOMS_I18N_MISSING || {});
  var ICON = /^[\s←-⯿☀-➿️‍＋+\u{1F000}-\u{1FAFF}]+/u;

  function tr(text) {
    var trimmed = text.replace(/\s+/g, " ").trim();
    if (!trimmed) return null;
    if (Object.prototype.hasOwnProperty.call(D, trimmed)) return D[trimmed];
    var icon = "", body = trimmed;
    var m = ICON.exec(trimmed);
    if (m && m[0].trim()) { icon = m[0].trim() + " "; body = trimmed.slice(m[0].length).trim(); }
    if (body && Object.prototype.hasOwnProperty.call(D, body)) return icon + D[body];
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i][0].exec(trimmed);
      if (r) return RULES[i][1](r);
    }
    if (/[A-Za-z]{3}/.test(trimmed)) missing[trimmed] = 1;
    return null;
  }

  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, CODE: 1, PRE: 1, NOSCRIPT: 1 };
  function skipEl(el) {
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      if (SKIP[n.nodeName.toUpperCase()] || n.hasAttribute("data-no-i18n")) return true;
    }
    return false;
  }
  // Inside the new admin shell, headings show without emoji (cleaner look).
  var EMBED = document.documentElement.classList.contains("v2-embed");
  var HEADS = "h1,h2,h3,h4,.card-title,.editor-list-title,.phone-catalog-title,.section-head h2";
  function textNode(node) {
    var p = node.parentElement;
    if (!p || skipEl(p)) return;
    if (EMBED && p.closest(HEADS)) {
      var stripped = node.nodeValue.replace(ICON, "");
      if (stripped !== node.nodeValue && stripped.trim()) node.nodeValue = stripped;
    }
    if (lang !== "ar") return;
    var out = tr(node.nodeValue);
    if (out == null) return;
    var lead = /^\s*/.exec(node.nodeValue)[0], tail = /\s*$/.exec(node.nodeValue)[0];
    var next = lead + out + tail;
    if (node.nodeValue !== next) {
      // An <option> without a value attribute uses its text as value: freeze it first.
      if (p.nodeName === "OPTION" && !p.hasAttribute("value")) p.setAttribute("value", node.nodeValue.trim());
      node.nodeValue = next;
    }
  }
  function attrs(el) {
    if (lang !== "ar" || el.nodeType !== 1 || skipEl(el)) return;
    ["placeholder", "title", "aria-label"].forEach(function (a) {
      if (!el.hasAttribute(a)) return;
      var out = tr(el.getAttribute(a));
      if (out != null && out !== el.getAttribute(a)) el.setAttribute(a, out);
    });
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { textNode(root); return; }
    if (root.nodeType !== 1) return;
    attrs(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) textNode(n); else attrs(n); }
  }

  function addSwitch() {
    if (document.getElementById("htLangSwitch")) return;
    var host = document.querySelector(".topbar");
    if (!host) return;
    var b = document.createElement("button");
    b.type = "button"; b.id = "htLangSwitch"; b.className = "ht-lang-switch";
    b.setAttribute("data-no-i18n", "");
    b.textContent = lang === "ar" ? "Nederlands" : "عربي";
    b.title = lang === "ar" ? "Wissel naar Nederlands" : "التبديل إلى العربية";
    b.addEventListener("click", function () {
      try { localStorage.setItem(KEY, lang === "ar" ? "nl" : "ar"); } catch (e) {}
      location.reload();
    });
    host.appendChild(b);
  }

  function style() {
    var s = document.createElement("style");
    s.textContent =
      ".ht-lang-switch{margin-inline-start:auto;border:1px solid #cdd8e4;background:#fff;color:#0f2742;border-radius:999px;white-space:nowrap;flex:0 0 auto;min-height:38px;padding:0 16px;font:600 14px/1 inherit;font-family:inherit;cursor:pointer}" +
      ".ht-lang-switch:hover{background:#eef4fb}" +
      "html[lang=ar] body{font-family:'Segoe UI',Tahoma,'Noto Sans Arabic',Arial,sans-serif}" +
      "html[lang=ar] input,html[lang=ar] textarea,html[lang=ar] select{text-align:start}" +
      "html[lang=ar] [type=email],html[lang=ar] [type=url],html[lang=ar] [type=tel],html[lang=ar] [type=number]{direction:ltr;text-align:right}";
    document.head.appendChild(s);
  }

  function start() {
    style();
    addSwitch();
    if (lang !== "ar" && !EMBED) return;
    if (lang === "ar") {
      document.documentElement.lang = "ar";
      document.documentElement.dir = "rtl";
      document.title = "HOMS TECH - لوحة التحكم";
    }
    walk(document.body);
    var queue = [], scheduled = false;
    var cfg = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label"] };
    var obs = new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === "characterData" || m.type === "attributes") queue.push(m.target);
        else m.addedNodes.forEach(function (n) { queue.push(n); });
      });
      if (!scheduled) { scheduled = true; requestAnimationFrame(flush); }
    });
    function flush() {
      scheduled = false;
      var batch = queue; queue = [];
      obs.disconnect();
      batch.forEach(function (n) { if (n.isConnected) walk(n); });
      obs.observe(document.body, cfg);
    }
    obs.observe(document.body, cfg);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
