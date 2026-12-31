import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import "@/styles/saas-landing.css";

const SIGNUP_HREF = "/login?mode=register";
const LOGIN_HREF = "/login";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function formatNum(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
}

function Counter({
  end,
  prefix = "",
  suffix = "",
  word,
  delay = 0,
  motion,
}: {
  end: number;
  prefix?: string;
  suffix?: string;
  word?: string;
  delay?: number;
  motion: boolean;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [value, setValue] = useState(motion ? 0 : end);
  const [phase, setPhase] = useState<"idle" | "counting" | "counted">(
    motion ? "idle" : "counted"
  );

  useEffect(() => {
    if (!motion) {
      setValue(end);
      setPhase("counted");
      return;
    }
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setValue(end);
      setPhase("counted");
      return;
    }
    let raf = 0;
    let timer = 0;
    let started = false;
    const run = () => {
      if (started) return;
      started = true;
      const duration = end > 200 ? 2200 : 1600;
      timer = window.setTimeout(() => {
        setPhase("counting");
        const t0 = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - t0) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          const val = Math.round(end * eased);
          setValue(val);
          if (p < 1) {
            raf = requestAnimationFrame(tick);
          } else {
            setValue(end);
            setPhase("counted");
          }
        };
        raf = requestAnimationFrame(tick);
      }, delay);
    };
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            run();
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.35 }
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [delay, end, motion]);

  const text =
    word && value >= end && phase === "counted"
      ? word
      : `${prefix}${formatNum(value)}${suffix}`;

  return (
    <b ref={ref} className={`count ${phase}`}>
      {text}
    </b>
  );
}

