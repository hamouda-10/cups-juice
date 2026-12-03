export interface FlavourSpec {
  id: string;
  index: number;
  enName: string;
  arName: string;
  liquid: string;
  cap: string;
  ink: string;
  fruitEn: string;
  fruitAr: string;
  priceEgp: number;
  calories: number;
  juicePercent: number;
  tagline: string;
  notes: string;
}

export interface ShopProduct {
  id: string;
  category: 'signature' | 'egyptian' | 'packs';
  arName: string;
  enSubtitle: string;
  description: string;
  liquid: string;
  cap: string;
  ink: string;
  priceEgp: number;
  originalPriceEgp?: number;
  volumeLabel: string;
  calories?: number;
  badgeText?: string;
  isPack?: boolean;
  packCount?: number;
  flavourIndex?: number;
  packColors?: string[];
}

export interface PackOption {
  id: 'single' | 'pack6' | 'pack12';
  label: string;
  multiplier: number;
  discount: number;
  sublabel: string;
}

export interface GovernorateOption {
  id: string;
  name: string;
  shippingEgp: number;
  eta: string;
}

export type PaymentMethodId = 'vodafone_cash' | 'instapay' | 'fawry' | 'card' | 'cod';

export interface PaymentMethodInfo {
  id: PaymentMethodId;
  title: string;
  subtitle: string;
  badge: string;
  feeEgp: number;
}

export const LABEL_SHEET_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261120_070622_93733524-ae88-4030-bcf5-052bfac8f786.png&w=2048&q=90';

export const INSTANCE_TILTS: number[] = [
  0.10, -0.15, 0.07, -0.09, 0.14, -0.06, 0.12, -0.13,
  0.08, -0.11, 0.15, -0.07, 0.09, -0.14, 0.06, -0.10,
];

export const FLAVOURS: FlavourSpec[] = [
  {
    id: 'peach-fizz',
    index: 0,
    enName: 'PEACH FIZZ',
    arName: 'خوخ فوار',
    liquid: '#F27A3C',
    cap: '#E25B45',
    ink: '#E8673E',
    fruitEn: 'peach',
    fruitAr: 'خوخ',
    priceEgp: 45,
    calories: 92,
    juicePercent: 18,
    tagline: 'خوخ صيفي ناضج مع فوران ناعم ومنعش',
    notes: 'عصير خوخ طبيعي ١٨٪ بدون سكر مضاف أو مواد حافظة',
  },
  {
    id: 'apricot-fizz',
    index: 1,
    enName: 'APRICOT FIZZ',
    arName: 'مشمش فوار',
    liquid: '#F39A2E',
    cap: '#E58A2A',
    ink: '#E8942F',
    fruitEn: 'apricot',
    fruitAr: 'مشمش',
    priceEgp: 45,
    calories: 90,
    juicePercent: 18,
    tagline: 'مشمش ذهبي دافئ بنعومة مخملية',
    notes: 'عصير مشمش طبيعي معصور على البارد بفقاعات لطيفة',
  },
  {
    id: 'rose-fizz',
    index: 2,
    enName: 'ROSE FIZZ',
    arName: 'ورد فوار',
    liquid: '#EC6E8F',
    cap: '#D9567A',
    ink: '#D9567A',
    fruitEn: 'rose petal',
    fruitAr: 'بتلات الورد',
    priceEgp: 48,
    calories: 86,
    juicePercent: 18,
    tagline: 'بتلات ورد عطرة ممزوجة برذاذ فوار رقيق',
    notes: 'خلاصة بتلات الورد الطبيعي مع لمسة فاكهة صيفية ناعمة',
  },
  {
    id: 'blood-orange',
    index: 3,
    enName: 'BLOOD ORANGE',
    arName: 'برتقال دموي',
    liquid: '#D63A2C',
    cap: '#C7332B',
    ink: '#C7332B',
    fruitEn: 'blood orange',
    fruitAr: 'برتقال دموي',
    priceEgp: 45,
    calories: 94,
    juicePercent: 18,
    tagline: 'حموضة متوازنة ولون ياقوتي آسر',
    notes: 'عصير برتقال دموي غني بفيتامين سي ونكهة حمضيات عميقة',
  },
  {
    id: 'mango-fizz',
    index: 4,
    enName: 'MANGO FIZZ',
    arName: 'مانجو فوار',
    liquid: '#F4AA2C',
    cap: '#E39A22',
    ink: '#E7A229',
    fruitEn: 'mango',
    fruitAr: 'مانجو',
    priceEgp: 48,
    calories: 96,
    juicePercent: 18,
    tagline: 'مانجو استوائية غنية بانتعاش الصيف المصري',
    notes: 'عصير مانجو ناضج طبيعي مع مياه فوارة خفيفة',
  },
  {
    id: 'raspberry',
    index: 5,
    enName: 'RASPBERRY',
    arName: 'توت العليق',
    liquid: '#D6436A',
    cap: '#C93A5C',
    ink: '#C93A5C',
    fruitEn: 'raspberry',
    fruitAr: 'توت العليق',
    priceEgp: 48,
    calories: 88,
    juicePercent: 18,
    tagline: 'توت بري منعش بمذاق حامض وحلو متوازن',
    notes: 'توت عليق طبيعي مهروس بلطف مع فوران ناعم',
  },
  {
    id: 'guava-fizz',
    index: 6,
    enName: 'GUAVA FIZZ',
    arName: 'جوافة فوار',
    liquid: '#EF7464',
    cap: '#E2665E',
    ink: '#E2665E',
    fruitEn: 'guava',
    fruitAr: 'جوافة',
    priceEgp: 45,
    calories: 91,
    juicePercent: 18,
    tagline: 'جوافة وردية عطرية بلمسة استوائية مشرقة',
    notes: 'عصير جوافة وردية طبيعية ١٨٪ بدون ألوان صناعية',
  },
  {
    id: 'nectarine',
    index: 7,
    enName: 'NECTARINE',
    arName: 'نكتارين فوار',
    liquid: '#EA5A30',
    cap: '#D9502F',
    ink: '#D9502F',
    fruitEn: 'nectarine',
    fruitAr: 'نكتارين',
    priceEgp: 45,
    calories: 90,
    juicePercent: 18,
    tagline: 'نكتارين مشمس بنكهة واضحة ونقية',
    notes: 'عصير نكتارين طبيعي طازج بفقاعات دقيقة ومنعشة',
  },
];

