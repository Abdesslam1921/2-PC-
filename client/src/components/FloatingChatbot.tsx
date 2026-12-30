import type { Message } from "@/components/AIChatBox";
import { cn } from "@/lib/utils";
import mascotUrl from "@/assets/mascot.svg";
import { MessageCircle, ShieldCheck, X } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { isAiUiEnabled, isBuyerChatUiEnabled } from "@/lib/runtimeFlags";
import { trpc } from "@/lib/trpc";

/**
 * The chat panel pulls Streamdown + mermaid (~230 KB) only when the visitor
 * actually opens it. Keeping it out of the initial storefront chunk matters on
 * the product page, where the widget is always mounted but rarely opened.
 */
const AIChatBox = lazy(() =>
  import("@/components/AIChatBox").then(module => ({
    default: module.AIChatBox,
  }))
);

type ChatAudience = "owner" | "buyer";

const welcomeMessages: Record<ChatAudience, Message> = {
  owner: {
    role: "assistant",
    content:
      "مرحبًا! أنا مساعدك في عبدو ستور. أستطيع مساعدتك في المنتجات والطلبات والتوصيل والربحية والقوالب. ما الذي تريد إنجازه اليوم؟",
  },
  buyer: {
    role: "assistant",
    content:
      "مرحبًا بك! أساعدك في اختيار المنتج المناسب، معرفة السعر والتوفر، أو متابعة خطوات الطلب. كيف يمكنني مساعدتك؟",
  },
};

const prompts: Record<ChatAudience, string[]> = {
  owner: [
    "ما المنتجات التي تحتاج متابعة؟",
    "لخّص أداء الطلبات والربحية",
    "كيف أخصص قالب المتجر؟",
  ],
  buyer: [
    "ما المنتجات المتوفرة؟",
    "ساعدني في اختيار منتج",
    "كيف أطلب بالدفع عند الاستلام؟",
  ],
};

export default function FloatingChatbot({
  audience,
  enabled = true,
  variant = "default",
  positionClassName,
}: {
  audience: ChatAudience;
  enabled?: boolean;
  variant?: "default" | "compact";
  positionClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    welcomeMessages[audience],
  ]);
  const ownerChat = trpc.chatbot?.owner?.useMutation?.({
    onSuccess: content =>
      setMessages(current => [...current, { role: "assistant", content }]),
  }) ?? { mutate: () => undefined, isPending: false };
  const buyerChat = trpc.chatbot?.buyer?.useMutation?.({
    onSuccess: content =>
      setMessages(current => [...current, { role: "assistant", content }]),
  }) ?? { mutate: () => undefined, isPending: false };
  const mutation = audience === "owner" ? ownerChat : buyerChat;
  if (
    enabled === false ||
    !isAiUiEnabled() ||
    (audience === "buyer" && !isBuyerChatUiEnabled())
  ) {
    return null;
  }
  const isCompact = variant === "compact";
  const handleSend = (content: string) => {
    const nextMessages = [...messages, { role: "user" as const, content }];
    setMessages(nextMessages);
    const safeMessages = nextMessages
      .filter(message => message.role !== "system")
      .map(message => ({
        role: message.role as "user" | "assistant",
        content: message.content,
      }));
    mutation.mutate({ messages: safeMessages });
  };
  return (
    <>
      {open && (
        <div
          className={cn(
            "fixed z-40 w-[min(92vw,390px)] overflow-hidden rounded-[26px] border border-[var(--sf-color-border,#E3EDE7)] bg-[var(--sf-color-surface,#FFFFFF)] shadow-lift",
            isCompact
              ? "bottom-[84px] left-3 lg:bottom-20 lg:left-5"
              : "bottom-24 left-4 sm:bottom-24 sm:left-6"
          )}
          dir="rtl"
        >
          <div className="flex items-center justify-between bg-[linear-gradient(135deg,var(--sf-color-primary,#0F766E),var(--sf-color-primary-hover,#0B5D57))] px-4 py-3.5 text-[var(--sf-color-primary-foreground,#FFFFFF)]">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center overflow-hidden rounded-2xl bg-white/20">
                <img
                  src={mascotUrl}
                  alt=""
                  className="size-9 object-contain"
                />
              </div>
              <div>
                <p className="text-sm font-extrabold">مساعد عبدو ستور</p>
                <p className="mt-0.5 text-[11px] text-[var(--sf-color-primary-foreground,#FFFFFF)] opacity-75">
                  {audience === "owner" ? "مساعد صاحب المتجر" : "مساعد التسوق"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="grid size-9 place-items-center rounded-xl text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
              aria-label="إغلاق الشاتبوت"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="flex items-center gap-2 border-b border-[var(--sf-color-border,#EAE8E0)] bg-[var(--sf-color-surface-muted,#F7F6F1)] px-4 py-2 text-[11px] font-bold text-[var(--sf-color-text-muted,#66716B)]">
            <ShieldCheck className="size-3.5 text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
            {audience === "owner"
              ? "بيانات المتجر الداخلية تبقى ضمن حسابك"
              : "أجيب من بيانات الكتالوج المتاحة فقط"}
          </div>
          <Suspense
            fallback={
              <div className="grid h-[440px] place-items-center text-sm font-bold text-[var(--sf-color-text-muted,#66716B)]">
                جارٍ تحميل المساعد…
              </div>
            }
          >
            <AIChatBox
              messages={messages}
              onSendMessage={handleSend}
              isLoading={mutation.isPending}
              placeholder={
                audience === "owner"
                  ? "اسأل عن إدارة متجرك..."
                  : "اكتب سؤالك عن المنتجات..."
              }
              emptyStateMessage="ابدأ محادثة جديدة"
              suggestedPrompts={prompts[audience]}
              height={440}
              className="rounded-none border-0 shadow-none"
            />
          </Suspense>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        className={cn(
          "fixed z-[41] place-items-center transition duration-200 active:scale-95",
          open && audience === "buyer"
            ? isCompact
              ? "hidden lg:grid"
              : "hidden"
            : "grid",
          positionClassName ??
            (isCompact
              ? "bottom-4 left-3 lg:bottom-5 lg:left-5"
              : "bottom-24 left-4 sm:bottom-24 sm:left-6"),
          isCompact
            ? "size-11 rounded-full bg-[var(--sf-color-primary,#0F5C54)] text-[var(--sf-color-primary-foreground,#FFFFFF)] shadow-md hover:bg-[var(--sf-color-primary-hover,#0B4640)]"
            : open
              ? "size-[60px] rounded-full bg-[var(--sf-color-primary-hover,#0B5D57)] text-[var(--sf-color-primary-foreground,#FFFFFF)] shadow-cta hover:-translate-y-1"
              : "size-[76px] bg-transparent hover:-translate-y-1"
        )}
        aria-label={open ? "إغلاق الشاتبوت" : "فتح الشاتبوت"}
        aria-expanded={open}
      >
        {open ? (
          <X className={isCompact ? "size-5" : "size-6"} />
        ) : isCompact ? (
          <MessageCircle className="size-5" />
        ) : (
          <img
            src={mascotUrl}
            alt=""
            className="mascot-float size-full object-contain drop-shadow-[0_10px_22px_rgba(6,23,26,0.28)]"
          />
        )}
      </button>
    </>
  );
}