export default function SaasLanding() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [motion] = useState<boolean>(() => !prefersReducedMotion());
  const [gate, setGate] = useState<boolean>(motion);
  const [gateOpen, setGateOpen] = useState<boolean>(!motion);
  const [heroReady, setHeroReady] = useState<boolean>(!motion);

  // Gate: open automatically, then remove from DOM. CSS also hides it as a
  // fallback if timers are interrupted, and click/keyboard skip it instantly.
  useEffect(() => {
    if (!motion || !gate) return;
    const openTimer = window.setTimeout(() => {
      setGateOpen(true);
      setHeroReady(true);
    }, 1400);
    const hideTimer = window.setTimeout(() => setGate(false), 2700);
    return () => {
      window.clearTimeout(openTimer);
      window.clearTimeout(hideTimer);
    };
  }, [gate, motion]);

  const skipGate = () => {
    if (!gate) return;
    setGateOpen(true);
    setHeroReady(true);
    window.setTimeout(() => setGate(false), 500);
  };

  useEffect(() => {
    if (!motion) return;
    const root = rootRef.current;
    if (!root) return;
    if (typeof IntersectionObserver === "undefined") {
      root
        .querySelectorAll<HTMLElement>(".reveal")
        .forEach(node => node.classList.add("in"));
      return;
    }
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.16 }
    );
    root
      .querySelectorAll<HTMLElement>(".reveal:not(.in)")
      .forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [motion, heroReady]);

  useEffect(() => {
    if (motion) return;
    const root = rootRef.current;
    root
      ?.querySelectorAll<HTMLElement>(".reveal, .hero-in")
      .forEach(node => node.classList.add("in"));
  }, [motion]);

  const onGateKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      event.key === "Enter" ||
      event.key === " " ||
      event.key === "Escape"
    ) {
      event.preventDefault();
      skipGate();
    }
  };

  return (
    <div
      ref={rootRef}
      dir="rtl"
      lang="ar"
      className={`lp-root${motion ? " lp-motion" : ""}`}
      data-saas-landing="true"
    >
      {gate && (
        <div
          className={`gate${gateOpen ? " is-open" : ""}`}
          role="button"
          tabIndex={0}
          aria-label="تخطّي المقدمة"
          onClick={skipGate}
          onKeyDown={onGateKey}
        >
          <div className="gate-panel gate-top" />
          <div className="gate-panel gate-bot" />
          <div className="gate-mark">
            <span className="seal gate-seal" aria-hidden="true">
              ع
            </span>
            <p>أتيليه عبد السلام</p>
          </div>
        </div>
      )}

      <div className="aurora" aria-hidden="true">
        <span className="orb orb-1" />
        <span className="orb orb-2" />
        <span className="orb orb-3" />
      </div>
      <div className="zellige" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />
      <div className="gold-dust" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>

      <header className="nav">
        <a className="brand" href="/">
          <span className="seal">ع</span>
          <span>أتيليه عبد السلام</span>
        </a>
        <nav className="nav-links" aria-label="القائمة">
          <a href="#why">لماذا نحن</a>
          <a href="#craft">أدوات الدار</a>
          <a href="#plans">الخطط</a>
          <a href="#voices">آراء</a>
        </nav>
        <a className="nav-cta" href={LOGIN_HREF}>
          لوحة التحكم
        </a>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className={`atelier-mark hero-in${heroReady ? " in" : ""}`}>
              <span className="star" />
              أتيليه عبد السلام
              <span className="star" />
            </p>
            <h1 className={`hero-in d1${heroReady ? " in" : ""}`}>
              متجرك يبدأ بهدوء…
              <br />
              ويبيع من أول صفحة
            </h1>
            <p className={`lede hero-in d2${heroReady ? " in" : ""}`}>
              هوية خاصة، صفحة هبوط سريعة، وطلب يروح لشركة التوصيل بضغطة. منصة
              جزائرية للتاجر اللي يحب يبيع بلا ضجيج.
            </p>
            <div className={`hero-actions hero-in d3${heroReady ? " in" : ""}`}>
              <a className="btn-pri" href="#plans">
                افتح متجرك مجانًا
              </a>
              <a className="btn-ghost" href="/store">
                شاهد واجهة المتجر
              </a>
            </div>
            <p className={`hero-note hero-in d4${heroReady ? " in" : ""}`}>
              بدون بطاقة · توصيل محلّي · بيكسل لكل صفحة
            </p>
          </div>
          <aside
            className={`hero-stage hero-in d2${heroReady ? " in" : ""}`}
            aria-label="معاينة متجر"
          >
            <div className="stage-bar">
              <span />
              <span />
              <span />
              <em>dar-selma.atelier.dz</em>
            </div>
            <div className="stage-shot">
              <div className="shot-img" />
              <div className="shot-meta">
                <b>عباية حرير — وهران</b>
                <span>8 900 دج · توصيل 48س</span>
                <button type="button" tabIndex={-1}>
                  اطلب الآن
                </button>
              </div>
            </div>
            <div className="stage-toast">طلب جديد · ياليدين</div>
          </aside>
        </section>

        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">
            <span>أتيليه عبد السلام</span>
            <span>توصيل بضغطة</span>
            <span>صفحة سريعة</span>
            <span>بيكسل لكل عرض</span>
            <span>أتيليه عبد السلام</span>
            <span>توصيل بضغطة</span>
            <span>صفحة سريعة</span>
            <span>بيكسل لكل عرض</span>
          </div>
        </div>

        <section
          className="strip reveal"
          id="stats"
          aria-label="أرقام الأتيليه"
        >
          <div>
            <Counter end={1200} prefix="+" delay={180} motion={motion} />
            <span>تاجر هادئ</span>
          </div>
          <div>
            <Counter end={90} prefix="~" delay={400} motion={motion} />
            <span>جودة صفحة البيع</span>
          </div>
          <div>
            <Counter end={1000} suffix="+" delay={620} motion={motion} />
            <span>طلب/شهر عند دور ناضجة</span>
          </div>
          <div>
            <Counter end={1} word="ضغطة" delay={840} motion={motion} />
            <span>تحويل الطلب للتوصيل</span>
          </div>
        </section>

        <section className="why" id="why">
          <p className="kicker reveal">لماذا الأتيليه</p>
          <h2 className="reveal d1">ليس متجرًا جاهزًا. دارٌ تُخاط على مقاسك.</h2>
          <div className="why-grid">
            <article className="card reveal">
              <span className="corner c-tl" />
              <span className="corner c-br" />
              <div className="ico">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M12 3 4 7v6c0 5 3.4 7.8 8 9 4.6-1.2 8-4 8-9V7l-8-4Z" />
                </svg>
              </div>
              <h3>هوية محمية</h3>
              <p>ختمك، ألوانك، وتوقيعك. لا يشبه أحدًا غيرك.</p>
            </article>
            <article className="card reveal d1">
              <span className="corner c-tl" />
              <span className="corner c-br" />
              <div className="ico">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M3 7h18" />
                  <path d="M5 7v11h14V7" />
                  <path d="M9 11h6" />
                </svg>
              </div>
              <h3>توصيل محلّي</h3>
              <p>ياليدين، ZR… الطلب يخرج لشركة التوصيل بضغطة.</p>
            </article>
            <article className="card reveal d2">
              <span className="corner c-tl" />
              <span className="corner c-br" />
              <div className="ico">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="12" cy="12" r="8" />
                  <path d="M12 8v4l3 2" />
                </svg>
              </div>
              <h3>صفحة سريعة</h3>
              <p>هبوط خفيف للموبايل. الزبون يطلب قبل ما يملّ الانتظار.</p>
            </article>
          </div>
        </section>

        <section className="steps" id="steps">
          <p className="kicker reveal">ثلاث خطوات</p>
          <h2 className="reveal d1">من الاسم… إلى أول دينار</h2>
          <ol>
            <li className="reveal">
              <b>01</b>
              <h3>سمِّ دارك</h3>
              <p>اختر اسم المتجر كما توقيعك على الواجهة.</p>
            </li>
            <li className="reveal d1">
              <b>02</b>
              <h3>ضع قطعتك الأولى</h3>
              <p>صورة، سعر، جملة صادقة. يكفي لتفتح الباب.</p>
            </li>
            <li className="reveal d2">
              <b>03</b>
              <h3>شارك الرابط</h3>
              <p>زبونك يدخل بهدوء… ويطلب دون ضجيج.</p>
            </li>
          </ol>
        </section>

        <section className="craft" id="craft">
          <p className="kicker reveal">أدوات الدار</p>
          <h2 className="reveal d1">
            كل ما يحتاجه التاجر الجزائري… في إيقاع واحد
          </h2>
          <p className="sub reveal d2">
            مستوحى من سوقنا: هبوط، بيكسل، توصيل، وحماية الطلب الوهمي.
          </p>
          <div className="craft-grid">
            <article className="card reveal">
              <span className="corner c-tl" />
              <span className="corner c-br" />
              <div className="ico">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="4" y="5" width="16" height="14" rx="2" />
                  <path d="M4 10h16" />
                </svg>
              </div>
              <h3>صفحات هبوط متعددة</h3>
              <p>كل عرض بصفحة وبيكسل خاص. جرّب نيشات من حساب واحد.</p>
            </article>
            <article className="card reveal d1">
              <span className="corner c-tl" />
              <span className="corner c-br" />
              <div className="ico">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M5 19V8l7-4 7 4v11" />
                  <path d="M9 19v-6h6v6" />
                </svg>
              </div>
              <h3>بيكسل ميتا وتيك توك</h3>
              <p>تتبّع التحويل بهدوء. كل صفحة هبوط تحمل ختم إعلانها.</p>
            </article>
            <article className="card reveal d2">
              <span className="corner c-tl" />
              <span className="corner c-br" />
              <div className="ico">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M4 17h16v3H4z" />
                  <path d="M7 17V7h10l3 5v5" />
                </svg>
              </div>
              <h3>شركات التوصيل</h3>
              <p>ربط جاهز. حوّل السلة إلى إرسالية دون نسخ أرقام يدويًا.</p>
            </article>
            <article className="card reveal">
              <span className="corner c-tl" />
              <span className="corner c-br" />
              <div className="ico">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M12 3 4 7v6c0 5 3.4 7.8 8 9 4.6-1.2 8-4 8-9V7l-8-4Z" />
                  <path d="M9 12l2 2 4-4" />
                </svg>
              </div>
              <h3>حماية الطلب الوهمي</h3>
              <p>فلتر هادئ للطلبات المشبوهة قبل ما تضيّع وقت الموزّع.</p>
            </article>
            <article className="card reveal d1">
              <span className="corner c-tl" />
              <span className="corner c-br" />
              <div className="ico">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M4 7h16v12H4z" />
                  <path d="M8 7V5h8v2" />
                  <path d="M8 12h8" />
                </svg>
              </div>
              <h3>مخزون ومتغيرات</h3>
              <p>مقاس، لون، كمية. SKU مرتّب من أول قطعة.</p>
            </article>
            <article className="card reveal d2">
              <span className="corner c-tl" />
              <span className="corner c-br" />
              <div className="ico">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="7" y="3" width="10" height="18" rx="2" />
                  <path d="M11 6h2" />
                </svg>
              </div>
              <h3>تطبيق جوّال</h3>
              <p>الطلبيات في جيبك. تؤكّد وأنت في الورشة.</p>
            </article>
          </div>
        </section>

        <section className="plans" id="plans">
          <p className="kicker reveal">الخطط الأربع</p>
          <h2 className="reveal d1">اختر إيقاع نموّك</h2>
          <p className="sub reveal d2">
            الأسعار بالدينار الجزائري · معروضة للعرض فقط حاليًا
          </p>
          <p className="plans-note reveal d2">
            الخطط صناديق عرض فقط — لا يوجد دفع أو اشتراك أو تفعيل تلقائي حاليًا.
          </p>

          <div className="plan-grid">
            <article className="plan reveal">
              <span className="corner c-tl" />
              <span className="corner c-br" />
              <p className="plan-name">بذرة</p>
              <p className="price">
                0 <small>دج / شهر</small>
              </p>
              <p className="plan-who">للبداية الصادقة</p>
              <ul>
                <li>متجر واحد · 12 منتجًا</li>
                <li>صفحة هبوط واحدة</li>
                <li>ربط توصيل أساسي</li>
                <li>عمولة 0٪ على أول شهر</li>
              </ul>
              <a className="btn-ghost" href={SIGNUP_HREF}>
                ابدأ مجانًا
              </a>
            </article>

            <article className="plan reveal d1">
              <span className="corner c-tl" />
              <span className="corner c-br" />
              <p className="plan-name">ورشة</p>
              <p className="price">
                2 900 <small>دج / شهر</small>
              </p>
              <p className="plan-who">للحرفي الذي يبيع بانتظام</p>
              <ul>
                <li>منتجات بلا حد عملي</li>
                <li>هبوط متعدد + بيكسل</li>
                <li>تنبيهات الطلبات</li>
                <li>دعم عبر الرسائل</li>
              </ul>
              <a className="btn-ghost" href={SIGNUP_HREF}>
                اختَر الورشة
              </a>
            </article>

            <div className="plan-reveal reveal d2">
            <article className="plan is-star">
              <p className="ribbon">الأكثر هدوءًا</p>
              <span className="corner c-tl" />
              <span className="corner c-tr" />
              <span className="corner c-bl" />
              <span className="corner c-br" />
              <p className="plan-name">دار</p>
              <p className="price">
                6 400 <small>دج / شهر</small>
              </p>
              <p className="plan-who">للعلامة التي تُرى</p>
              <ul>
                <li>نطاق باسمك + ثيمات</li>
                <li>تحليلات أوضح وحماية وهمي</li>
                <li>رفع مبيعات عبر العرض الإضافي</li>
                <li>أولوية في الدعم</li>
              </ul>
              <a className="btn-pri" href={SIGNUP_HREF}>
                افتح الدار
              </a>
            </article>
            </div>

            <article className="plan reveal d3">
              <span className="corner c-tl" />
              <span className="corner c-br" />
              <p className="plan-name">إرث</p>
              <p className="price">
                14 800 <small>دج / شهر</small>
              </p>
              <p className="plan-who">للبيوت التي تُورَّث</p>
              <ul>
                <li>متاجر متعددة + فريق</li>
                <li>سقوف وتقارير حسب الدار</li>
                <li>تخصيص هوية أعمق</li>
                <li>مدير حساب خاص</li>
              </ul>
              <a className="btn-ghost" href="#ask">
                تحدث معنا
              </a>
            </article>
          </div>
        </section>

        <section className="voices" id="voices">
          <p className="kicker reveal">من داخل الدار</p>
          <h2 className="reveal d1">كلمات وصلتنا بهدوء</h2>
          <div className="voice-grid">
            <blockquote className="card reveal">
              <p className="stat">+1 000 طلب / شهر</p>
              <p>
                «الواجهة بسيطة وسريعة بزاف. الطلب يروح للتوصيل بضغطة، وما ضيّعتش
                وقتي في نسخ الأرقام.»
              </p>
              <cite>أميرة · وهران</cite>
            </blockquote>
            <blockquote className="card reveal d1">
              <p className="stat">جودة صفحة ~90</p>
              <p>
                «أول علامة إنّي بدّلت صح: صفحة البيع خفيفة، والزبون يطلب قبل ما
                يخرج.»
              </p>
              <cite>ياسين · قسنطينة</cite>
            </blockquote>
            <blockquote className="card reveal d2">
              <p className="stat">4 أشهر… وما رجعتش</p>
              <p>
                «جرّيت أسبوع، وليت في شهر. الدعم يرجع بسرعة، وكل صفحة بهويتها
                وبيكسلها.»
              </p>
              <cite>نورة · الجزائر</cite>
            </blockquote>
          </div>
        </section>

        <section className="ask" id="ask">
          <p className="kicker reveal">أسئلة هادئة</p>
          <h2 className="reveal d1">قبل أن تختار</h2>
          <div className="faq">
            <details open>
              <summary>هل أقدر نبدأ بدون بطاقة؟</summary>
              <p>
                نعم. إنشاء الحساب مجاني ولا يتطلب بطاقة، والخطط معروضة حاليًا
                للعرض فقط.
              </p>
            </details>
            <details>
              <summary>نقدر نبدّل الخطة لاحقًا؟</summary>
              <p>
                الخطط غير مفعّلة حاليًا؛ عند إتاحتها تقدر تبدّل الخطة والمتجر يبقى
                كما هو.
              </p>
            </details>
            <details>
              <summary>الواجهة تتبدّل مع الخطط؟</summary>
              <p>الهوية واحدة. الخطط تضيف أدوات، لا تغيّر روح الدار.</p>
            </details>
            <details>
              <summary>وين تروح فلوسي؟</summary>
              <p>
                لا توجد معاملات دفع حاليًا والخطط للعرض فقط. عند تفعيل الدفع
                مستقبلًا تدخل المبيعات حسابك مباشرة، ولا نمسكها كوسيط دائم.
              </p>
            </details>
            <details>
              <summary>واش التوصيل؟ نربط ياليدين وZR؟</summary>
              <p>
                نعم. تربط شركة التوصيل وتحوّل الطلب بضغطة، دون ملف Excel يدوي.
              </p>
            </details>
            <details>
              <summary>نقدر ندير أكثر من صفحة هبوط وبيكسل؟</summary>
              <p>
                نعم: كل عرض بصفحة وبيكسل ميتا أو تيك توك. حساب واحد لأكثر من نيش.
              </p>
            </details>
          </div>
        </section>

        <section className="finale">
          <div className="reveal">
            <span className="seal big">ع</span>
          </div>
          <h2 className="reveal d1">
            كل متجر عظيم يبدأ بهدوء… وخطوة واحدة صادقة
          </h2>
          <a className="btn-pri reveal d2" href={SIGNUP_HREF}>
            أنشئ متجرك الآن
          </a>
        </section>
      </main>

      <footer className="foot">
        <svg
          className="sig-flourish"
          viewBox="0 0 640 40"
          fill="none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M8 28 C 90 6, 170 34, 250 20 C 330 6, 380 34, 452 20 C 512 8, 560 30, 632 16"
            stroke="url(#sigFade)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id="sigFade" x1="0" y1="0" x2="640" y2="0">
              <stop offset="0" stopColor="#f5b13d" />
              <stop offset="0.5" stopColor="#14b8a6" />
              <stop offset="1" stopColor="#f5b13d" />
            </linearGradient>
          </defs>
        </svg>
        <p className="sig-name">Abdesslam Bouferkas</p>
        <p className="sig-note">صُنع خصيصًا لك · نسخة خاصة</p>
        <p className="links">
          <a href={LOGIN_HREF}>اللوحة</a>
          <a href="/templates">القوالب</a>
          <a href="/store">المتجر</a>
          <a href="#plans">الخطط</a>
        </p>
      </footer>
    </div>
  );
}