export const STORY_STEPS = [
  {
    index: 0,
    tag: '٠١ — الفاكهة',
    title: 'فاكهة طبيعية',
    body: 'مصنوعة من عصير فاكهة طبيعي حقيقي مع رشة من المياه الفوارة النقية. طعم مشرق ومنعش ولذيذ بطبيعته.',
  },
  {
    index: 1,
    tag: '٠٢ — الفقاعات',
    title: 'فوران ناعم',
    body: 'فقاعات دقيقة غير قاسية أبداً. فوران لطيف يبرز جمال نكهة الفاكهة بدلاً من إخفائها تحت الغاز القوي.',
  },
  {
    index: 2,
    tag: '٠٣ — السكر',
    title: 'بدون سكر مضاف',
    body: 'محلّاة فقط بالفاكهة الناضجة، بسكر أقل بنسبة ٤٠٪ من الصودا التقليدية وخالية تماماً من أي إضافات صناعية.',
  },
];

export const PACK_OPTIONS: PackOption[] = [
  { id: 'single', label: 'زجاجة واحدة', multiplier: 1, discount: 0, sublabel: '٣٣٠ مل' },
  { id: 'pack6', label: 'عبوة ٦ زجاجات', multiplier: 6, discount: 0.1, sublabel: 'وفر ١٠٪' },
  { id: 'pack12', label: 'كرتونة ١٢ زجاجة', multiplier: 12, discount: 0.18, sublabel: 'وفر ١٨٪' },
];

