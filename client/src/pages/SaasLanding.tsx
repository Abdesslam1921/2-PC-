import {
  Boxes,
  CheckCircle2,
  LayoutTemplate,
  LineChart,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Timer,
  TrendingUp,
  Truck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "@/styles/saas-landing.css";

const SIGNUP_HREF = "/login?mode=register";
const LOGIN_HREF = "/login";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function formatNumber(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202F");
}

function Counter({
  end,
  prefix = "",
  suffix = "",
  word,
  motion,
}: {
  end: number;
  prefix?: string;
  suffix?: string;
  word?: string;
  motion: boolean;
}) {
  const [value, setValue] = useState<number | null>(motion ? 0 : end);
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!motion) {
      setValue(end);
      return;
    }
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setValue(end);
      return;
    }
    let raf = 0;
    let started = false;
    const run = () => {
      if (started) return;
      started = true;
      const duration = end > 200 ? 1900 : 1300;
      const t0 = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setValue(Math.round(end * eased));
        if (progress < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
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
      cancelAnimationFrame(raf);
    };
  }, [end, motion]);

  const display =
    word && value !== null && value >= end
      ? word
      : `${prefix}${formatNumber(value ?? 0)}${suffix}`;

  return (
    <b ref={ref} className="sl-count">
      {display}
    </b>
  );
}

const whyCards = [
  {
    icon: ShieldCheck,
    title: "هوية محمية",
    text: "ختمك، ألوانك، وتوقيعك. لا يشبه أحدًا غيرك.",
  },
  {
    icon: Truck,
    title: "توصيل محلّي",
    text: "ربط مباشر مع شركات التوصيل المحلية، والطلب يخرج بضغطة.",
  },
  {
    icon: Timer,
    title: "صفحة سريعة",
    text: "هبوط خفيف للموبايل. الزبون يطلب قبل ما يملّ الانتظار.",
  },
];

const steps = [
  {
    num: "01",
    title: "سمِّ دارك",
    text: "اختر اسم المتجر كما توقيعك على الواجهة.",
  },
  {
    num: "02",
    title: "ضع قطعتك الأولى",
    text: "صورة، سعر، جملة صادقة. يكفي لتفتح الباب.",
  },
  {
    num: "03",
    title: "شارك الرابط",
    text: "زبونك يدخل بهدوء… ويطلب دون ضجيج.",
  },
];

const craftCards = [
  {
    icon: LayoutTemplate,
    title: "صفحات هبوط متعددة",
    text: "كل عرض بصفحة وتتبّع خاص. جرّب نيشات من حساب واحد.",
  },
  {
    icon: LineChart,
    title: "تتبّع التحويل",
    text: "تتبّع هادئ لكل حملة. كل صفحة هبوط تحمل ختم إعلانها.",
  },
  {
    icon: Truck,
    title: "شركات التوصيل",
    text: "ربط جاهز. حوّل السلة إلى إرسالية دون نسخ أرقام يدويًا.",
  },
  {
    icon: ShieldCheck,
    title: "حماية الطلب الوهمي",
    text: "فلتر هادئ للطلبات المشبوهة قبل ما تضيّع وقت الموزّع.",
  },
  {
    icon: Boxes,
    title: "مخزون ومتغيرات",
    text: "مقاس، لون، كمية. SKU مرتّب من أول قطعة.",
  },
  {
    icon: Smartphone,
    title: "تطبيق جوّال",
    text: "الطلبيات في جيبك. تؤكّد وأنت في الورشة.",
  },
];

const plans = [
  {
    name: "بذرة",
    price: "0",
    who: "للبداية الصادقة",
    items: [
      "متجر واحد · 12 منتجًا",
      "صفحة هبوط واحدة",
      "ربط توصيل أساسي",
      "عمولة 0٪ على أول شهر",
    ],
    cta: "ابدأ مجانًا",
    featured: false,
  },
  {
    name: "ورشة",
    price: "2 900",
    who: "للحرفي الذي يبيع بانتظام",
    items: [
      "منتجات بلا حد عملي",
      "هبوط متعدد + تتبّع",
      "تنبيهات الطلبات",
      "دعم عبر الرسائل",
    ],
    cta: "اختر الورشة",
    featured: false,
  },
  {
    name: "دار",
    price: "6 400",
    who: "للعلامة التي تُرى",
    items: [
      "نطاق باسمك + ثيمات",
      "تحليلات أوضح وحماية وهمي",
      "رفع مبيعات عبر العرض الإضافي",
      "أولوية في الدعم",
    ],
    cta: "افتح الدار",
    featured: true,
  },
  {
    name: "إرث",
    price: "14 800",
    who: "للبيوت التي تُورَّث",
    items: [
      "متاجر متعددة + فريق",
      "سقوف وتقارير حسب الدار",
      "تخصيص هوية أعمق",
      "مدير حساب خاص",
    ],
    cta: "تحدث معنا",
    featured: false,
  },
];

