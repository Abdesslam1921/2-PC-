import { z } from "zod";
import { assertAiEnabled } from "../_core/aiFeatures";
import { askBuyerChatbot, askStoreOwnerChatbot } from "../chatbot";
import {
  protectedProcedure,
  publicProcedure,
  router,
  getStoreId,
} from "../_core/trpc";

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(3000),
});
const messagesInput = z.object({
  messages: z.array(messageSchema).min(1).max(30),
});

export const chatbotRouter = router({
  buyer: publicProcedure
    .input(messagesInput)
    .mutation(({ ctx, input }) => {
      assertAiEnabled();
      return askBuyerChatbot(
        ctx.store?.id ?? undefined,
        input.messages,
        ctx.req.ip || "anonymous"
      );
    }),
  owner: protectedProcedure
    .input(messagesInput)
    .mutation(({ ctx, input }) => {
      assertAiEnabled();
      return askStoreOwnerChatbot(
        getStoreId(ctx),
        input.messages,
        `owner:${ctx.user.id}`
      );
    }),
});
