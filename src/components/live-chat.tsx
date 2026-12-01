import { useEffect } from "react";
import { sendNotice } from "@/lib/notify";
import { loadVisitor, saveVisitor } from "@/lib/visitor";

type TawkApi = {
  visitor?: { name?: string; email?: string };
  onLoad?: () => void;
  onPrechatSubmit?: (data: unknown) => void;
  onChatMessageAgent?: (message: unknown) => void;
  setAttributes?: (attrs: Record<string, string>, cb: (err?: unknown) => void) => void;
  addTags?: (tags: string[], cb: (err?: unknown) => void) => void;
  addEvent?: (name: string, meta: Record<string, string>, cb: (err?: unknown) => void) => void;
  maximize?: () => void;
};

type PendingOrder = {
  reference: string;
  name: string;
  email: string;
  summary: string;
  visitorId: string;
};

declare global {
  interface Window {
    Tawk_API?: TawkApi;
    Tawk_LoadStart?: Date;
  }
}

const WIDGET = "https://embed.tawk.to/6af5aeba0744423c408fb6b2/1k77r52th";
let lastMail = 0;
let chatReadyAt = 0;
let pendingOrder: PendingOrder | null = null;
let flushTimer = 0;

function textOf(message: unknown) {
  if (typeof message === "string") return message.slice(0, 500);
  if (message && typeof message === "object") {
    const record = message as { message?: string; text?: string };
    return (record.message || record.text || "You have a new message from Neupulse.").slice(0, 500);
  }
  return "You have a new message from Neupulse.";
}

function rememberFromPrechat(data: unknown) {
  if (!data || typeof data !== "object") return;
  const record = data as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name : "";
  const email = typeof record.email === "string" ? record.email : "";
  if (name || email) saveVisitor({ name, email });
}

function flushOrder() {
  const order = pendingOrder;
  const api = window.Tawk_API;
  if (!order || !api?.setAttributes) return;
  api.setAttributes(
    {
      name: order.name,
      email: order.email,
      "visitor-id": order.visitorId,
      "last-order": order.reference,
    },
    () => {},
  );
  api.addTags?.(["order", order.reference], () => {});
  api.addEvent?.(
    "order-reserved",
    {
      reference: order.reference,
      email: order.email,
      summary: order.summary.slice(0, 240),
    },
    () => {},
  );
  api.maximize?.();
  pendingOrder = null;
  if (flushTimer) {
    window.clearInterval(flushTimer);
    flushTimer = 0;
  }
}

export function pushOrderToChat(input: { reference: string; name: string; email: string; summary: string }) {
  const visitor = saveVisitor({ name: input.name, email: input.email });
  pendingOrder = { ...input, visitorId: visitor.id };
  const api = window.Tawk_API || {};
  window.Tawk_API = api;
  api.visitor = { name: input.name, email: input.email };
  flushOrder();
  if (pendingOrder && !flushTimer) {
    let tries = 0;
    flushTimer = window.setInterval(() => {
      flushOrder();
      tries += 1;
      if (!pendingOrder || tries > 30) {
        window.clearInterval(flushTimer);
        flushTimer = 0;
      }
    }, 500);
  }
}

export function LiveChat() {
  useEffect(() => {
    const visitor = loadVisitor();
    const api: TawkApi = window.Tawk_API || {};
    window.Tawk_API = api;
    window.Tawk_LoadStart = new Date();
    if (visitor.email || visitor.name) {
      api.visitor = { name: visitor.name || "Visitor", email: visitor.email || undefined };
    }
    api.onLoad = () => {
      chatReadyAt = Date.now();
      const current = loadVisitor();
      api.setAttributes?.(
        {
          name: current.name || "Visitor",
          email: current.email,
          "visitor-id": current.id,
        },
        () => {},
      );
      flushOrder();
    };
    api.onPrechatSubmit = (data) => rememberFromPrechat(data);
    api.onChatMessageAgent = (message) => {
      if (!chatReadyAt || Date.now() - chatReadyAt < 4000) return;
      const current = loadVisitor();
      if (!current.email) return;
      const now = Date.now();
      if (now - lastMail < 30_000) return;
      lastMail = now;
      const body = textOf(message);
      void sendNotice({
        name: current.name || "Visitor",
        email: current.email,
        subject: "New message from Neupulse",
        message: `${current.name || "A visitor"} (${current.email}) was sent a live chat reply: ${body}`,
        autoresponse: `Neupulse sent you a message:\n\n${body}\n\nOpen neupulse.ink — the chat in the corner is still on this browser. You do not need an account.`,
      }).catch(() => {
        lastMail = 0;
      });
    };

    const start = () => {
      const host = window.location.hostname;
      if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0") return;
      if (document.getElementById("tawk-script")) return;
      const script = document.createElement("script");
      script.id = "tawk-script";
      script.async = true;
      script.src = WIDGET;
      script.charset = "UTF-8";
      script.crossOrigin = "anonymous";
      document.body.appendChild(script);
    };
    const idle = window.requestIdleCallback?.(start, { timeout: 2000 });
    const timer = idle === undefined ? window.setTimeout(start, 1200) : undefined;
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  return null;
}