export const SHOP_PRODUCTS: ShopProduct[] = [
  ...FLAVOURS.map((f) => ({
    id: f.id,
    category: 'signature' as const,
    arName: f.arName,
    enSubtitle: f.enName,
    description: f.tagline,
    liquid: f.liquid,
    cap: f.cap,
    ink: f.ink,
    priceEgp: f.priceEgp,
    volumeLabel: '٣٣٠ مل · زجاج فاخر',
    calories: f.calories,
    flavourIndex: f.index,
  })),
  {
    id: 'pomegranate-fizz',
    category: 'egyptian',
    arName: 'رمان أسيوطي فوار',
    enSubtitle: 'POMEGRANATE FIZZ',
    description: 'رمان مصري طبيعي غني بمضادات الأكسدة مع فوران ناعم يروي العطش',
    liquid: '#B8293D',
    cap: '#991E30',
    ink: '#991E30',
    priceEgp: 48,
    volumeLabel: '٣٣٠ مل · إصدار مصري خاص',
    calories: 89,
    badgeText: 'إصدار محدود',
  },
  {
    id: 'lemon-mint-fizz',
    category: 'egyptian',
    arName: 'ليمون بالنعناع الفوار',
    enSubtitle: 'LEMON MINT FIZZ',
    description: 'ليمون بلدي معصور طازجاً مع أوراق نعناع أخضر منعش لانتعاش فوري',
    liquid: '#7DB838',
    cap: '#5E9622',
    ink: '#5E9622',
    priceEgp: 42,
    volumeLabel: '٣٣٠ مل · إصدار مصري خاص',
    calories: 78,
    badgeText: 'الأكثر طلباً',
  },
  {
    id: 'hibiscus-fizz',
    category: 'egyptian',
    arName: 'كركديه أسواني فوار',
    enSubtitle: 'ASWAN HIBISCUS',
    description: 'منقوع زهور الكركديه الأسواني الفاخر مع فقاعات ناعمة ولمسة رمان',
    liquid: '#9E1B32',
    cap: '#7F1226',
    ink: '#7F1226',
    priceEgp: 46,
    volumeLabel: '٣٣٠ مل · إصدار مصري خاص',
    calories: 82,
    badgeText: 'تراثي عصري',
  },
  {
    id: 'strawberry-basil',
    category: 'egyptian',
    arName: 'فراولة بالريحان',
    enSubtitle: 'STRAWBERRY BASIL',
    description: 'فراولة الإسماعيلية الحلوة مع لمسة عطرية رقيقة من الريحان الطازج',
    liquid: '#E03A4F',
    cap: '#C42B3E',
    ink: '#C42B3E',
    priceEgp: 48,
    volumeLabel: '٣٣٠ مل · إصدار مصري خاص',
    calories: 88,
  },
  {
    id: 'pack-taster-6',
    category: 'packs',
    arName: 'عبوة التذوق السداسية',
    enSubtitle: 'TASTER 6-PACK',
    description: '٦ زجاجات مختارة: خوخ، مانجو، برتقال دموي، جوافة، ورد، وتوت العليق',
    liquid: '#F27A3C',
    cap: '#E25B45',
    ink: '#E25B45',
    priceEgp: 235,
    originalPriceEgp: 276,
    volumeLabel: '٦ × ٣٣٠ مل · توفير ٤١ ج.م',
    isPack: true,
    packCount: 6,
    badgeText: 'وفر ١٥٪',
    packColors: ['#F27A3C', '#F4AA2C', '#D63A2C', '#EF7464', '#EC6E8F', '#D6436A'],
  },
  {
    id: 'pack-signature-8',
    category: 'packs',
    arName: 'صندوق النكهات الثماني الكامل',
    enSubtitle: 'COMPLETE 8-FLAVOUR BOX',
    description: 'تشكيلة صن فيز الكاملة — جميع النكهات الثماني الأصلية في علبة هدايا أنيقة',
    liquid: '#E25B45',
    cap: '#C7332B',
    ink: '#C7332B',
    priceEgp: 320,
    originalPriceEgp: 369,
    volumeLabel: '٨ × ٣٣٠ مل · علبة فاخرة',
    isPack: true,
    packCount: 8,
    badgeText: 'اختيار المحبين',
    packColors: ['#F27A3C', '#F39A2E', '#EC6E8F', '#D63A2C', '#F4AA2C', '#D6436A'],
  },
  {
    id: 'pack-summer-12',
    category: 'packs',
    arName: 'كرتونة انتعاش الصيف',
    enSubtitle: 'SUMMER 12-PACK',
    description: '١٢ زجاجة متنوعة تجمع بين النكهات الأساسية والليمون بالنعناع والرمان',
    liquid: '#F4AA2C',
    cap: '#E39A22',
    ink: '#E39A22',
    priceEgp: 440,
    originalPriceEgp: 540,
    volumeLabel: '١٢ × ٣٣٠ مل · توفير ١٠٠ ج.م',
    isPack: true,
    packCount: 12,
    badgeText: 'وفر ١٩٪',
    packColors: ['#F4AA2C', '#7DB838', '#B8293D', '#F27A3C', '#EC6E8F', '#EA5A30'],
  },
  {
    id: 'pack-family-24',
    category: 'packs',
    arName: 'باقة العائلة والجمعات',
    enSubtitle: 'FAMILY 24-PACK',
    description: '٢٤ زجاجة باردة مثالية للجمعات العائلية والمناسبات مع شحن مجاني فوري',
    liquid: '#D63A2C',
    cap: '#C7332B',
    ink: '#C7332B',
    priceEgp: 820,
    originalPriceEgp: 1080,
    volumeLabel: '٢٤ × ٣٣٠ مل · شحن مجاني',
    isPack: true,
    packCount: 24,
    badgeText: 'أفضل قيمة',
    packColors: ['#D63A2C', '#F27A3C', '#F4AA2C', '#7DB838', '#9E1B32', '#D6436A'],
  },
];

