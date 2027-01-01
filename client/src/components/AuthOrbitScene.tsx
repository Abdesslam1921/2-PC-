import {
  CheckCircle2,
  LayoutTemplate,
  ShieldCheck,
  ShoppingBag,
  Store,
  TrendingUp,
  Truck,
} from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";
import { useLanguage } from "@/i18n/LanguageContext";

export type AuthSceneField = "name" | "email" | "password" | null;

type StationDef = {
  id: string;
  titleKey: string;
  subtitleKey: string;
  subtitleLineKeys?: string[];
  field?: Exclude<AuthSceneField, null>;
  side: "left" | "right";
  top: string;
  w: number;
  depth: number;
  icon: typeof Store;
  className: string;
  bars?: boolean;
};

const STATIONS: StationDef[] = [
  {
    id: "identity",
    titleKey: "common.authScene.identity.title",
    subtitleKey: "common.authScene.identity.subtitle",
    field: "password",
    side: "left",
    top: "9%",
    w: 184,
    depth: 0.8,
    icon: ShieldCheck,
    className: "auth-station--identity",
  },
  {
    id: "store",
    titleKey: "common.authScene.store.title",
    subtitleKey: "common.authScene.store.subtitle",
    field: "name",
    side: "right",
    top: "13%",
    w: 206,
    depth: 1.4,
    icon: Store,
    className: "auth-station--store",
  },
  {
    id: "order",
    titleKey: "common.authScene.order.title",
    subtitleKey: "common.authScene.order.subtitle",
    subtitleLineKeys: [
      "common.authScene.order.line1",
      "common.authScene.order.line2",
    ],
    side: "left",
    top: "35%",
    w: 204,
    depth: 1.9,
    icon: ShoppingBag,
    className: "auth-station--order",
  },
  {
    id: "confirmed",
    titleKey: "common.authScene.confirmed.title",
    subtitleKey: "common.authScene.confirmed.subtitle",
    field: "email",
    side: "right",
    top: "46%",
    w: 190,
    depth: 1.0,
    icon: CheckCircle2,
    className: "auth-station--confirmed",
  },
  {
    id: "shipped",
    titleKey: "common.authScene.shipped.title",
    subtitleKey: "common.authScene.shipped.subtitle",
    side: "left",
    top: "63%",
    w: 190,
    depth: 1.6,
    icon: Truck,
    className: "auth-station--shipped",
  },
  {
    id: "profit",
    titleKey: "common.authScene.profit.title",
    subtitleKey: "common.authScene.profit.subtitle",
    side: "right",
    top: "74%",
    w: 218,
    depth: 1.1,
    icon: TrendingUp,
    className: "auth-station--profit",
    bars: true,
  },
];

const SEGMENTS: Array<{
  id: string;
  field?: Exclude<AuthSceneField, null>;
  d: string;
}> = [
  {
    id: "lead-identity",
    field: "password",
    d: "M 40 100 C 120 94, 230 108, 305 123",
  },
  {
    id: "identity-store",
    field: "name",
    d: "M 305 123 C 420 95, 550 140, 700 148 C 830 155, 970 145, 1095 163",
  },
  {
    id: "store-order",
    d: "M 1095 163 C 970 240, 800 330, 700 350 C 600 368, 440 365, 305 383",
  },
  {
    id: "order-confirmed",
    field: "email",
    d: "M 305 383 C 440 420, 600 465, 700 475 C 810 485, 970 475, 1095 493",
  },
  {
    id: "confirmed-shipped",
    d: "M 1095 493 C 970 575, 800 630, 700 640 C 600 650, 440 648, 305 663",
  },
  {
    id: "shipped-profit",
    d: "M 305 663 C 440 720, 600 755, 700 763 C 810 770, 970 755, 1095 773",
  },
];

const FULL_PATH = SEGMENTS.map(segment => segment.d).join(" ");