const voices = [
  {
    stat: "+1 000 طلب / شهر",
    quote:
      "«الواجهة بسيطة وسريعة بزاف. الطلب يروح للتوصيل بضغطة، وما ضيّعتش وقتي في نسخ الأرقام.»",
    cite: "أميرة · وهران",
  },
  {
    stat: "جودة صفحة ~90",
    quote:
      "«أول علامة إنّي بدّلت صح: صفحة البيع خفيفة، والزبون يطلب قبل ما يخرج.»",
    cite: "ياسين · قسنطينة",
  },
  {
    stat: "4 أشهر… وما رجعتش",
    quote:
      "«جرّيت أسبوع، وليت في شهر. الدعم يرجع بسرعة، وكل صفحة بهويتها وتتبّعها.»",
    cite: "نورة · الجزائر",
  },
];

const faqs = [
  {
    q: "هل أقدر نبدأ بدون بطاقة؟",
    a: "نعم. إنشاء الحساب مجاني ولا يتطلب بطاقة.",
    open: true,
  },
  {
    q: "نقدر نبدّل الخطة لاحقًا؟",
    a: "الخطط معروضة للعرض فقط حاليًا، ولا يتم تفعيل أي اشتراك أو دفع.",
  },
  {
    q: "الواجهة تتبدّل مع الخطط؟",
    a: "الهوية واحدة. الخطط تضيف أدوات، لا تغيّر روح الدار.",
  },
  {
    q: "واش التوصيل؟ نقدر نربط شركة توصيل؟",
    a: "نعم. تربط شركة التوصيل المحلية وتحوّل الطلب بضغطة، دون ملف Excel يدوي.",
  },
  {
    q: "نقدر ندير أكثر من صفحة هبوط وتتبّع؟",
    a: "كل عرض بصفحة هبوط وتتبّع خاص. حساب واحد لأكثر من نيش.",
  },
];

