import { httpRouter, makeFunctionReference } from "convex/server";
import { httpAction } from "./_generated/server";

const http = httpRouter();

const processRazorpayWebhook = makeFunctionReference<
  "action",
  { rawBody: string; signature: string },
  { status: number; body: Record<string, unknown> }
>("paymentsNode:processWebhook");

http.route({
  path: "/health",
  method: "GET",
  handler: httpAction(async () => {
    return new Response(JSON.stringify({ ok: true, service: "fcom-kids-backend" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

http.route({
  path: "/razorpay-webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") ?? "";
    const result = await ctx.runAction(processRazorpayWebhook, {
      rawBody,
      signature,
    });
    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

export default http;
