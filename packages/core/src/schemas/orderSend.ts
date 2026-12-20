import { z } from "zod";
import { quoteSendInfoSchema, quoteSendInputSchema } from "./quoteSend.ts";

/**
 * An order's email (6.6.0 Step 28b): the quote's send fields, plus the status the email is about
 * (one of `Preferences.orderStatuses`, or the order's own). `order.status` in the variables stays
 * the status as stored; the window fills in the translated name (Step 28c).
 */
export const orderSendInputSchema = quoteSendInputSchema.extend({
  status: z.string().min(1),
});

/** What the Send order window opens with: the quote's, without the attachment (an order has no PDF). */
export const orderSendInfoSchema = quoteSendInfoSchema.omit({ attachment: true });

export type OrderSendInput = z.input<typeof orderSendInputSchema>;
export type OrderSendBody = z.infer<typeof orderSendInputSchema>;
export type OrderSendInfo = z.infer<typeof orderSendInfoSchema>;