export function AuthOrbitScene({
  activeField,
  motion,
}: {
  activeField: AuthSceneField;
  motion: boolean;
}) {
  const { t } = useLanguage();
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
      <div className="auth-thread" aria-hidden="true">
        <svg
          viewBox="0 0 1400 1000"
          preserveAspectRatio="none"
          focusable="false"
        >
          <defs>
            <linearGradient id="authThreadLit" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#14b8a6" />
              <stop offset="0.5" stopColor="#f5b13d" />
              <stop offset="1" stopColor="#14b8a6" />
            </linearGradient>
          </defs>
          <path id="authJourney" d={FULL_PATH} fill="none" stroke="none" />
          {SEGMENTS.map(segment => {
            const lit = segment.field && activeField === segment.field;
            return (
              <path
                key={segment.id}
                d={segment.d}
                fill="none"
                vectorEffect="non-scaling-stroke"
                className={`auth-thread__seg${lit ? " is-lit" : ""}`}
                data-thread-field={segment.field}
              />
            );
          })}
          {motion && (
            <circle r="4" className="auth-thread__pulse">
              <animateMotion dur="26s" repeatCount="indefinite">
                <mpath href="#authJourney" />
              </animateMotion>
            </circle>
          )}
        </svg>
      </div>

      {STATIONS.map(station => {
        const Icon = station.icon;
        const linked = station.field !== undefined && activeField === station.field;
        const dimmed =
          activeField !== null && station.field !== undefined && !linked;
        return (
          <div
            key={station.id}
            className={`auth-station ${station.side === "left" ? "auth-station--left" : "auth-station--right"} ${station.className}${linked ? " is-linked" : ""}${dimmed ? " is-dimmed" : ""}`}
            style={
              {
                "--depth": station.depth,
                "--w": `${station.w}px`,
                top: station.top,
              } as CSSProperties
            }
            data-linked-field={station.field}
          >
            <div className="auth-station__inner">
              <span className="auth-station__icon">
                <Icon />
              </span>
              <span className="auth-station__text">
                <b>{t(station.titleKey)}</b>
                <small>
                  {station.subtitleLineKeys
                    ? station.subtitleLineKeys.map(lineKey => (
                        <span key={lineKey}>{t(lineKey)}</span>
                      ))
                    : t(station.subtitleKey)}
                </small>
              </span>
              {station.bars && (
                <span className="auth-station__bars" aria-hidden="true">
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

      <div
        className={`auth-station auth-station--right auth-station--template${activeField === "name" ? " is-faded" : ""}`}
        style={
          {
            "--depth": 0.7,
            "--w": "158px",
            top: "24.5%",
          } as CSSProperties
        }
        data-template-station="true"
      >
        <div className="auth-station__inner">
          <span className="auth-station__icon">
            <LayoutTemplate />
          </span>
          <span className="auth-station__text">
            <b>{t("common.authScene.template.title")}</b>
            <small>{t("common.authScene.template.subtitle")}</small>
          </span>
        </div>
      </div>
    </div>
  );
}

const MOBILE_NODES = [
  { id: "seal", labelKey: "common.authScene.identity.title", field: "password" as const },
  { id: "store", labelKey: "common.authScene.store.title", field: "name" as const },
  { id: "confirmed", labelKey: "common.authScene.confirmed.title", field: "email" as const },
  { id: "shipped", labelKey: "common.authScene.shipped.title", field: null },
];

export function AuthMobileJourney({
  activeField,
}: {
  activeField: AuthSceneField;
}) {
  const { t } = useLanguage();
  return (
    <div className="auth-mobile-journey" aria-hidden="true">
      <svg
        className="auth-mobile-journey__line"
        viewBox="0 0 320 20"
        preserveAspectRatio="none"
        focusable="false"
      >
        <path
          d="M 34 10 H 64"
          className={`auth-mj-seg${activeField === "password" ? " is-lit" : ""}`}
        />
        <path
          d="M 68 10 H 96"
          className={`auth-mj-seg${activeField === "name" ? " is-lit" : ""}`}
        />
        <path
          d="M 112 10 H 168"
          className={`auth-mj-seg${activeField === "email" ? " is-lit" : ""}`}
        />
        <path d="M 184 10 H 286" className="auth-mj-seg" />
      </svg>
      {MOBILE_NODES.map(node => {
        const linked = node.field !== null && activeField === node.field;
        return (
          <div
            key={node.id}
            className={`auth-mj-node${linked ? " is-linked" : ""}${node.id === "seal" ? " auth-mj-node--seal" : ""}`}
          >
            {node.id === "seal" ? (
              <span className="auth-seal auth-seal--small">
                {t("common.avatarFallback")}
              </span>
            ) : (
              <span className="auth-mj-node__icon">
                {node.id === "store" && <Store />}
                {node.id === "confirmed" && <CheckCircle2 />}
                {node.id === "shipped" && <Truck />}
              </span>
            )}
            <small>{t(node.labelKey)}</small>
          </div>
        );
      })}
    </div>
  );
}