export const GOVERNORATES: GovernorateOption[] = [
  { id: 'cairo', name: 'القاهرة الكبرى', shippingEgp: 50, eta: 'خلال ٢٤ ساعة' },
  { id: 'giza', name: 'الجيزة وأكتوبر والشيخ زايد', shippingEgp: 50, eta: 'خلال ٢٤ ساعة' },
  { id: 'alex', name: 'الإسكندرية', shippingEgp: 65, eta: '١ - ٢ يوم عمل' },
  { id: 'delta', name: 'مدن الدلتا والقناة', shippingEgp: 75, eta: '٢ - ٣ أيام عمل' },
  { id: 'north-coast', name: 'الساحل الشمالي والعلمين', shippingEgp: 85, eta: '٢ يوم عمل' },
  { id: 'upper', name: 'الصعيد والبحر الأحمر', shippingEgp: 95, eta: '٣ - ٤ أيام عمل' },
];

export const PAYMENT_METHODS: PaymentMethodInfo[] = [
  {
    id: 'vodafone_cash',
    title: 'فودافون كاش / محافظ إلكترونية',
    subtitle: 'فودافون كاش، أورنج كاش، اتصالات كاش أو WE Pay',
    badge: 'فوري ومجاني',
    feeEgp: 0,
  },
  {
    id: 'instapay',
    title: 'إنستاباي (InstaPay)',
    subtitle: 'تحويل لحظي مباشر عبر عنوان الدفع sunfizz@instapay',
    badge: 'الأسرع في مصر',
    feeEgp: 0,
  },
  {
    id: 'fawry',
    title: 'فوري (Fawry Pay)',
    subtitle: 'ادفع برقم مرجعي في أي منفذ فوري أو تطبيق ماي فوري',
    badge: 'أكثر من ٣٠٠ ألف منفذ',
    feeEgp: 0,
  },
  {
    id: 'card',
    title: 'بطاقة بنكية (فيزا / ماستركارد / ميزة)',
    subtitle: 'دفع آمن ومشفر يدعم جميع البنوك المصرية وبطاقات ميزة',
    badge: 'آمن ومشفر',
    feeEgp: 0,
  },
  {
    id: 'cod',
    title: 'الدفع عند الاستلام (كاش)',
    subtitle: 'ادفع نقداً للمندوب عند استلام طلبك والتأكد منه',
    badge: '+١٥ ج.م رسوم تحصيل',
    feeEgp: 15,
  },
];

export const FREE_SHIPPING_THRESHOLD = 500;

export function formatEgp(amount: number): string {
  return `${Math.round(amount).toLocaleString('ar-EG')} ج.م`;
}

export function computePackPrice(basePrice: number, pack: PackOption): number {
  return Math.round(basePrice * pack.multiplier * (1 - pack.discount));
}
