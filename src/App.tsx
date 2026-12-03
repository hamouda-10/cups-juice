import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { FLAVOURS, STORY_STEPS, formatEgp } from './data/products';
import { SunfizzScene } from './scene/SunfizzScene';
import { CartItem, ShopOverlay } from './components/ShopOverlay';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { MenuDrawer } from './components/MenuDrawer';

const CART_STORAGE_KEY = 'sunfizz_eg_cart_v1';
const ARABIC_SCRAMBLE_GLYPHS = 'ابتجحخدرزسشصضطظعغفقكلمنهوي';

function LeafIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 19C5 11 11 5 19 5C19 13 13 19 5 19Z" />
      <path d="M5 19L13 11" />
    </svg>
  );
}

function BubblesIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="14" r="4.5" />
      <circle cx="16.5" cy="8.5" r="3" />
      <circle cx="16.5" cy="16.5" r="1.8" />
    </svg>
  );
}

function PeachIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 7.5C9.5 6.5 5.5 8 5.5 13C5.5 17.2 8.8 19.5 12 20.5C15.2 19.5 18.5 17.2 18.5 13C18.5 8 14.5 6.5 12 7.5Z" />
      <path d="M12 7.5C12.3 5.2 14 3.8 16.5 3.5" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 2.5V5M12 19V21.5M2.5 12H5M19 12H21.5M5.3 5.3L7.1 7.1M16.9 16.9L18.7 18.7M18.7 5.3L16.9 7.1M7.1 16.9L5.3 18.7" />
    </svg>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<SunfizzScene | null>(null);

  // Overlay DOM refs updated at 60fps directly without causing React re-renders
  const heroOverlayRef = useRef<HTMLElement | null>(null);
  const storyOverlayRef = useRef<HTMLElement | null>(null);
  const lineupOverlayRef = useRef<HTMLElement | null>(null);

  // Active flavour & rolling title state
  const [flavourIdx, setFlavourIdx] = useState(0);
  const [prevFlavourIdx, setPrevFlavourIdx] = useState<number | null>(null);
  const [rollDir, setRollDir] = useState<1 | -1>(1);
  const [rollKey, setRollKey] = useState(0);
  const [heroJustAdded, setHeroJustAdded] = useState(false);

  // Story step & decode-reveal state
  const [storyStep, setStoryStep] = useState(0);
  const [displayTag, setDisplayTag] = useState(STORY_STEPS[0].tag);
  const [displayBody, setDisplayBody] = useState(STORY_STEPS[0].body);
  const [displayTitle, setDisplayTitle] = useState(STORY_STEPS[0].title);
  const [showPlaceholders, setShowPlaceholders] = useState(false);
  const [copyBlurring, setCopyBlurring] = useState(false);
  const decodeTimersRef = useRef<number[]>([]);

  // Store / Cart / Menu modals
  const [shopOpen, setShopOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // ignore
    }
  }, [cartItems]);

  const totalCartCount = cartItems.reduce((sum, it) => sum + it.quantity, 0);

  // Pause 3D interaction when any drawer/modal is open
  useEffect(() => {
    const anyModal = shopOpen || cartOpen || menuOpen;
    sceneRef.current?.setModalPaused(anyModal);
    document.body.style.overflow = anyModal ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [shopOpen, cartOpen, menuOpen]);

  // Story decode reveal choreography
  const triggerDecodeReveal = useCallback((nextStep: number) => {
    decodeTimersRef.current.forEach((id) => {
      window.clearTimeout(id);
      window.cancelAnimationFrame(id);
    });
    decodeTimersRef.current = [];

    const spec = STORY_STEPS[nextStep] || STORY_STEPS[0];
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDisplayTag(spec.tag);
      setDisplayTitle(spec.title);
      setDisplayBody(spec.body);
      setShowPlaceholders(false);
      setCopyBlurring(false);
      return;
    }

    setCopyBlurring(true);
    setShowPlaceholders(true);

    const t1 = window.setTimeout(() => {
      setShowPlaceholders(false);
      setDisplayTag(spec.tag);

      // Scramble resolve over 520ms
      const target = spec.title;
      const start = performance.now();
      const duration = 520;
      const stepFrame = (now: number) => {
        const progress = Math.min(1, (now - start) / duration);
        const resolvedCount = Math.floor(progress * target.length);
        let out = '';
        for (let i = 0; i < target.length; i++) {
          const ch = target[i];
          if (ch === ' ' || i < resolvedCount) {
            out += ch;
          } else {
            out +=
              ARABIC_SCRAMBLE_GLYPHS[
                Math.floor(Math.random() * ARABIC_SCRAMBLE_GLYPHS.length)
              ];
          }
        }
        setDisplayTitle(out);
        if (progress < 1) {
          const raf = window.requestAnimationFrame(stepFrame);
          decodeTimersRef.current.push(raf);
        } else {
          setDisplayTitle(target);
        }
      };
      const raf0 = window.requestAnimationFrame(stepFrame);
      decodeTimersRef.current.push(raf0);

      const t2 = window.setTimeout(() => {
        setDisplayBody(spec.body);
        setCopyBlurring(false);
      }, 160);
      decodeTimersRef.current.push(t2);
    }, 230);
    decodeTimersRef.current.push(t1);
  }, []);

  // Initialize Three.js SUNFIZZ scene once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const currentFlavourRef = { value: 0 };

    const engine = new SunfizzScene(canvas, {
      onReady: () => {
        document.body.classList.add('ready');
      },
      onIntroUi: () => {
        document.body.classList.add('intro-ui');
      },
      onFlavourChange: (nextIdx, dir) => {
        setPrevFlavourIdx(currentFlavourRef.value);
        currentFlavourRef.value = nextIdx;
        setRollDir(dir);
        setFlavourIdx(nextIdx);
        setRollKey((k) => k + 1);
      },
      onStoryStepChange: (nextStep) => {
        setStoryStep(nextStep);
        triggerDecodeReveal(nextStep);
      },
      onOverlayOpacity: (heroOp, storyOp, lineupOp) => {
        const applyOp = (el: HTMLElement | null, op: number) => {
          if (!el) return;
          el.style.opacity = String(op);
          el.style.visibility = op < 0.01 ? 'hidden' : 'visible';
        };
        applyOp(heroOverlayRef.current, heroOp);
        applyOp(storyOverlayRef.current, storyOp);
        applyOp(lineupOverlayRef.current, lineupOp);
      },
    });

    sceneRef.current = engine;

    return () => {
      decodeTimersRef.current.forEach((id) => {
        window.clearTimeout(id);
        window.cancelAnimationFrame(id);
      });
      engine.dispose();
      sceneRef.current = null;
      document.body.classList.remove('ready', 'intro-ui');
    };
  }, [triggerDecodeReveal]);

  const handleAddToCart = useCallback((item: Omit<CartItem, 'quantity'>) => {
    setCartItems((prev) => {
      const idx = prev.findIndex((x) => x.key === item.key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  }, []);

  const handleUpdateQty = useCallback((key: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((it) => (it.key === key ? { ...it, quantity: it.quantity + delta } : it))
        .filter((it) => it.quantity > 0)
    );
  }, []);

  const handleRemoveItem = useCallback((key: string) => {
    setCartItems((prev) => prev.filter((it) => it.key !== key));
  }, []);

  const handleClearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const activeFlavour = FLAVOURS[flavourIdx];

  const handleQuickAddActiveBottle = () => {
    handleAddToCart({
      key: `${activeFlavour.id}-single`,
      productId: activeFlavour.id,
      arName: activeFlavour.arName,
      packLabel: 'زجاجة واحدة (٣٣٠ مل)',
      unitPriceEgp: activeFlavour.priceEgp,
      liquid: activeFlavour.liquid,
      cap: activeFlavour.cap,
    });
    setHeroJustAdded(true);
    window.setTimeout(() => setHeroJustAdded(false), 1200);
  };

  return (
    <>
      {/* 1. Full-screen fixed Three.js WebGL canvas */}
      <canvas id="gl" ref={canvasRef} aria-label="عرض ثلاثي الأبعاد لزجاجات صن فيز" />

      {/* 2. Fixed Top Navigation Bar */}
      <header className="nav">
        <button
          type="button"
          className="nav-logo"
          onClick={() => sceneRef.current?.scrollToSection('hero')}
          aria-label="العودة لأعلى الصفحة"
        >
          <span>صن فيز</span>
          <sup>™</sup>
        </button>

        <div className="nav-actions">
          <button
            type="button"
            className="nav-menu-btn"
            onClick={() => setMenuOpen(true)}
            aria-label="فتح القائمة"
          >
            <span className="menu-grid-icon" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </span>
            <span className="nav-menu-text">القائمة</span>
          </button>

          <button
            type="button"
            className="nav-shop-btn"
            onClick={() => setShopOpen(true)}
          >
            المتجر
          </button>

          <button
            type="button"
            className="nav-cart-btn"
            onClick={() => setCartOpen(true)}
            aria-label="سلة المشتريات"
          >
            <ShoppingBag className="w-4 h-4" />
            {totalCartCount > 0 && (
              <span className="nav-cart-count">{totalCartCount}</span>
            )}
          </button>
        </div>
      </header>

      {/* 3. Fixed Hero Overlay */}
      <section
        id="hero"
        ref={heroOverlayRef}
        style={{ opacity: 0, visibility: 'hidden' }}
        aria-label="استعراض النكهات"
      >
        <div className="hero-head-block">
          <h1 className="title" aria-live="polite">
            <span className="title-track">
              {prevFlavourIdx !== null && prevFlavourIdx !== flavourIdx && (
                <span
                  key={`out-${rollKey}`}
                  className={`title-word ${rollDir === 1 ? 'roll-out-up' : 'roll-out-down'}`}
                >
                  {FLAVOURS[prevFlavourIdx].arName}
                </span>
              )}
              <span
                key={`in-${rollKey}`}
                className={`title-word ${
                  prevFlavourIdx === null
                    ? ''
                    : rollDir === 1
                    ? 'roll-in-up'
                    : 'roll-in-down'
                }`}
              >
                {activeFlavour.arName}
              </span>
            </span>
          </h1>

          <div className="hero-sub-meta">
            <span>٣٣٠ مل زجاج</span>
            <span aria-hidden="true">·</span>
            <span>{activeFlavour.juicePercent}٪ عصير طبيعي</span>
            <span aria-hidden="true">·</span>
            <span className="font-extrabold tabular-nums">{formatEgp(activeFlavour.priceEgp)}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleQuickAddActiveBottle}
              className="hero-quick-buy"
            >
              {heroJustAdded ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>تمت الإضافة للسلة</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>أضف للسلة — {formatEgp(activeFlavour.priceEgp)}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShopOpen(true)}
              className="mt-1.5 inline-flex items-center gap-2 rounded-full border border-[#4A1E17]/30 bg-[#FFF3EC]/75 px-4 py-2.5 text-xs font-extrabold text-[#4A1E17] hover:bg-[#FFF3EC] transition-colors cursor-pointer"
            >
              كل النكهات والعبوات
            </button>
          </div>
        </div>

        {/* Bottom-right scroll cue */}
        <button
          type="button"
          className="hero-scroll-hint"
          onClick={() => sceneRef.current?.scrollToSection('story0')}
        >
          <ChevronDown className="w-4 h-4" />
          <span>مرر لاكتشاف القصة</span>
        </button>

        {/* Bottom-left carousel navigation arrows */}
        <div className="hero-arrows">
          <button
            type="button"
            className="arrow-btn"
            onClick={() => sceneRef.current?.stepCarousel(-1)}
            aria-label="النكهة السابقة"
          >
            <ChevronRight className="w-[18px] h-[18px]" strokeWidth={2} />
          </button>
          <button
            type="button"
            className="arrow-btn"
            onClick={() => sceneRef.current?.stepCarousel(1)}
            aria-label="النكهة التالية"
          >
            <ChevronLeft className="w-[18px] h-[18px]" strokeWidth={2} />
          </button>
        </div>

        {/* Glowing flavour strip */}
        <div className="strip" aria-hidden="true" />
      </section>

      {/* 4. Fixed Story Overlay */}
      <section
        id="story"
        ref={storyOverlayRef}
        style={{ opacity: 0, visibility: 'hidden' }}
        aria-label="قصة المكونات الطبيعية"
      >
        <div className="story-icons" role="navigation" aria-label="خطوات القصة">
          <button
            type="button"
            className={`story-icon-btn ${storyStep === 0 ? 'active' : ''}`}
            onClick={() => sceneRef.current?.scrollToSection('story0')}
            aria-label="فاكهة طبيعية"
            title="فاكهة طبيعية"
          >
            <LeafIcon />
          </button>
          <button
            type="button"
            className={`story-icon-btn ${storyStep === 1 ? 'active' : ''}`}
            onClick={() => sceneRef.current?.scrollToSection('story1')}
            aria-label="فوران ناعم"
            title="فوران ناعم"
          >
            <BubblesIcon />
          </button>
          <button
            type="button"
            className={`story-icon-btn ${storyStep === 2 ? 'active' : ''}`}
            onClick={() => sceneRef.current?.scrollToSection('story2')}
            aria-label="بدون سكر مضاف"
            title="بدون سكر مضاف"
          >
            <PeachIcon />
          </button>
          <button
            type="button"
            className="story-icon-btn"
            onClick={() => sceneRef.current?.scrollToSection('lineup')}
            aria-label="التشكيلة الكاملة"
            title="انتقل للتشكيلة الكاملة"
          >
            <SunIcon />
          </button>
        </div>

        <div className={`story-copy ${copyBlurring ? 'blurring' : ''}`}>
          <div className="story-tag">
            <span className="story-tag-sq" aria-hidden="true" />
            <span>{displayTag}</span>
          </div>

          <h2 className="stitle">
            {showPlaceholders ? (
              <div className="placeholder-bars" aria-hidden="true">
                <span />
                <span />
              </div>
            ) : (
              displayTitle
            )}
          </h2>

          <p className="story-body">{displayBody}</p>
        </div>
      </section>

      {/* 5. Fixed Lineup Finale Call-To-Action */}
      <section
        id="lineup-cta"
        ref={lineupOverlayRef}
        style={{ opacity: 0, visibility: 'hidden' }}
        aria-label="تسوق تشكيلة صن فيز"
      >
        <div className="lineup-bar">
          <div>
            <p className="text-xs font-bold text-[#FCD9C8]/80 mb-1">
              ١٦ منتج وعبوة توفير · أسعار بالجنيه المصري · شحن مبرد لكل المحافظات
            </p>
            <h2 className="font-ruqaa text-4xl sm:text-5xl font-bold text-[#FFF3EC]">
              تشكيلة صن فيز الكاملة بين يديك
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShopOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#E25B45] px-7 py-3.5 text-sm font-extrabold text-[#FFF3EC] hover:bg-[#FFF3EC] hover:text-[#4A1E17] transition-colors cursor-pointer shadow-xl"
            >
              <span>تصفح المتجر واطلب الآن</span>
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-[#FFF3EC]/45 bg-[#3E150E]/85 px-6 py-3.5 text-sm font-bold text-[#FFF3EC] hover:bg-[#FFF3EC] hover:text-[#4A1E17] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>السلة ({totalCartCount})</span>
            </button>
          </div>
        </div>
      </section>

      {/* 6. Empty 805vh Scroll Track */}
      <div id="track" aria-hidden="true" />

      {/* Store, Cart/Checkout & Menu Drawers */}
      <ShopOverlay
        open={shopOpen}
        onClose={() => setShopOpen(false)}
        onAddToCart={handleAddToCart}
        onOpenCart={() => {
          setShopOpen(false);
          setCartOpen(true);
        }}
        onPreviewIn3D={(idx) => {
          sceneRef.current?.selectFlavourByIndex(idx);
          sceneRef.current?.scrollToSection('hero');
        }}
        cartCount={totalCartCount}
      />

      <CartCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onOpenShop={() => setShopOpen(true)}
      />

      <MenuDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onNavigateSection={(sec) => sceneRef.current?.scrollToSection(sec)}
        onOpenShop={() => setShopOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        cartCount={totalCartCount}
      />
    </>
  );
}
