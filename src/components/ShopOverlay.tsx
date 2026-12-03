import React, { useMemo, useState } from 'react';
import { Check, Plus, ShoppingBag, Sparkles, X } from 'lucide-react';
import {
  PACK_OPTIONS,
  PackOption,
  SHOP_PRODUCTS,
  ShopProduct,
  computePackPrice,
  formatEgp,
} from '../data/products';

export interface CartItem {
  key: string;
  productId: string;
  arName: string;
  packLabel: string;
  unitPriceEgp: number;
  quantity: number;
  liquid: string;
  cap: string;
  isPack?: boolean;
}

interface ShopOverlayProps {
  open: boolean;
  onClose: () => void;
  onAddToCart: (item: Omit<CartItem, 'quantity'>) => void;
  onOpenCart: () => void;
  onPreviewIn3D: (flavourIndex: number) => void;
  cartCount: number;
}

function BottleIllustration({
  liquid,
  cap,
  ink,
  label,
  compact = false,
}: {
  liquid: string;
  cap: string;
  ink: string;
  label: string;
  compact?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 120 260"
      className={compact ? 'h-32 w-auto drop-shadow-md' : 'h-48 w-auto drop-shadow-lg'}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`liq-${liquid.replace('#', '')}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={liquid} stopOpacity="0.92" />
          <stop offset="32%" stopColor={liquid} stopOpacity="1" />
          <stop offset="68%" stopColor={liquid} stopOpacity="0.88" />
          <stop offset="100%" stopColor="#3B120C" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id="glass-sheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.35" />
          <stop offset="18%" stopColor="#FFFFFF" stopOpacity="0.72" />
          <stop offset="30%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="76%" stopColor="#FFFFFF" stopOpacity="0.04" />
          <stop offset="88%" stopColor="#FFFFFF" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.18" />
        </linearGradient>
      </defs>

      {/* Crown cap */}
      <rect x="44" y="8" width="32" height="12" rx="4" fill={cap} />
      <path d="M43 18 L77 18 L79 24 L41 24 Z" fill={cap} opacity="0.9" />

      {/* Outer glass silhouette */}
      <path
        d="M46 24 L74 24 C74 52 80 76 92 98 C98 109 100 122 100 138 L100 232 C100 245 92 252 78 252 L42 252 C28 252 20 245 20 232 L20 138 C20 122 22 109 28 98 C40 76 46 52 46 24 Z"
        fill="#FFFFFF"
        fillOpacity="0.22"
        stroke="rgba(74,30,23,0.16)"
        strokeWidth="1.5"
      />

      {/* Rich fruit liquid */}
      <path
        d="M49 38 L71 38 C72 60 78 80 89 101 C94 111 96 123 96 138 L96 230 C96 240 89 246 77 246 L43 246 C31 246 24 240 24 230 L24 138 C24 123 26 111 31 101 C42 80 48 60 49 38 Z"
        fill={`url(#liq-${liquid.replace('#', '')})`}
      />

      {/* Vertical glass specular streaks */}
      <path
        d="M46 24 L74 24 C74 52 80 76 92 98 C98 109 100 122 100 138 L100 232 C100 245 92 252 78 252 L42 252 C28 252 20 245 20 232 L20 138 C20 122 22 109 28 98 C40 76 46 52 46 24 Z"
        fill="url(#glass-sheen)"
      />

      {/* Tilted cream brush ribbon label */}
      <g transform="rotate(-4 60 165)">
        <rect x="22" y="138" width="76" height="52" rx="5" fill="#FFF3EC" />
        <text
          x="60"
          y="163"
          textAnchor="middle"
          fill={ink}
          fontFamily="'Aref Ruqaa', serif"
          fontWeight="700"
          fontSize="21"
        >
          صن فيز
        </text>
        <text
          x="60"
          y="181"
          textAnchor="middle"
          fill="#4A1E17"
          fontFamily="'Cairo', sans-serif"
          fontWeight="700"
          fontSize="9.5"
        >
          {label.slice(0, 14)}
        </text>
      </g>
    </svg>
  );
}

function PackIllustration({ colors }: { colors: string[] }) {
  const shown = colors.slice(0, 4);
  return (
    <div className="flex items-end justify-center -space-x-6 space-x-reverse h-48 py-2">
      {shown.map((col, idx) => (
        <div
          key={idx}
          style={{
            transform: `translateY(${idx % 2 === 0 ? '4px' : '-4px'}) rotate(${(idx - 1.5) * 3}deg)`,
          }}
        >
          <BottleIllustration liquid={col} cap={col} ink={col} label="صن فيز" compact />
        </div>
      ))}
    </div>
  );
}

export const ShopOverlay: React.FC<ShopOverlayProps> = ({
  open,
  onClose,
  onAddToCart,
  onOpenCart,
  onPreviewIn3D,
  cartCount,
}) => {
  const [category, setCategory] = useState<'all' | 'signature' | 'egyptian' | 'packs'>('all');
  const [selectedPacks, setSelectedPacks] = useState<Record<string, PackOption['id']>>({});
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (category === 'all') return SHOP_PRODUCTS;
    return SHOP_PRODUCTS.filter((p) => p.category === category);
  }, [category]);

  if (!open) return null;

  const getPackForProduct = (productId: string): PackOption => {
    const id = selectedPacks[productId] || 'single';
    return PACK_OPTIONS.find((p) => p.id === id) || PACK_OPTIONS[0];
  };

  const handleAdd = (product: ShopProduct) => {
    if (product.isPack) {
      onAddToCart({
        key: product.id,
        productId: product.id,
        arName: product.arName,
        packLabel: product.volumeLabel,
        unitPriceEgp: product.priceEgp,
        liquid: product.liquid,
        cap: product.cap,
        isPack: true,
      });
    } else {
      const pack = getPackForProduct(product.id);
      const price = computePackPrice(product.priceEgp, pack);
      onAddToCart({
        key: `${product.id}-${pack.id}`,
        productId: product.id,
        arName: product.arName,
        packLabel: pack.label,
        unitPriceEgp: price,
        liquid: product.liquid,
        cap: product.cap,
      });
    }

    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1100);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#250A06]/82 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="متجر صن فيز"
    >
      <div className="relative flex h-full max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl bg-[#FFF3EC] text-[#4A1E17] shadow-2xl border border-[#4A1E17]/12">
        {/* Top Store Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#4A1E17]/10 px-6 py-5 sm:px-8">
          <div>
            <h2 className="font-ruqaa text-3xl sm:text-4xl font-bold text-[#4A1E17] leading-tight">
              متجر صن فيز
            </h2>
            <p className="mt-1 text-sm text-[#4A1E17]/75">
              نكهات فاكهة طبيعية ١٠٠٪ · توصيل مبرد لجميع محافظات مصر · شحن مجاني للطلبات فوق ٥٠٠ ج.م
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 rounded-full bg-[#4A1E17] px-5 py-2.5 text-sm font-bold text-[#FFF3EC] hover:bg-[#E25B45] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>السلة</span>
              <span className="tabular-nums">({cartCount})</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المتجر"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#4A1E17]/20 text-[#4A1E17] hover:bg-[#4A1E17]/8 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#4A1E17]/8 bg-[#FCD9C8]/45 px-6 py-3 sm:px-8">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            {[
              { id: 'all', label: 'جميع المنتجات (١٦)' },
              { id: 'signature', label: 'النكهات الأساسية (٨)' },
              { id: 'egyptian', label: 'إصدارات مصرية خاصة (٤)' },
              { id: 'packs', label: 'عبوات التوفير والكراتين (٤)' },
            ].map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(tab.id as typeof category)}
                  className={`rounded-xl px-4 py-2 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#4A1E17] text-[#FFF3EC]'
                      : 'text-[#4A1E17]/80 hover:bg-[#4A1E17]/8 hover:text-[#4A1E17]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="text-xs font-semibold text-[#4A1E17]/70">
            كود الخصم: <span className="font-extrabold text-[#E25B45]">SUN15</span> لخصم ١٥٪ على طلبك الأول
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto px-6 py-6 sm:px-8">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((product) => {
              const pack = getPackForProduct(product.id);
              const activePrice = product.isPack
                ? product.priceEgp
                : computePackPrice(product.priceEgp, pack);
              const originalTotal = product.isPack
                ? product.originalPriceEgp
                : pack.discount > 0
                ? product.priceEgp * pack.multiplier
                : undefined;
              const added = justAddedId === product.id;

              return (
                <article
                  key={product.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#4A1E17]/10 bg-[#FFF9F5] p-5 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    {/* Visual Stage */}
                    <div
                      className="relative flex items-center justify-center rounded-xl py-4 mb-4 overflow-hidden"
                      style={{
                        background: `radial-gradient(circle at 50% 62%, ${product.liquid}26 0%, #FCD9C855 68%, #FFF3EC 100%)`,
                      }}
                    >
                      {product.isPack && product.packColors ? (
                        <PackIllustration colors={product.packColors} />
                      ) : (
                        <BottleIllustration
                          liquid={product.liquid}
                          cap={product.cap}
                          ink={product.ink}
                          label={product.arName}
                        />
                      )}

                      {typeof product.flavourIndex === 'number' && (
                        <button
                          type="button"
                          onClick={() => {
                            onPreviewIn3D(product.flavourIndex!);
                            onClose();
                          }}
                          className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-lg bg-[#FFF3EC]/92 px-2.5 py-1.5 text-xs font-bold text-[#4A1E17] border border-[#4A1E17]/12 hover:bg-[#4A1E17] hover:text-[#FFF3EC] transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>معاينة 3D</span>
                        </button>
                      )}
                    </div>

                    {/* Clean Unboxed Metadata */}
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#4A1E17]/65 mb-1">
                      <span>{product.volumeLabel}</span>
                      {product.calories && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{product.calories} سعرة</span>
                        </>
                      )}
                      {product.badgeText && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#E25B45] font-bold">{product.badgeText}</span>
                        </>
                      )}
                    </div>

                    <h3 className="font-ruqaa text-2xl font-bold text-[#4A1E17]">
                      {product.arName}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#4A1E17]/78">
                      {product.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#4A1E17]/8">
                    {/* Pack size selector for single bottles */}
                    {!product.isPack && (
                      <div className="grid grid-cols-3 gap-1.5 mb-4">
                        {PACK_OPTIONS.map((opt) => {
                          const isSel = pack.id === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                setSelectedPacks((prev) => ({ ...prev, [product.id]: opt.id }))
                              }
                              className={`rounded-lg px-2 py-1.5 text-center transition-colors cursor-pointer border ${
                                isSel
                                  ? 'border-[#4A1E17] bg-[#4A1E17] text-[#FFF3EC]'
                                  : 'border-[#4A1E17]/12 bg-[#FFF3EC] text-[#4A1E17]/80 hover:border-[#4A1E17]/35'
                              }`}
                            >
                              <div className="text-xs font-bold leading-tight">{opt.label}</div>
                              <div
                                className={`text-[10px] mt-0.5 ${
                                  isSel ? 'text-[#FCD9C8]' : 'text-[#E25B45] font-semibold'
                                }`}
                              >
                                {opt.sublabel}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Price & Add CTA */}
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xl font-extrabold text-[#4A1E17] tabular-nums">
                          {formatEgp(activePrice)}
                        </div>
                        {originalTotal && (
                          <div className="text-xs text-[#4A1E17]/50 line-through tabular-nums">
                            {formatEgp(originalTotal)}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAdd(product)}
                        className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          added
                            ? 'bg-[#2E7D32] text-white'
                            : 'bg-[#E25B45] text-[#FFF3EC] hover:bg-[#4A1E17]'
                        }`}
                      >
                        {added ? (
                          <>
                            <Check className="w-4 h-4" />
                            <span>تمت الإضافة</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-4 h-4" />
                            <span>أضف للسلة</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Store Bottom Trust Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#4A1E17]/10 bg-[#FCD9C8]/35 px-6 py-3.5 text-xs font-semibold text-[#4A1E17]/80 sm:px-8">
          <span>الدفع المحلي المتاح: فودافون كاش · إنستاباي · فوري · فيزا وماستركارد وميزة · الدفع عند الاستلام</span>
          <span>ضمان التبريد وجودة الزجاج الأصلي</span>
        </div>
      </div>
    </div>
  );
};