export default function SaasLanding() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [motion] = useState<boolean>(() => !prefersReducedMotion());

  useEffect(() => {
    if (!motion) return;
    const root = rootRef.current;
    if (!root) return;
    if (typeof IntersectionObserver === "undefined") {
      root
        .querySelectorAll<HTMLElement>("[data-reveal]")
        .forEach(node => node.classList.add("is-in"));
      return;
    }
    const nodes = root.querySelectorAll<HTMLElement>("[data-reveal]");
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    nodes.forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [motion]);

  useEffect(() => {
    if (motion) return;
    // Reduced motion: make sure every section is visible immediately.
    const root = rootRef.current;
    root
      ?.querySelectorAll<HTMLElement>("[data-reveal]")
      .forEach(node => node.classList.add("is-in"));
  }, [motion]);

  return (
    <div
      ref={rootRef}
      dir="rtl"
      className={`sl-page ${motion ? "sl-js" : ""}`}
      lang="ar"
      data-saas-landing="true"
    >
      <div className="sl-aurora" aria-hidden="true">
        <span className="sl-orb sl-orb-1" />
        <span className="sl-orb sl-orb-2" />
        <span className="sl-orb sl-orb-3" />
      </div>
      <div className="sl-pattern" aria-hidden="true" />
      <div className="sl-grain" aria-hidden="true" />

      <header className="sl-nav">
        <div className="sl-container sl-nav-inner">
          <a className="sl-brand" href="/" aria-label="أتيليه عبد السلام — الرئيسية">
            <span className="sl-seal" aria-hidden="true">
              ع
            </span>
            <span>أتيليه عبد السلام</span>
          </a>
          <nav className="sl-nav-links" aria-label="القائمة">
            <a href="#why">لماذا نحن</a>
            <a href="#craft">أدوات الدار</a>
            <a href="#plans">الخطط</a>
            <a href="#voices">آراء</a>
          </nav>
          <a className="sl-nav-cta" href={LOGIN_HREF}>
            تسجيل الدخول
          </a>
        </div>
      </header>

      <main>
        <section className="sl-hero">
          <div className="sl-container sl-hero-grid">
            <div className="sl-hero-copy">
              <p className="sl-mark" data-reveal>
                <span className="sl-star" aria-hidden="true" />
                أتيليه عبد السلام
                <span className="sl-star" aria-hidden="true" />
              </p>
              <h1 data-reveal>
                متجرك يبدأ بهدوء…
                <br />
                ويبيع من أول صفحة
              </h1>
              <p className="sl-lede" data-reveal>
                هوية خاصة، صفحة هبوط سريعة، وطلب يروح لشركة التوصيل بضغطة.
                منصة جزائرية للتاجر اللي يحب يبيع بلا ضجيج.
              </p>
              <div className="sl-hero-actions" data-reveal>
                <a className="sl-btn-pri" href={SIGNUP_HREF}>
                  افتح متجرك مجانًا
                </a>
                <a className="sl-btn-ghost" href="/store">
                  شاهد واجهة المتجر
                </a>
              </div>
              <p className="sl-hero-note" data-reveal>
                بدون بطاقة · توصيل محلّي · تتبّع لكل صفحة
              </p>
            </div>

            <aside
              className="sl-stage"
              aria-label="معاينة متجر"
              data-reveal
            >
              <div className="sl-stage-bar">
                <span />
                <span />
                <span />
                <em>dar-selma.atelier.dz</em>
              </div>
              <div className="sl-stage-shot">
                <div className="sl-shot-img" aria-hidden="true">
                  <svg viewBox="0 0 120 120" fill="none">
                    <path
                      d="M60 22a8 8 0 1 1 0 16 8 8 0 0 1 0-16Z"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <path
                      d="M60 30v6M36 54l24-18 24 18M40 52v42h40V52M50 52v14h20V52"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <div className="sl-shot-meta">
                  <b>عباية حرير — وهران</b>
                  <span>8 900 دج · توصيل 48س</span>
                  <button type="button" tabIndex={-1}>
                    اطلب الآن
                  </button>
                </div>
              </div>
              <div className="sl-stage-toast">طلب جديد · COD</div>
            </aside>
          </div>
        </section>

        <div className="sl-marquee" aria-hidden="true">
          <div className="sl-marquee-track">
            {[0, 1].map(loop => (
              <span className="sl-marquee-group" key={loop}>
                <span>أتيليه عبد السلام</span>
                <span>توصيل بضغطة</span>
                <span>صفحة سريعة</span>
                <span>تتبّع لكل حملة</span>
              </span>
            ))}
          </div>
        </div>

        <section className="sl-strip" id="stats" aria-label="أرقام الأتيليه">
          <div className="sl-container sl-strip-grid">
            <div data-reveal>
              <Counter end={1200} prefix="+" motion={motion} />
              <span>تاجر هادئ</span>
            </div>
            <div data-reveal>
              <Counter end={90} prefix="~" motion={motion} />
              <span>جودة صفحة البيع</span>
            </div>
            <div data-reveal>
              <Counter end={1000} suffix="+" motion={motion} />
              <span>طلب/شهر عند دور ناضجة</span>
            </div>
            <div data-reveal>
              <Counter end={1} word="ضغطة" motion={motion} />
              <span>تحويل الطلب للتوصيل</span>
            </div>
          </div>
        </section>

        <section className="sl-section" id="why">
          <div className="sl-container">
            <p className="sl-kicker" data-reveal>
              لماذا الأتيليه
            </p>
            <h2 data-reveal>ليس متجرًا جاهزًا. دارٌ تُخاط على مقاسك.</h2>
            <div className="sl-why-grid">
              {whyCards.map(card => {
                const Icon = card.icon;
                return (
                  <article className="sl-card sl-cornered" key={card.title} data-reveal>
                    <div className="sl-ico" aria-hidden="true">
                      <Icon />
                    </div>
                    <h3>{card.title}</h3>
                    <p>{card.text}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="sl-section sl-steps" id="steps">
          <div className="sl-container">
            <p className="sl-kicker" data-reveal>
              ثلاث خطوات
            </p>
            <h2 data-reveal>من الاسم… إلى أول دينار</h2>
            <ol className="sl-steps-list">
              {steps.map(step => (
                <li key={step.num} data-reveal>
                  <b>{step.num}</b>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="sl-section" id="craft">
          <div className="sl-container">
            <p className="sl-kicker" data-reveal>
              أدوات الدار
            </p>
            <h2 data-reveal>
              كل ما يحتاجه التاجر الجزائري… في إيقاع واحد
            </h2>
            <p className="sl-sub" data-reveal>
              مستوحى من سوقنا: هبوط، تتبّع، توصيل، وحماية الطلب الوهمي.
            </p>
            <div className="sl-craft-grid">
              {craftCards.map(card => {
                const Icon = card.icon;
                return (
                  <article className="sl-card sl-cornered" key={card.title} data-reveal>
                    <div className="sl-ico" aria-hidden="true">
                      <Icon />
                    </div>
                    <h3>{card.title}</h3>
                    <p>{card.text}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="sl-section sl-plans" id="plans">
          <div className="sl-container">
            <p className="sl-kicker" data-reveal>
              الخطط الأربع
            </p>
            <h2 data-reveal>اختر إيقاع نموّك</h2>
            <p className="sl-sub" data-reveal>
              الأسعار بالدينار الجزائري · معروضة للعرض فقط حاليًا
            </p>
            <div className="sl-plans-note" role="note" data-reveal>
              الخطط في هذه الصفحة صناديق عرض فقط: لا يوجد دفع ولا اشتراك ولا
              تفعيل تلقائي. كل الأزرار تنقلك إلى إنشاء حساب.
            </div>
            <div className="sl-plan-grid">
              {plans.map(plan => (
                <article
                  className={`sl-card sl-plan sl-cornered${plan.featured ? " is-star" : ""}`}
                  key={plan.name}
                  data-reveal
                >
                  {plan.featured && <span className="sl-ribbon">الأكثر هدوءًا</span>}
                  <p className="sl-plan-name">{plan.name}</p>
                  <p className="sl-price">
                    {plan.price} <small>دج / شهر</small>
                  </p>
                  <p className="sl-plan-who">{plan.who}</p>
                  <ul>
                    {plan.items.map(item => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <a
                    className={plan.featured ? "sl-btn-pri" : "sl-btn-ghost"}
                    href={SIGNUP_HREF}
                  >
                    {plan.cta}
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="sl-section sl-voices" id="voices">
          <div className="sl-container">
            <p className="sl-kicker" data-reveal>
              من داخل الدار
            </p>
            <h2 data-reveal>كلمات وصلتنا بهدوء</h2>
            <div className="sl-voice-grid">
              {voices.map(voice => (
                <blockquote className="sl-card sl-cornered" key={voice.cite} data-reveal>
                  <p className="sl-stat">{voice.stat}</p>
                  <p>{voice.quote}</p>
                  <cite>{voice.cite}</cite>
                </blockquote>
              ))}
            </div>
          </div>
        </section>

        <section className="sl-section sl-ask" id="ask">
          <div className="sl-container sl-ask-inner">
            <p className="sl-kicker" data-reveal>
              أسئلة هادئة
            </p>
            <h2 data-reveal>قبل أن تختار</h2>
            <div className="sl-faq">
              {faqs.map(faq => (
                <details key={faq.q} open={faq.open} data-reveal>
                  <summary>{faq.q}</summary>
                  <p>{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="sl-finale">
          <div className="sl-container sl-finale-inner">
            <span className="sl-seal sl-seal-big" aria-hidden="true" data-reveal>
              ع
            </span>
            <h2 data-reveal>
              كل متجر عظيم يبدأ بهدوء… وخطوة واحدة صادقة
            </h2>
            <a className="sl-btn-pri" href={SIGNUP_HREF} data-reveal>
              أنشئ متجرك الآن
            </a>
          </div>
        </section>
      </main>

      <footer className="sl-foot">
        <div className="sl-container">
          <svg
            className="sl-flourish"
            viewBox="0 0 640 40"
            fill="none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="slFade" x1="0" y1="0" x2="640" y2="0">
                <stop offset="0" stopColor="#f5b13d" />
                <stop offset="0.5" stopColor="#14b8a6" />
                <stop offset="1" stopColor="#f5b13d" />
              </linearGradient>
            </defs>
            <path
              d="M8 28 C 90 6, 170 34, 250 20 C 330 6, 380 34, 452 20 C 512 8, 560 30, 632 16"
              stroke="url(#slFade)"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <p className="sl-sig-name">Abdesslam Bouferkas</p>
          <p className="sl-sig-note">صُنع خصيصًا لك · نسخة خاصة</p>
          <p className="sl-foot-links">
            <a href={LOGIN_HREF}>اللوحة</a>
            <a href="/templates">القوالب</a>
            <a href="/store">المتجر</a>
            <a href="#plans">الخطط</a>
          </p>
        </div>
      </footer>
    </div>
  );
}
