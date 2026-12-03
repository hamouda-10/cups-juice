import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Receipt,
  ShieldCheck,
  Smartphone,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  FREE_SHIPPING_THRESHOLD,
  GOVERNORATES,
  PAYMENT_METHODS,
  PaymentMethodId,
  formatEgp,
} from '../data/products';
import { CartItem } from './ShopOverlay';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onOpenShop: () => void;
}

interface CompletedOrder {
  orderNumber: string;
  customerName: string;
  phone: string;
  governorate: string;
  address: string;
  paymentMethod: PaymentMethodId;
  totalEgp: number;
  fawryCode?: string;
  walletNumber?: string;
  eta: string;
}

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOpenShop,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'success'>('cart');

  // Promo code
  const [promoInput, setPromoInput] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoError, setPromoError] = useState('');

  // Shipping & Payment form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [governorateId, setGovernorateId] = useState(GOVERNORATES[0].id);
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('instapay');
  const [walletPhone, setWalletPhone] = useState('');
  const [instapayHandle, setInstapayHandle] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [formError, setFormError] = useState('');
  const [completedOrder, setCompletedOrder] = useState<CompletedOrder | null>(null);

  const subtotal = useMemo(
    () => items.reduce((sum, it) => sum + it.unitPriceEgp * it.quantity, 0),
    [items]
  );

  const discount = promoApplied ? Math.round(subtotal * 0.15) : 0;
  const afterDiscount = Math.max(0, subtotal - discount);
  const gov = GOVERNORATES.find((g) => g.id === governorateId) || GOVERNORATES[0];
  const shippingFee = afterDiscount >= FREE_SHIPPING_THRESHOLD || afterDiscount === 0 ? 0 : gov.shippingEgp;
  const paymentInfo = PAYMENT_METHODS.find((m) => m.id === paymentMethod) || PAYMENT_METHODS[0];
  const paymentFee = afterDiscount > 0 ? paymentInfo.feeEgp : 0;
  const grandTotal = afterDiscount + shippingFee + paymentFee;

  const remainingForFreeShip = Math.max(0, FREE_SHIPPING_THRESHOLD - afterDiscount);
  const freeShipProgress = Math.min(100, (afterDiscount / FREE_SHIPPING_THRESHOLD) * 100);

  if (!open) return null;

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (code === 'SUN15' || code === 'SUNFIZZ') {
      setPromoApplied(true);
      setPromoError('');
    } else {
      setPromoApplied(false);
      setPromoError('كود غير صحيح — جرّب SUN15 لخصم ١٥٪');
    }
  };

  const handleConfirmOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (fullName.trim().length < 3) {
      setFormError('يرجى إدخال الاسم بالكامل.');
      return;
    }
    if (!/^01[0125][0-9]{8}$/.test(phone.replace(/\s+/g, ''))) {
      setFormError('يرجى إدخال رقم موبايل مصري صحيح (١١ رقم يبدأ بـ 01).');
      return;
    }
    if (address.trim().length < 8) {
      setFormError('يرجى إدخال العنوان بالتفصيل (الشارع، العمارة، الشقة).');
      return;
    }

    if (paymentMethod === 'vodafone_cash') {
      if (!/^01[0125][0-9]{8}$/.test(walletPhone.replace(/\s+/g, ''))) {
        setFormError('يرجى إدخال رقم محفظة فودافون كاش / المحفظة الإلكترونية الصحيح.');
        return;
      }
    } else if (paymentMethod === 'instapay') {
      if (instapayHandle.trim().length < 3) {
        setFormError('يرجى إدخال عنوان إنستاباي الخاص بك (مثال: name@instapay) أو رقم الموبايل المرتبط.');
        return;
      }
    } else if (paymentMethod === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 16 || cardExpiry.trim().length < 4 || cardCvv.trim().length < 3) {
        setFormError('يرجى التحقق من بيانات البطاقة البنكية (١٦ رقم، تاريخ الانتهاء، ورمز CVV).');
        return;
      }
    }

    const orderNum = `SF-${Math.floor(100000 + Math.random() * 900000)}`;
    const fawryCode =
      paymentMethod === 'fawry'
        ? `934${Math.floor(1000000 + Math.random() * 9000000)}`
        : undefined;

    setCompletedOrder({
      orderNumber: orderNum,
      customerName: fullName.trim(),
      phone: phone.trim(),
      governorate: gov.name,
      address: address.trim(),
      paymentMethod,
      totalEgp: grandTotal,
      fawryCode,
      walletNumber: paymentMethod === 'vodafone_cash' ? walletPhone.trim() : undefined,
      eta: gov.eta,
    });
    onClearCart();
    setStep('success');
  };

  const handleCloseAll = () => {
    if (step === 'success') {
      setStep('cart');
      setCompletedOrder(null);
    }
    onClose();
  };

  const renderPaymentIcon = (id: PaymentMethodId) => {
    switch (id) {
      case 'vodafone_cash':
        return <Smartphone className="w-5 h-5" />;
      case 'instapay':
        return <ShieldCheck className="w-5 h-5" />;
      case 'fawry':
        return <Receipt className="w-5 h-5" />;
      case 'card':
        return <CreditCard className="w-5 h-5" />;
      case 'cod':
        return <Banknote className="w-5 h-5" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#250A06]/78"
      role="dialog"
      aria-modal="true"
      aria-label="سلة المشتريات وإتمام الطلب"
    >
      <div className="flex h-full w-full max-w-lg flex-col bg-[#FFF3EC] text-[#4A1E17] shadow-2xl border-r border-[#4A1E17]/12">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#4A1E17]/10 px-6 py-5">
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('cart')}
                aria-label="العودة للسلة"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#4A1E17]/18 hover:bg-[#4A1E17]/8 cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-ruqaa text-3xl font-bold text-[#4A1E17]">
              {step === 'cart' && 'سلة المشتريات'}
              {step === 'checkout' && 'إتمام الطلب والدفع'}
              {step === 'success' && 'تم تأكيد طلبك'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleCloseAll}
            aria-label="إغلاق"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#4A1E17]/18 hover:bg-[#4A1E17]/8 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* STEP 1: CART */}
        {step === 'cart' && (
          <>
            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FCD9C8]/70 text-[#E25B45] mb-4">
                  <Truck className="w-7 h-7" />
                </div>
                <h3 className="font-ruqaa text-2xl font-bold text-[#4A1E17]">السلة فارغة حالياً</h3>
                <p className="mt-2 text-sm text-[#4A1E17]/70 max-w-xs">
                  اكتشف تشكيلتنا من صودا الفاكهة الطبيعية وعبوات التوفير بأسعار مصرية وتوصيل سريع.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenShop();
                  }}
                  className="mt-6 rounded-full bg-[#E25B45] px-7 py-3 text-sm font-bold text-[#FFF3EC] hover:bg-[#4A1E17] transition-colors cursor-pointer"
                >
                  تصفح المتجر الآن
                </button>
              </div>
            ) : (
              <>
                {/* Free Shipping Progress */}
                <div className="bg-[#FCD9C8]/45 px-6 py-3.5 border-b border-[#4A1E17]/8">
                  <div className="flex items-center justify-between text-xs font-bold text-[#4A1E17]">
                    {remainingForFreeShip === 0 ? (
                      <span className="text-[#2E7D32]">تهانينا! لقد حصلت على شحن مجاني بالكامل</span>
                    ) : (
                      <span>
                        أضف منتجات بقيمة <strong className="text-[#E25B45] tabular-nums">{formatEgp(remainingForFreeShip)}</strong> للحصول على شحن مجاني
                      </span>
                    )}
                    <span className="tabular-nums">{Math.round(freeShipProgress)}٪</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#4A1E17]/12">
                    <div
                      className="h-full rounded-full bg-[#E25B45] transition-all duration-300"
                      style={{ width: `${freeShipProgress}%` }}
                    />
                  </div>
                </div>

                {/* Cart Items List */}
                <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-[#4A1E17]/10">
                  {items.map((item) => (
                    <div key={item.key} className="flex items-center gap-4 py-4">
                      <div
                        className="flex h-16 w-14 shrink-0 items-center justify-center rounded-xl border border-[#4A1E17]/10"
                        style={{
                          background: `linear-gradient(145deg, ${item.liquid}33, #FFF9F5)`,
                        }}
                      >
                        <span
                          className="h-10 w-4 rounded-full shadow-inner"
                          style={{ backgroundColor: item.liquid }}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-ruqaa text-xl font-bold text-[#4A1E17] truncate">
                            {item.arName}
                          </h4>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.key)}
                            aria-label="حذف المنتج"
                            className="text-[#4A1E17]/45 hover:text-[#C7332B] cursor-pointer p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs text-[#4A1E17]/65">{item.packLabel}</p>

                        <div className="mt-2.5 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-lg border border-[#4A1E17]/18 bg-[#FFF9F5]">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.key, -1)}
                              aria-label="تقليل الكمية"
                              className="p-1.5 text-[#4A1E17] hover:bg-[#4A1E17]/8 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="min-w-8 text-center text-sm font-bold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.key, 1)}
                              aria-label="زيادة الكمية"
                              className="p-1.5 text-[#4A1E17] hover:bg-[#4A1E17]/8 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="text-sm font-extrabold text-[#4A1E17] tabular-nums">
                            {formatEgp(item.unitPriceEgp * item.quantity)}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Promo & Totals Footer */}
                <div className="border-t border-[#4A1E17]/12 bg-[#FFF9F5] px-6 py-5 space-y-4">
                  <div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        placeholder="كود الخصم (مثال: SUN15)"
                        className="flex-1 rounded-xl border border-[#4A1E17]/20 bg-[#FFF3EC] px-3.5 py-2 text-sm text-[#4A1E17] placeholder:text-[#4A1E17]/45 focus:border-[#E25B45] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleApplyPromo}
                        className="rounded-xl bg-[#4A1E17] px-4 py-2 text-sm font-bold text-[#FFF3EC] hover:bg-[#E25B45] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        تطبيق
                      </button>
                    </div>
                    {promoApplied && (
                      <p className="mt-1.5 text-xs font-bold text-[#2E7D32]">
                        تم تطبيق خصم ١٥٪ بنجاح (-{formatEgp(discount)})
                      </p>
                    )}
                    {promoError && (
                      <p className="mt-1.5 text-xs font-semibold text-[#C7332B]">{promoError}</p>
                    )}
                  </div>

                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between text-[#4A1E17]/75">
                      <span>المجموع الفرعي</span>
                      <span className="font-bold tabular-nums">{formatEgp(subtotal)}</span>
                    </div>
                    {discount > 0 && (
                      <div className="flex justify-between text-[#2E7D32]">
                        <span>خصم الكود (١٥٪)</span>
                        <span className="font-bold tabular-nums">-{formatEgp(discount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#4A1E17]/75">
                      <span>الشحن ({gov.name})</span>
                      <span className="font-bold tabular-nums">
                        {shippingFee === 0 ? 'مجاني' : formatEgp(shippingFee)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[#4A1E17]/10 text-base font-extrabold text-[#4A1E17]">
                      <span>الإجمالي التقديري</span>
                      <span className="tabular-nums">{formatEgp(afterDiscount + shippingFee)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setStep('checkout')}
                    className="w-full rounded-2xl bg-[#E25B45] py-3.5 text-base font-extrabold text-[#FFF3EC] hover:bg-[#4A1E17] transition-colors cursor-pointer shadow-lg"
                  >
                    المتابعة لاختيار طريقة الدفع
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {/* STEP 2: CHECKOUT & EGYPTIAN LOCAL PAYMENT OPTIONS */}
        {step === 'checkout' && (
          <form onSubmit={handleConfirmOrder} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* Customer Shipping Details */}
              <section className="space-y-3.5">
                <h3 className="font-ruqaa text-2xl font-bold text-[#4A1E17]">بيانات التوصيل</h3>
                <div>
                  <label className="block text-xs font-bold text-[#4A1E17]/80 mb-1">
                    الاسم بالكامل
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="مثال: أحمد محمود المنشاوي"
                    className="w-full rounded-xl border border-[#4A1E17]/20 bg-[#FFF9F5] px-3.5 py-2.5 text-sm text-[#4A1E17] focus:border-[#E25B45] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-[#4A1E17]/80 mb-1">
                      رقم الموبايل المصري
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01012345678"
                      className="w-full rounded-xl border border-[#4A1E17]/20 bg-[#FFF9F5] px-3.5 py-2.5 text-sm text-left text-[#4A1E17] tabular-nums focus:border-[#E25B45] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#4A1E17]/80 mb-1">
                      المحافظة
                    </label>
                    <select
                      value={governorateId}
                      onChange={(e) => setGovernorateId(e.target.value)}
                      className="w-full rounded-xl border border-[#4A1E17]/20 bg-[#FFF9F5] px-3.5 py-2.5 text-sm text-[#4A1E17] focus:border-[#E25B45] focus:outline-none"
                    >
                      {GOVERNORATES.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({afterDiscount >= FREE_SHIPPING_THRESHOLD ? 'مجاني' : `${g.shippingEgp} ج.م`})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#4A1E17]/80 mb-1">
                    العنوان بالتفصيل
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="الحي، الشارع، رقم العمارة والدور"
                    className="w-full rounded-xl border border-[#4A1E17]/20 bg-[#FFF9F5] px-3.5 py-2.5 text-sm text-[#4A1E17] focus:border-[#E25B45] focus:outline-none"
                  />
                  <p className="mt-1 text-xs text-[#4A1E17]/65">
                    موعد التسليم المتوقع: {gov.eta}
                  </p>
                </div>
              </section>

              {/* Egyptian Local Payment Methods */}
              <section className="space-y-3">
                <h3 className="font-ruqaa text-2xl font-bold text-[#4A1E17]">
                  طريقة الدفع بالجنيه المصري
                </h3>

                <div className="space-y-2.5">
                  {PAYMENT_METHODS.map((pm) => {
                    const active = paymentMethod === pm.id;
                    return (
                      <div
                        key={pm.id}
                        className={`rounded-2xl border transition-colors ${
                          active
                            ? 'border-[#E25B45] bg-[#FFF9F5]'
                            : 'border-[#4A1E17]/12 bg-[#FFF9F5]/60 hover:border-[#4A1E17]/30'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setPaymentMethod(pm.id)}
                          className="flex w-full items-start gap-3 p-3.5 text-right cursor-pointer"
                        >
                          <div
                            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              active
                                ? 'bg-[#E25B45] text-[#FFF3EC]'
                                : 'bg-[#FCD9C8]/70 text-[#4A1E17]'
                            }`}
                          >
                            {renderPaymentIcon(pm.id)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-extrabold text-[#4A1E17]">
                                {pm.title}
                              </span>
                              <span className="text-[11px] font-bold text-[#E25B45] whitespace-nowrap">
                                {pm.badge}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[#4A1E17]/70">{pm.subtitle}</p>
                          </div>
                        </button>

                        {/* Dynamic Payment Sub-fields */}
                        {active && pm.id === 'vodafone_cash' && (
                          <div className="border-t border-[#4A1E17]/8 px-4 pb-4 pt-3 space-y-2">
                            <label className="block text-xs font-bold text-[#4A1E17]/80">
                              رقم المحفظة الإلكترونية (فودافون / أورنج / اتصالات / WE)
                            </label>
                            <input
                              type="tel"
                              dir="ltr"
                              value={walletPhone}
                              onChange={(e) => setWalletPhone(e.target.value)}
                              placeholder="010XXXXXXXX"
                              className="w-full rounded-xl border border-[#4A1E17]/20 bg-[#FFF3EC] px-3.5 py-2 text-sm text-left tabular-nums focus:border-[#E25B45] focus:outline-none"
                            />
                            <p className="text-[11px] text-[#4A1E17]/65">
                              سيصلك طلب تأكيد الدفع الفوري على تطبيق المحفظة بمبلغ {formatEgp(grandTotal)}.
                            </p>
                          </div>
                        )}

                        {active && pm.id === 'instapay' && (
                          <div className="border-t border-[#4A1E17]/8 px-4 pb-4 pt-3 space-y-2">
                            <div className="flex items-center justify-between rounded-xl bg-[#FCD9C8]/55 px-3 py-2 text-xs">
                              <span className="font-semibold">عنوان الدفع (IPA):</span>
                              <span dir="ltr" className="font-extrabold text-[#4A1E17]">
                                sunfizz@instapay
                              </span>
                            </div>
                            <label className="block text-xs font-bold text-[#4A1E17]/80">
                              عنوان إنستاباي الخاص بك أو رقم الموبايل المحوّل منه
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={instapayHandle}
                              onChange={(e) => setInstapayHandle(e.target.value)}
                              placeholder="yourname@instapay"
                              className="w-full rounded-xl border border-[#4A1E17]/20 bg-[#FFF3EC] px-3.5 py-2 text-sm text-left focus:border-[#E25B45] focus:outline-none"
                            />
                          </div>
                        )}

                        {active && pm.id === 'fawry' && (
                          <div className="border-t border-[#4A1E17]/8 px-4 pb-3.5 pt-2.5 text-xs text-[#4A1E17]/78">
                            بمجرد تأكيد الطلب سيظهر لك كود دفع فوري (صالح لمدة ٤٨ ساعة) للسداد في أي منفذ فوري أو عبر تطبيق MyFawry.
                          </div>
                        )}

                        {active && pm.id === 'card' && (
                          <div className="border-t border-[#4A1E17]/8 px-4 pb-4 pt-3 space-y-2.5">
                            <input
                              type="text"
                              dir="ltr"
                              maxLength={19}
                              value={cardNumber}
                              onChange={(e) => {
                                const v = e.target.value.replace(/\D/g, '').slice(0, 16);
                                setCardNumber(v.replace(/(.{4})/g, '$1 ').trim());
                              }}
                              placeholder="رقم البطاقة (فيزا / ماستركارد / ميزة)"
                              className="w-full rounded-xl border border-[#4A1E17]/20 bg-[#FFF3EC] px-3.5 py-2 text-sm text-left tabular-nums focus:border-[#E25B45] focus:outline-none"
                            />
                            <div className="grid grid-cols-2 gap-2.5">
                              <input
                                type="text"
                                dir="ltr"
                                maxLength={5}
                                value={cardExpiry}
                                onChange={(e) => setCardExpiry(e.target.value)}
                                placeholder="MM/YY"
                                className="rounded-xl border border-[#4A1E17]/20 bg-[#FFF3EC] px-3.5 py-2 text-sm text-left tabular-nums focus:border-[#E25B45] focus:outline-none"
                              />
                              <input
                                type="password"
                                dir="ltr"
                                maxLength={4}
                                value={cardCvv}
                                onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                                placeholder="CVV"
                                className="rounded-xl border border-[#4A1E17]/20 bg-[#FFF3EC] px-3.5 py-2 text-sm text-left tabular-nums focus:border-[#E25B45] focus:outline-none"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {formError && (
                <div className="rounded-xl border border-[#C7332B]/30 bg-[#C7332B]/10 px-4 py-3 text-xs font-bold text-[#C7332B]">
                  {formError}
                </div>
              )}
            </div>

            {/* Checkout Submit Footer */}
            <div className="border-t border-[#4A1E17]/12 bg-[#FFF9F5] px-6 py-4 space-y-3">
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-[#4A1E17]/75">
                  <span>المنتجات {discount > 0 ? '(بعد الخصم)' : ''}</span>
                  <span className="font-bold tabular-nums">{formatEgp(afterDiscount)}</span>
                </div>
                <div className="flex justify-between text-[#4A1E17]/75">
                  <span>الشحن ({gov.name})</span>
                  <span className="font-bold tabular-nums">
                    {shippingFee === 0 ? 'مجاني' : formatEgp(shippingFee)}
                  </span>
                </div>
                {paymentFee > 0 && (
                  <div className="flex justify-between text-[#4A1E17]/75">
                    <span>رسوم الدفع عند الاستلام</span>
                    <span className="font-bold tabular-nums">{formatEgp(paymentFee)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-[#4A1E17]/10 text-base font-extrabold text-[#4A1E17]">
                  <span>الإجمالي النهائي</span>
                  <span className="tabular-nums">{formatEgp(grandTotal)}</span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-2xl bg-[#E25B45] py-3.5 text-base font-extrabold text-[#FFF3EC] hover:bg-[#4A1E17] transition-colors cursor-pointer shadow-lg"
              >
                تأكيد الطلب — {formatEgp(grandTotal)}
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: ORDER CONFIRMATION RECEIPT */}
        {step === 'success' && completedOrder && (
          <div className="flex flex-1 flex-col justify-between overflow-y-auto px-6 py-8">
            <div className="text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#2E7D32]/15 text-[#2E7D32]">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h3 className="mt-4 font-ruqaa text-3xl font-bold text-[#4A1E17]">
                شكراً لطلبك يا {completedOrder.customerName.split(' ')[0]}!
              </h3>
              <p className="mt-1.5 text-sm text-[#4A1E17]/75">
                تم تسجيل طلبك بنجاح وجارٍ تجهيز زجاجات صن فيز الباردة للشحن.
              </p>

              <div className="mt-6 rounded-2xl border border-[#4A1E17]/12 bg-[#FFF9F5] p-5 text-right space-y-3 text-sm">
                <div className="flex justify-between border-b border-[#4A1E17]/8 pb-2.5">
                  <span className="text-[#4A1E17]/65">رقم الطلب</span>
                  <span dir="ltr" className="font-extrabold text-[#4A1E17] tabular-nums">
                    #{completedOrder.orderNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4A1E17]/65">المحافظة</span>
                  <span className="font-bold">{completedOrder.governorate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4A1E17]/65">التوصيل المتوقع</span>
                  <span className="font-bold text-[#E25B45]">{completedOrder.eta}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4A1E17]/65">طريقة الدفع</span>
                  <span className="font-bold">
                    {PAYMENT_METHODS.find((m) => m.id === completedOrder.paymentMethod)?.title}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#4A1E17]/8 pt-2.5 text-base font-extrabold">
                  <span>الإجمالي المدفوع / المستحق</span>
                  <span className="tabular-nums">{formatEgp(completedOrder.totalEgp)}</span>
                </div>
              </div>

              {completedOrder.fawryCode && (
                <div className="mt-4 rounded-2xl border border-[#E25B45]/35 bg-[#E25B45]/10 p-4 text-center">
                  <div className="text-xs font-bold text-[#4A1E17]">كود الدفع عبر فوري (صالح ٤٨ ساعة)</div>
                  <div dir="ltr" className="mt-1 text-2xl font-black tracking-widest text-[#E25B45] tabular-nums">
                    {completedOrder.fawryCode}
                  </div>
                </div>
              )}

              {completedOrder.paymentMethod === 'instapay' && (
                <div className="mt-4 rounded-2xl border border-[#4A1E17]/15 bg-[#FCD9C8]/45 p-4 text-xs text-[#4A1E17]">
                  يرجى إتمام التحويل عبر تطبيق إنستاباي إلى <strong dir="ltr">sunfizz@instapay</strong> مع كتابة رقم الطلب <strong dir="ltr">#{completedOrder.orderNumber}</strong> في الملاحظات.
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleCloseAll}
              className="mt-8 w-full rounded-2xl bg-[#4A1E17] py-3.5 text-sm font-extrabold text-[#FFF3EC] hover:bg-[#E25B45] transition-colors cursor-pointer"
            >
              العودة لتجربة صن فيز
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
