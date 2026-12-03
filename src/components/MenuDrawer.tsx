import React from 'react';
import { ShoppingBag, Sparkles, X } from 'lucide-react';

interface MenuDrawerProps {
  open: boolean;
  onClose: () => void;
  onNavigateSection: (section: 'hero' | 'story0' | 'manifesto' | 'lineup') => void;
  onOpenShop: () => void;
  onOpenCart: () => void;
  cartCount: number;
}

export const MenuDrawer: React.FC<MenuDrawerProps> = ({
  open,
  onClose,
  onNavigateSection,
  onOpenShop,
  onOpenCart,
  cartCount,
}) => {
  if (!open) return null;

  const navItems: { label: string; sub: string; action: () => void }[] = [
    {
      label: 'استعراض النكهات ٣D',
      sub: 'تصفح الزجاجات الثماني التفاعلية',
      action: () => {
        onClose();
        onNavigateSection('hero');
      },
    },
    {
      label: 'قصة صن فيز',
      sub: 'فاكهة طبيعية · فوران ناعم · بدون سكر مضاف',
      action: () => {
        onClose();
        onNavigateSection('story0');
      },
    },
    {
      label: 'فلسفتنا',
      sub: 'نقاء الفاكهة وانتعاش الفقاعات',
      action: () => {
        onClose();
        onNavigateSection('manifesto');
      },
    },
    {
      label: 'التشكيلة الكاملة',
      sub: 'استعراض صف الزجاجات الكامل',
      action: () => {
        onClose();
        onNavigateSection('lineup');
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start bg-[#250A06]/78"
      role="dialog"
      aria-modal="true"
      aria-label="القائمة الرئيسية"
    >
      <div className="flex h-full w-full max-w-sm flex-col justify-between bg-[#3E150E] text-[#FFF3EC] p-7 shadow-2xl border-l border-[#FFF3EC]/12">
        <div>
          <div className="flex items-center justify-between pb-6 border-b border-[#FFF3EC]/12">
            <span className="font-ruqaa text-3xl font-bold text-[#FFF3EC]">صن فيز</span>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق القائمة"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#FFF3EC]/25 text-[#FFF3EC] hover:bg-[#FFF3EC]/12 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="mt-7 space-y-2">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="w-full rounded-2xl px-4 py-3.5 text-right hover:bg-[#FFF3EC]/8 transition-colors cursor-pointer"
              >
                <div className="font-ruqaa text-2xl font-bold text-[#FFF3EC]">{item.label}</div>
                <div className="mt-0.5 text-xs text-[#FCD9C8]/75">{item.sub}</div>
              </button>
            ))}
          </nav>

          <div className="mt-6 pt-6 border-t border-[#FFF3EC]/12 space-y-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShop();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E25B45] py-3.5 text-sm font-extrabold text-[#FFF3EC] hover:bg-[#FFF3EC] hover:text-[#4A1E17] transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>افتح المتجر الإلكتروني</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCart();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#FFF3EC]/30 py-3 text-sm font-bold text-[#FFF3EC] hover:bg-[#FFF3EC]/10 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>سلة المشتريات ({cartCount})</span>
            </button>
          </div>
        </div>

        <div className="pt-6 border-t border-[#FFF3EC]/12 text-xs text-[#FCD9C8]/75 space-y-1">
          <div className="font-bold text-[#FFF3EC]">الدفع المحلي في مصر</div>
          <div>فودافون كاش · إنستاباي · فوري · ميزة · عند الاستلام</div>
          <div className="pt-1 text-[#FCD9C8]/55">توصيل مبرد لجميع المحافظات · شحن مجاني فوق ٥٠٠ ج.م</div>
        </div>
      </div>
    </div>
  );
};
