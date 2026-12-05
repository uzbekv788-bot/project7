import { answerQuestion } from "@/lib/assistant/agent";
import { addMessage, getOrCreateTelegramSession, listMessages } from "@/lib/db/repo";
import { safeEqual } from "@/lib/auth";
import { callTelegram, escapeHtml, sendMessage } from "@/lib/telegram";

export const dynamic = "force-dynamic";

type Update = {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number; type: string };
    from?: { first_name?: string };
    text?: string;
  };
};

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
}

function appButton() {
  const url = siteUrl();
  if (!url.startsWith("https://")) return {};
  return {
    reply_markup: {
      inline_keyboard: [[{ text: "Открыть Usta Servis", web_app: { url: `${url}/tg` } }]],
    },
  };
}

export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const header = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!secret || !safeEqual(header, secret)) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const update = (await req.json().catch(() => null)) as Update | null;
  const msg = update?.message;
  if (!msg?.text) return Response.json({ ok: true });

  const chatId = msg.chat.id;
  const text = msg.text.trim();

  try {
    if (text.startsWith("/start")) {
      const name = msg.from?.first_name ? `, ${escapeHtml(msg.from.first_name)}` : "";
      await sendMessage(
        chatId,
        `Здравствуйте${name}. Это бот автосервиса Usta Servis.\n\nЗадайте вопрос прямо здесь — о цене, сроках или записи. Или откройте приложение: прайс в сумах и запись за минуту.`,
        appButton(),
      );
      return Response.json({ ok: true });
    }
    if (text === "/id" || text === "/chatid") {
      await sendMessage(chatId, `ID этого чата: <code>${chatId}</code>`);
      return Response.json({ ok: true });
    }
    if (text.startsWith("/")) {
      await sendMessage(chatId, "Напишите вопрос обычным сообщением или нажмите /start.");
      return Response.json({ ok: true });
    }

    await callTelegram("sendChatAction", { chat_id: chatId, action: "typing" }).catch(() => {});
    const session = await getOrCreateTelegramSession(String(chatId));
    const history = (await listMessages(session.id))
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));
    const user = await addMessage({
      sessionId: session.id,
      role: "user",
      content: text.slice(0, 1000),
    });
    const answer = await answerQuestion(user.content, history);
    await addMessage({
      sessionId: session.id,
      role: "assistant",
      content: answer.content,
      source: answer.source,
      qaId: answer.qaId,
      replyTo: user.id,
    });
    await sendMessage(chatId, escapeHtml(answer.content), {
      reply_parameters: { message_id: msg.message_id },
    });
  } catch (e) {
    console.error("telegram webhook:", e);
  }
  // always 200, otherwise Telegram retries the same update
  return Response.json({ ok: true });
}
