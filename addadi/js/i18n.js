// All the words the app shows, in Arabic and English.
// Numbers are always written with Western digits, as on Lebanese bills.

export const LANGS = ['ar', 'en'];

// Levantine month names, as used in Lebanon and in ministry statements.
const MONTHS = {
  ar: ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

const MONTHS_SHORT = {
  ar: ['ك2', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'ت1', 'ت2', 'ك1'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

/** "2026-11" -> "تشرين الثاني 2026" / "November 2026" */
export function monthLabel(key, lang) {
  const [year, month] = String(key).split('-').map(Number);
  return `${MONTHS[lang][month - 1]} ${year}`;
}

/** "2026-11" -> "ت2" / "Nov" */
export function monthShort(key, lang) {
  const month = Number(String(key).split('-')[1]);
  return MONTHS_SHORT[lang][month - 1];
}

/** "2026-12-09" -> "9 كانون الأول 2026" / "9 December 2026" */
export function dateLabel(iso, lang) {
  const [year, month, day] = String(iso).split('-').map(Number);
  return `${day} ${MONTHS[lang][month - 1]} ${year}`;
}

const STRINGS = {
  ar: {
    docTitle: 'عدّادي | حاسبة فاتورة المولّد في لبنان',
    brand: 'عدّادي',
    brandSub: 'حاسبة فاتورة المولّد',
    switchLang: 'English',
    switchLangLabel: 'Switch to English',
    navLabel: 'أقسام التطبيق',
    loading: 'جارٍ تحميل التسعيرة…',
    loadErrorTitle: 'تعذّر تحميل التسعيرة',
    loadErrorBody: 'تأكّد من اتصالك بالإنترنت ثم حاول مجدداً.',
    retry: 'حاول مجدداً',
    nav: { check: 'احسب', history: 'فواتيري', tariffs: 'التسعيرة', rights: 'حقوقك' },
    unit: { lbp: 'ل.ل', kwh: 'ك.و.س', amp: 'أمبير' },

    check: {
      title: 'كم يجب أن تكون فاتورة المولّد؟',
      lead: 'أدخل اشتراكك واستهلاكك، ونحسب المبلغ بحسب التسعيرة التي تصدرها وزارة الطاقة والمياه كل شهر.',
    },
    plate: {
      label: 'بحسب التسعيرة الرسمية',
      fixedOnly: 'الشطر الثابت فقط. أدخل الاستهلاك لحساب الفاتورة كاملة.',
      summary: 'حوالي {usd}$ · {amps} أمبير · {kwh} ك.و.س',
      spoken: 'المبلغ بحسب التسعيرة الرسمية عن {month}: {total} ليرة لبنانية',
    },
    field: {
      month: 'شهر الفاتورة',
      monthHelp: 'تسعيرة {month}: {rate} ل.ل للكيلوواط ساعة في المدن.',
      stale: 'آخر تسعيرة هنا هي تسعيرة {month}. ربما صدرت تسعيرة أحدث:',
      staleLink: 'جدول الأسعار على موقع الوزارة',
      area: 'المنطقة',
      amps: 'قدرة الاشتراك',
      usage: 'الاستهلاك',
      vat: 'على الفاتورة ضريبة TVA ({pct}%)',
      charged: 'المبلغ المطلوب منك',
    },
    area: {
      cityNote: 'السعر الأساسي',
      extendedNote: 'السعر الأعلى (+10%)',
      help: 'التقسيم كما ورد في بيان الوزارة عن {month}.',
      // The ministry's wording from September 2026 onwards.
      network: {
        city: 'مدينة',
        extended: 'قرية مرتفعة أو شبكة طويلة',
        extendedDetail: 'قرية على ارتفاع أكثر من 700 متر، أو مدينة تمتدّ فيها شبكة التوزيع أكثر من 300 متر',
      },
      // The wording up to August 2026.
      density: {
        city: 'مدينة أو تجمّع مكتظ',
        cityDetail: 'أو أي مكان على ارتفاع أقل من 700 متر',
        extended: 'قرية أو منطقة متباعدة',
        extendedDetail: 'أو أي مكان على ارتفاع أكثر من 700 متر',
      },
    },
    amps: { more: 'أكثر', option: '{n} أمبير', moreLabel: 'قدرة أكبر من 20 أمبير' },
    usage: {
      modeLabel: 'طريقة إدخال الاستهلاك',
      modeKwh: 'أعرف الكيلوواط',
      modeReadings: 'عندي قراءة العدّاد',
      kwh: 'الاستهلاك هذا الشهر',
      prev: 'القراءة السابقة',
      curr: 'القراءة الحالية',
      fromReadings: 'الاستهلاك: {kwh} ك.و.س',
      errOrder: 'القراءة الحالية يجب أن تكون أكبر من السابقة.',
      prevFilled: 'عبّأنا القراءة السابقة من فاتورة {month} المحفوظة.',
    },
    vat: { help: 'يحقّ لصاحب المولّد إضافتها فقط إذا كان مسجَّلاً رسمياً في مديرية الـTVA في وزارة المالية.' },
    charged: {
      optional: 'اختياري',
      help: 'أدخل مجموع الفاتورة كما وصلتك لنقارنه بالتسعيرة.',
      usdHelp: 'نحوّل المبلغ إلى الليرة على سعر {rate} ل.ل للدولار، وهو المعدّل الذي اعتمدته الوزارة لهذا الشهر.',
      currency: 'عملة المبلغ',
      lbp: 'ل.ل',
      usd: '$',
    },
    receipt: {
      title: 'تفصيل الحساب',
      fixed: 'الشطر الثابت ({amps} أمبير)',
      energy: 'الاستهلاك',
      energyDetail: '{kwh} ك.و.س × {rate}',
      vat: 'ضريبة TVA ({pct}%)',
      total: 'المجموع الرسمي',
      usdNote: 'حوالي {usd}$ على سعر {rate} ل.ل للدولار، وهو المعدّل الذي اعتمدته الوزارة لهذا الشهر.',
      noUsage: 'لم تُدخل الاستهلاك بعد، فالمبلغ هو الشطر الثابت فقط.',
      source: 'المصدر: بيان وزارة الطاقة والمياه عن {month}',
    },
    verdict: {
      okTitle: 'فاتورتك مطابقة للتسعيرة',
      okBody: 'الفرق {diff} ل.ل ({pct}%)، وهو ضمن هامش التقريب.',
      okExact: 'المبلغ المطلوب يساوي التسعيرة الرسمية.',
      overTitle: 'المطلوب منك أكثر من التسعيرة',
      overBody: 'زيادة {pct}% عن التسعيرة الرسمية، أي حوالي {usd}$.',
      underTitle: 'فاتورتك أقل من التسعيرة',
      underBody: 'أقل بـ {pct}% من التسعيرة الرسمية، أي حوالي {usd}$.',
      effective: 'دفعت فعلياً {paid} ل.ل عن كل كيلوواط ساعة. السعر الرسمي {official} ل.ل.',
      chargedUsdNote: 'حوّلنا {usd}$ إلى {lbp} ل.ل على سعر {rate}.',
    },
    flat: {
      title: 'لا تعرف استهلاكك؟',
      body: 'المبلغ المطلوب يعادل استهلاك {kwh} ك.و.س بالتسعيرة الرسمية. إذا كان استهلاكك أقل من ذلك، فأنت تدفع أكثر من التسعيرة.',
      belowFixed: 'المبلغ المطلوب أقل من الشطر الثابت الرسمي لهذا الاشتراك.',
      meter: 'تركيب العدّاد إلزامي بقرار من وزارة الاقتصاد والتجارة. اطلب قراءة العدّاد على كل فاتورة.',
    },
    action: {
      save: 'احفظ في فواتيري',
      update: 'حدّث فاتورة {month}',
      saveNeedsUsage: 'أدخل الاستهلاك لتتمكّن من حفظ الفاتورة ومشاركتها.',
      whatsapp: 'شارك على واتساب',
      copy: 'انسخ النتيجة',
      operator: 'رسالة لصاحب المولّد',
    },
    operator: {
      title: 'رسالة جاهزة لصاحب المولّد',
      help: 'أرسلها كما هي، أو انسخها وعدّلها.',
      copy: 'انسخ الرسالة',
      send: 'أرسلها على واتساب',
    },
    toast: {
      saved: 'حُفظت فاتورة {month}.',
      updated: 'حُدّثت فاتورة {month}.',
      copied: 'تم النسخ.',
      copyFailed: 'تعذّر النسخ. حدّد النص وانسخه يدوياً.',
      deleted: 'حُذفت فاتورة {month}.',
    },
    disclaimer: 'أداة مستقلّة وغير رسمية. المرجع الأخير هو بيان وزارة الطاقة والمياه.',

    share: {
      title: 'فاتورة المولّد عن {month}',
      sub: 'اشتراك {amps} أمبير، استهلاك {kwh} ك.و.س',
      official: 'بحسب تسعيرة وزارة الطاقة: {total} ل.ل (حوالي {usd}$)',
      over: 'المطلوب مني: {charged} ل.ل، بزيادة {diff} ل.ل ({pct}%)',
      ok: 'المطلوب مني: {charged} ل.ل، مطابق للتسعيرة',
      under: 'المطلوب مني: {charged} ل.ل، أقل من التسعيرة بـ {diff} ل.ل',
      cta: 'احسب فاتورتك: {url}',
    },
    op: {
      hello: 'مرحباً،',
      intro: 'راجعت فاتورة المولّد عن شهر {month} بحسب تسعيرة وزارة الطاقة والمياه:',
      fixed: 'الشطر الثابت ({amps} أمبير): {fixed} ل.ل',
      energy: 'الاستهلاك: {kwh} ك.و.س × {rate} ل.ل = {energy} ل.ل',
      vat: 'ضريبة TVA: {vat} ل.ل',
      total: 'المجموع: {total} ل.ل',
      charged: 'الفاتورة التي وصلتني: {charged} ل.ل، أي بفارق {diff} ل.ل.',
      ask: 'هل يمكن توضيح الفرق؟ وشكراً.',
      askNoCharged: 'هل يمكن التأكّد من أن فاتورتي مطابقة لهذا الحساب؟ وشكراً.',
    },

    history: {
      title: 'فواتيري',
      lead: 'تبقى فواتيرك على هذا الجهاز فقط، ولا تُرسل إلى أي مكان.',
      emptyTitle: 'لا فواتير محفوظة بعد',
      emptyBody: 'احسب فاتورة هذا الشهر ثم اضغط «احفظ في فواتيري». بعدها تتابع ما تدفعه شهراً بعد شهر، وتُعبَّأ قراءة العدّاد السابقة تلقائياً.',
      emptyCta: 'احسب فاتورة',
      paid: 'دفعت',
      official: 'التسعيرة الرسمية',
      diff: 'الفرق',
      chartTitle: 'ما دفعته مقابل التسعيرة الرسمية ($)',
      legendPaid: 'دفعت',
      legendOfficial: 'الرسمي',
      yearly: 'معدّل ما تدفعه شهرياً {avg}$. على هذا المعدّل يكلّفك المولّد حوالي {year}$ في السنة.',
      showTable: 'عرض الأرقام في جدول',
      listTitle: 'الفواتير المحفوظة',
      noCharged: 'بدون مبلغ مدفوع',
      entryMeta: '{amps} أمبير · {kwh} ك.و.س',
      entryPaid: 'دفعت {amount} ل.ل',
      entryOfficial: 'الرسمي {amount} ل.ل',
      edit: 'تعديل',
      delete: 'حذف',
      confirmDelete: 'حذف فاتورة {month}؟',
      confirmYes: 'نعم، احذف',
      confirmNo: 'إلغاء',
      statusOk: 'مطابقة',
      statusOver: 'زيادة {diff} ل.ل',
      statusUnder: 'أقل بـ {diff} ل.ل',
    },

    tariffs: {
      title: 'التسعيرة الرسمية',
      lead: 'تصدرها وزارة الطاقة والمياه في آخر كل شهر، بحسب سعر المازوت.',
      chartTitle: 'سعر الكيلوواط ساعة في المدن (ل.ل)',
      latest: 'تسعيرة {month}',
      perKwhCity: 'ل.ل للكيلوواط ساعة في المدن',
      up: 'أعلى بـ {pct}% من {month}',
      down: 'أقل بـ {pct}% من {month}',
      same: 'لم تتغيّر عن {month}',
      tableTitle: 'كل الأشهر',
      colMonth: 'الشهر والمصدر',
      colCity: 'المدن',
      colExtended: 'السعر الأعلى',
      colDiesel: 'صفيحة المازوت',
      fixedTitle: 'الشطر الثابت الشهري',
      fixed5: '5 أمبير',
      fixed10: '10 أمبير',
      fixedExtra: 'كل 5 أمبير إضافية',
      updated: 'آخر تحديث للأرقام: {date}',
      ministry: 'جدول الأسعار على موقع وزارة الطاقة والمياه',
    },

    chart: { keys: 'استعمل السهمين الأيمن والأيسر لقراءة كل شهر.' },

    rights: {
      title: 'حقوقك',
      lead: 'ما تقوله التسعيرة الرسمية، بكلمات بسيطة.',
      calcTitle: 'كيف تُحسب الفاتورة',
      calcBody: 'الفاتورة الرسمية = الشطر الثابت بحسب قدرة الاشتراك + (الاستهلاك بالكيلوواط ساعة × سعر الكيلوواط ساعة لهذا الشهر).',
      calcExample: 'مثال عن {month}: اشتراك 10 أمبير واستهلاك 100 ك.و.س في مدينة:',
      noAddTitle: 'ما لا يجوز إضافته على التسعيرة',
      noAddIntro: 'بحسب بيان الوزارة، لا يجوز إدخال الإضافات التالية:',
      noAdd1: 'ضريبة على القيمة المضافة غير مبرَّرة قانوناً بتسجيل رسمي في مديرية الـTVA في وزارة المالية.',
      noAdd2: 'رسوم أو مبالغ إضافية تحت أي ذريعة، مثل كلفة صيانة المولّد أو الشبكات.',
      noAdd3: 'رسوم إضافية على من يستخدمون الطاقة الشمسية إلى جانب المولّد.',
      meterTitle: 'العدّاد إلزامي',
      meterBody: 'تدعو وزارة الطاقة أصحاب المولّدات إلى الالتزام بقرار وزارة الاقتصاد والتجارة القاضي بإلزامية تركيب العدّادات. التسعيرة الرسمية كلّها مبنيّة على قراءة العدّاد.',
      billTitle: 'الفاتورة المفصّلة من حقّك',
      billBody: 'في جولاتها الرقابية على المولّدات في تشرين الأول 2026، سجّلت وزارة الاقتصاد والتجارة بين المخالفات: عدم تسليم المشتركين فواتير أو إيصالات بالمبالغ المدفوعة، وإصدار فواتير بالدولار أو غير مفصّلة، وتقاضي رسوم ثابتة مخالفة.',
      billSource: 'المصدر: {name}، {date}',
      complainTitle: 'أين تشتكي',
      complainBody: 'مراقبة تطبيق التسعيرة من مسؤولية وزارة الاقتصاد والتجارة (مديرية حماية المستهلك)، بمواكبة من وزارة الداخلية والبلديات والقضاء المختص. لتقديم شكوى:',
      complainHotline: 'اتصل بالخط الساخن لمديرية حماية المستهلك:',
      complainPlatform: 'قدّم شكوى على منصة حماية المستهلك الإلكترونية',
      complainApp: 'أو استخدم تطبيق {app} على هاتفك.',
      complainTip: 'أرفق صورة الفاتورة وصورة العدّاد: الشكوى الموثّقة أسهل للمتابعة.',
      complainSource: 'المصدر: موقع وزارة الاقتصاد والتجارة',
      tipsTitle: 'نصائح عملية',
      tip1: 'صوّر عدّادك في آخر يوم من كل شهر.',
      tip2: 'اطلب فاتورة تذكر القراءة السابقة والحالية وسعر الكيلوواط ساعة.',
      tip3: 'احفظ فواتيرك هنا لتكون جاهزة إذا احتجت أن تراجع أو تشتكي.',
      aboutTitle: 'عن عدّادي',
      aboutBody: 'عدّادي أداة مستقلّة، لا تتبع أي وزارة أو صاحب مولّد. الأرقام مأخوذة من بيانات وزارة الطاقة والمياه كما نشرتها المصادر المذكورة في صفحة التسعيرة. إذا وجدت فرقاً، فالمرجع هو بيان الوزارة.',
      aboutLocal: 'بعض البلديات تصدر تسعيرة محلية خاصة بها. عدّادي يعتمد تسعيرة وزارة الطاقة والمياه.',
      privacy: 'لا حساب ولا تسجيل. ما تُدخله يبقى على جهازك.',
      source: 'المصدر: بيان وزارة الطاقة والمياه عن {month}، على موقع الوزارة',
    },
  },

  en: {
    docTitle: 'Addadi | Generator bill check for Lebanon',
    brand: 'Addadi',
    brandSub: 'Generator bill check',
    switchLang: 'عربي',
    switchLangLabel: 'التبديل إلى العربية',
    navLabel: 'App sections',
    loading: 'Loading the tariff…',
    loadErrorTitle: 'Could not load the tariff',
    loadErrorBody: 'Check your internet connection, then try again.',
    retry: 'Try again',
    nav: { check: 'Check', history: 'My bills', tariffs: 'Tariffs', rights: 'Your rights' },
    unit: { lbp: 'LBP', kwh: 'kWh', amp: 'A' },

    check: {
      title: 'What should your generator bill be?',
      lead: 'Enter your subscription and consumption. We work out the amount from the tariff the Ministry of Energy and Water publishes every month.',
    },
    plate: {
      label: 'By the official tariff',
      fixedOnly: 'Fixed fee only. Enter your consumption for the full bill.',
      summary: 'About ${usd} · {amps} A · {kwh} kWh',
      spoken: 'Amount by the official tariff for {month}: {total} Lebanese pounds',
    },
    field: {
      month: 'Billing month',
      monthHelp: '{month} tariff: {rate} LBP per kWh in cities.',
      stale: 'The latest tariff here is {month}. A newer one may have been published:',
      staleLink: 'price table on the ministry website',
      area: 'Area',
      amps: 'Subscription size',
      usage: 'Consumption',
      vat: 'The bill includes VAT ({pct}%)',
      charged: 'Amount you were charged',
    },
    area: {
      cityNote: 'Standard rate',
      extendedNote: 'Higher rate (+10%)',
      help: 'The two areas are worded as in the ministry statement for {month}.',
      network: {
        city: 'City',
        extended: 'High village or long network',
        extendedDetail: 'A village above 700 m of altitude, or a city where the distribution network extends more than 300 m',
      },
      density: {
        city: 'City or dense area',
        cityDetail: 'Or anywhere below 700 m of altitude',
        extended: 'Village or scattered area',
        extendedDetail: 'Or anywhere above 700 m of altitude',
      },
    },
    amps: { more: 'More', option: '{n} A', moreLabel: 'Sizes above 20 A' },
    usage: {
      modeLabel: 'How to enter consumption',
      modeKwh: 'I know the kWh',
      modeReadings: 'I have the readings',
      kwh: 'kWh used this month',
      prev: 'Previous reading',
      curr: 'Current reading',
      fromReadings: 'Consumption: {kwh} kWh',
      errOrder: 'The current reading must be higher than the previous one.',
      prevFilled: 'Previous reading filled in from your saved {month} bill.',
    },
    vat: { help: 'The operator may add VAT only if officially registered with the VAT directorate at the Ministry of Finance.' },
    charged: {
      optional: 'optional',
      help: 'Enter the bill total as you received it, and we compare it with the tariff.',
      usdHelp: 'We convert the amount to pounds at {rate} LBP to the dollar, the average rate the ministry used for this month.',
      currency: 'Currency of the amount',
      lbp: 'LBP',
      usd: '$',
    },
    receipt: {
      title: 'How it adds up',
      fixed: 'Fixed fee ({amps} A)',
      energy: 'Consumption',
      energyDetail: '{kwh} kWh × {rate}',
      vat: 'VAT ({pct}%)',
      total: 'Official total',
      usdNote: 'About ${usd} at {rate} LBP to the dollar, the average rate the ministry used for this month.',
      noUsage: 'No consumption entered yet, so this is the fixed fee only.',
      source: 'Source: Ministry of Energy and Water statement for {month}',
    },
    verdict: {
      okTitle: 'Your bill matches the tariff',
      okBody: 'The difference is {diff} LBP ({pct}%), within rounding.',
      okExact: 'The amount charged equals the official tariff.',
      overTitle: 'You were charged more than the tariff',
      overBody: '{pct}% above the official tariff, about ${usd}.',
      underTitle: 'Your bill is below the tariff',
      underBody: '{pct}% below the official tariff, about ${usd}.',
      effective: 'You effectively paid {paid} LBP per kWh. The official price is {official} LBP.',
      chargedUsdNote: 'We converted ${usd} to {lbp} LBP at {rate}.',
    },
    flat: {
      title: 'Not sure how much you used?',
      body: 'The amount you were charged pays for {kwh} kWh at the official tariff. If you used less than that, you are paying more than the tariff.',
      belowFixed: 'The amount charged is below the official fixed fee for this subscription.',
      meter: 'Meters are mandatory under a Ministry of Economy and Trade decision. Ask for the meter reading on every bill.',
    },
    action: {
      save: 'Save to my bills',
      update: 'Update {month} bill',
      saveNeedsUsage: 'Enter your consumption to save and share this bill.',
      whatsapp: 'Share on WhatsApp',
      copy: 'Copy result',
      operator: 'Message for the operator',
    },
    operator: {
      title: 'Ready-made message for the operator',
      help: 'Send it as it is, or copy it and edit it.',
      copy: 'Copy message',
      send: 'Send on WhatsApp',
    },
    toast: {
      saved: '{month} bill saved.',
      updated: '{month} bill updated.',
      copied: 'Copied.',
      copyFailed: 'Could not copy. Select the text and copy it by hand.',
      deleted: '{month} bill deleted.',
    },
    disclaimer: 'Independent, unofficial tool. The Ministry of Energy and Water statement is the final reference.',

    share: {
      title: 'Generator bill for {month}',
      sub: '{amps} A subscription, {kwh} kWh used',
      official: 'Official tariff (Ministry of Energy): {total} LBP (about ${usd})',
      over: 'I was charged {charged} LBP: {diff} LBP too much ({pct}%)',
      ok: 'I was charged {charged} LBP, which matches the tariff',
      under: 'I was charged {charged} LBP: {diff} LBP below the tariff',
      cta: 'Check your bill: {url}',
    },
    op: {
      hello: 'Hello,',
      intro: 'I checked my generator bill for {month} against the Ministry of Energy and Water tariff:',
      fixed: 'Fixed fee ({amps} A): {fixed} LBP',
      energy: 'Consumption: {kwh} kWh × {rate} LBP = {energy} LBP',
      vat: 'VAT: {vat} LBP',
      total: 'Total: {total} LBP',
      charged: 'The bill I received is {charged} LBP, a difference of {diff} LBP.',
      ask: 'Could you explain the difference? Thank you.',
      askNoCharged: 'Could you confirm that my bill matches this calculation? Thank you.',
    },

    history: {
      title: 'My bills',
      lead: 'Your bills stay on this device only. Nothing is sent anywhere.',
      emptyTitle: 'No saved bills yet',
      emptyBody: 'Check this month’s bill, then tap “Save to my bills”. You can then follow what you pay month after month, and the previous meter reading fills in automatically.',
      emptyCta: 'Check a bill',
      paid: 'You paid',
      official: 'Official tariff',
      diff: 'Difference',
      chartTitle: 'What you paid against the official tariff ($)',
      legendPaid: 'Paid',
      legendOfficial: 'Official',
      yearly: 'You pay ${avg} a month on average. At that pace the generator costs you about ${year} a year.',
      showTable: 'Show the numbers in a table',
      listTitle: 'Saved bills',
      noCharged: 'No amount entered',
      entryMeta: '{amps} A · {kwh} kWh',
      entryPaid: 'Paid {amount} LBP',
      entryOfficial: 'Official {amount} LBP',
      edit: 'Edit',
      delete: 'Delete',
      confirmDelete: 'Delete the {month} bill?',
      confirmYes: 'Yes, delete',
      confirmNo: 'Cancel',
      statusOk: 'Matches',
      statusOver: '{diff} LBP over',
      statusUnder: '{diff} LBP under',
    },

    tariffs: {
      title: 'Official tariff',
      lead: 'Published by the Ministry of Energy and Water at the end of each month, based on the price of diesel.',
      chartTitle: 'Price per kWh in cities (LBP)',
      latest: '{month} tariff',
      perKwhCity: 'LBP per kWh in cities',
      up: '{pct}% higher than {month}',
      down: '{pct}% lower than {month}',
      same: 'Unchanged from {month}',
      tableTitle: 'All months',
      colMonth: 'Month and source',
      colCity: 'Cities',
      colExtended: 'Higher rate',
      colDiesel: 'Diesel, 20 L',
      fixedTitle: 'Fixed monthly fee',
      fixed5: '5 A',
      fixed10: '10 A',
      fixedExtra: 'Each additional 5 A',
      updated: 'Figures last updated: {date}',
      ministry: 'Price table on the Ministry of Energy and Water website',
    },

    chart: { keys: 'Use the left and right arrow keys to read each month.' },

    rights: {
      title: 'Your rights',
      lead: 'What the official tariff says, in plain words.',
      calcTitle: 'How the bill is calculated',
      calcBody: 'Official bill = fixed fee for your subscription size + (kWh used × this month’s price per kWh).',
      calcExample: 'Example for {month}: a 10 A subscription using 100 kWh in a city:',
      noAddTitle: 'What may not be added to the tariff',
      noAddIntro: 'According to the ministry statement, these may not be added:',
      noAdd1: 'VAT that is not legally justified by an official registration with the VAT directorate at the Ministry of Finance.',
      noAdd2: 'Extra fees or amounts under any pretext, such as generator or network maintenance.',
      noAdd3: 'Extra fees for households that use solar panels alongside the generator.',
      meterTitle: 'A meter is mandatory',
      meterBody: 'The Ministry of Energy calls on generator owners to comply with the Ministry of Economy and Trade decision that makes meters mandatory. The whole official tariff is built on the meter reading.',
      billTitle: 'You are entitled to an itemised bill',
      billBody: 'During its inspection rounds on generators in October 2026, the Ministry of Economy and Trade recorded these among the violations: not giving subscribers invoices or receipts for the amounts paid, issuing invoices in dollars or without itemisation, and charging unlawful fixed fees.',
      billSource: 'Source: {name}, {date}',
      complainTitle: 'Where to complain',
      complainBody: 'Enforcing the tariff is the job of the Ministry of Economy and Trade (Consumer Protection Directorate), with the Ministry of Interior and Municipalities and the courts. To file a complaint:',
      complainHotline: 'Call the Consumer Protection Directorate hotline:',
      complainPlatform: 'File a complaint on the online consumer protection platform',
      complainApp: 'Or use the {app} app on your phone.',
      complainTip: 'Attach a photo of the bill and of the meter: a documented complaint is easier to follow up.',
      complainSource: 'Source: Ministry of Economy and Trade website',
      tipsTitle: 'Practical tips',
      tip1: 'Photograph your meter on the last day of every month.',
      tip2: 'Ask for a bill that states the previous reading, the current reading and the price per kWh.',
      tip3: 'Save your bills here so they are ready if you need to query or complain.',
      aboutTitle: 'About Addadi',
      aboutBody: 'Addadi is an independent tool. It is not affiliated with any ministry or generator owner. The figures come from Ministry of Energy and Water statements, as published by the sources listed on the Tariffs page. If you spot a difference, the ministry statement is the reference.',
      aboutLocal: 'Some municipalities issue their own local price list. Addadi uses the Ministry of Energy and Water tariff.',
      privacy: 'No account, no sign-up. What you enter stays on your device.',
      source: 'Source: Ministry of Energy and Water statement for {month}, on the ministry website',
    },
  },
};

function lookup(lang, path) {
  let node = STRINGS[lang];
  for (const part of path.split('.')) {
    if (node == null) return undefined;
    node = node[part];
  }
  return node;
}

/** Returns t(key, vars): the string for `key`, with {name} placeholders filled in. */
export function createTranslator(lang) {
  return function t(key, vars) {
    const template = lookup(lang, key);
    if (typeof template !== 'string') return key;
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
  };
}

/** Every key path in one language, for the test that keeps both languages in step. */
export function keyPaths(lang) {
  const out = [];
  (function walk(node, prefix) {
    for (const [key, value] of Object.entries(node)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (typeof value === 'string') out.push(path);
      else walk(value, path);
    }
  })(STRINGS[lang], '');
  return out.sort();
}

/** The placeholders used by one string, for the same test. */
export function placeholders(lang, key) {
  const template = lookup(lang, key) || '';
  return (template.match(/\{(\w+)\}/g) || []).sort();
}
