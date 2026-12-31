import {
  CheckCircle2,
  LayoutTemplate,
  ShoppingBag,
  Store,
  TrendingUp,
  Truck,
} from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";

export type AuthSceneField = "name" | "email" | "password" | null;

type SceneCardDef = {
  id: string;
  title: string;
  subtitle: string;
  field?: Exclude<AuthSceneField, null>;
  className: string;
  depth: number;
  icon: typeof Store;
  bars?: boolean;
};

const CARDS: SceneCardDef[] = [
  {
    id: "store",
    title: "متجر جاهز",
    subtitle: "دار سلمى · منشور",
    field: "name",
    className: "auth-scene-card--store",
    depth: 1.5,
    icon: Store,
  },
  {
    id: "order",
    title: "طلب جديد COD",
    subtitle: "عباية حرير · 8 900 دج",
    className: "auth-scene-card--order",
    depth: 2.1,
    icon: ShoppingBag,
  },
  {
    id: "confirmed",
    title: "تم التأكيد",
    subtitle: "COD · 58 ولاية",
    className: "auth-scene-card--confirmed",
    depth: 0.8,
    icon: CheckCircle2,
  },
  {
    id: "shipped",
    title: "خرج للتوصيل",
    subtitle: "في الطريق إلى الزبون",
    className: "auth-scene-card--shipped",
    depth: 1.8,
    icon: Truck,
  },
  {
    id: "template",
    title: "قالب متجر",
    subtitle: "Modern · ألوانك",
    field: "email",
    className: "auth-scene-card--template",
    depth: 1.1,
    icon: LayoutTemplate,
  },
  {
    id: "profit",
    title: "إحصائيات الربح",
    subtitle: "+32% هذا الأسبوع",
    field: "password",
    className: "auth-scene-card--profit",
    depth: 0.9,
    icon: TrendingUp,
    bars: true,
  },
];

export function AuthOrbitScene({
  activeField,
  motion,
}: {
  activeField: AuthSceneField;
  motion: boolean;
}) {
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef(0);

  useEffect(() => {
    if (!motion) return;
    const scene = sceneRef.current;
    if (!scene) return;
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== "mouse") return;
      if (rafRef.current) return;
      const x = (event.clientX / window.innerWidth - 0.5) * 2;
      const y = (event.clientY / window.innerHeight - 0.5) * 2;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        scene.style.setProperty("--px", x.toFixed(3));
        scene.style.setProperty("--py", y.toFixed(3));
      });
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      cancelAnimationFrame(rafRef.current);
    };
  }, [motion]);

  return (
    <div
      ref={sceneRef}
      className="auth-scene"
      aria-hidden="true"
      data-auth-scene="true"
    >
      <div className="auth-scene__wash" />

      <svg
        className="auth-scene__orbits"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <g className="auth-ring auth-ring--1">
          <ellipse
            cx="720"
            cy="450"
            rx="610"
            ry="300"
            fill="none"
            stroke="rgba(15,118,110,0.20)"
            strokeWidth="1.5"
            strokeDasharray="2 10"
            strokeLinecap="round"
          />
          <circle cx="107" cy="450" r="5" fill="rgba(15,118,110,0.55)" />
          <circle cx="1333" cy="450" r="4" fill="rgba(245,177,61,0.85)" />
        </g>
        <g className="auth-ring auth-ring--2">
          <ellipse
            cx="720"
            cy="450"
            rx="470"
            ry="370"
            fill="none"
            stroke="rgba(15,118,110,0.14)"
            strokeWidth="1.2"
          />
          <circle cx="720" cy="80" r="4" fill="rgba(245,177,61,0.8)" />
          <circle cx="720" cy="820" r="4" fill="rgba(15,118,110,0.5)" />
        </g>
        <g className="auth-ring auth-ring--3">
          <ellipse
            cx="720"
            cy="450"
            rx="720"
            ry="210"
            fill="none"
            stroke="rgba(180,83,9,0.14)"
            strokeWidth="1.2"
            strokeDasharray="1 14"
            strokeLinecap="round"
          />
          <circle cx="20" cy="450" r="3.5" fill="rgba(20,184,166,0.7)" />
          <circle cx="1420" cy="450" r="3.5" fill="rgba(180,83,9,0.55)" />
        </g>
      </svg>

      <div className="auth-scene__dots">
        {Array.from({ length: 18 }).map((_, index) => (
          <span
            key={index}
            className={`auth-dot auth-dot--${(index % 4) + 1}`}
            style={
              {
                "--dx": `${(index * 37) % 100}%`,
                "--dy": `${(index * 53 + 11) % 100}%`,
                "--delay": `${(index % 6) * 0.8}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      {CARDS.map(card => {
        const Icon = card.icon;
        const linked = card.field !== undefined && activeField === card.field;
        const dimmed = activeField !== null && card.field !== undefined && !linked;
        return (
          <div
            key={card.id}
            className={`auth-scene-card ${card.className}${linked ? " is-linked" : ""}${dimmed ? " is-dimmed" : ""}`}
            style={{ "--depth": card.depth } as CSSProperties}
            data-linked-field={card.field}
          >
            <div className="auth-scene-card__inner">
              <span className="auth-scene-card__icon">
                <Icon />
              </span>
              <span className="auth-scene-card__text">
                <b>{card.title}</b>
                <small>{card.subtitle}</small>
              </span>
              {card.bars && (
                <span className="auth-scene-card__bars" aria-hidden="true">
                  <i style={{ height: "34%" }} />
                  <i style={{ height: "58%" }} />
                  <i style={{ height: "46%" }} />
                  <i style={{ height: "82%" }} />
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
