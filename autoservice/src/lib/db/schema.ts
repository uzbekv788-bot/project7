import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const services = pgTable("services", {
  id: serial("id").primaryKey(),
  category: text("category").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  priceFrom: integer("price_from").notNull(),
  priceTo: integer("price_to"),
  isFrom: boolean("is_from").notNull().default(true),
  duration: text("duration").notNull().default(""),
  sort: integer("sort").notNull().default(100),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
});

export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  author: text("author").notNull(),
  car: text("car").notNull().default(""),
  text: text("text").notNull(),
  rating: integer("rating").notNull().default(5),
  isPublished: boolean("is_published").notNull().default(true),
  createdAt: createdAt(),
});

export const qaEntries = pgTable(
  "qa_entries",
  {
    id: serial("id").primaryKey(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    source: text("source", { enum: ["admin", "ai"] })
      .notNull()
      .default("admin"),
    isPublished: boolean("is_published").notNull().default(true),
    hits: integer("hits").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("qa_question_trgm").using("gin", sql`lower(${t.question}) gin_trgm_ops`)],
);

export const chatSessions = pgTable("chat_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  channel: text("channel", { enum: ["web", "telegram"] })
    .notNull()
    .default("web"),
  telegramChatId: text("telegram_chat_id").unique(),
  createdAt: createdAt(),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
});

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: serial("id").primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => chatSessions.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["user", "assistant"] }).notNull(),
    content: text("content").notNull(),
    source: text("source", { enum: ["base", "ai", "fallback"] }),
    qaId: integer("qa_id").references(() => qaEntries.id, { onDelete: "set null" }),
    replyTo: integer("reply_to"),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("chat_messages_session_idx").on(t.sessionId, t.id)],
);

export const feedback = pgTable("feedback", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  car: text("car"),
  plate: text("plate"),
  service: text("service"),
  message: text("message"),
  channel: text("channel", { enum: ["web", "telegram"] })
    .notNull()
    .default("web"),
  telegramUser: text("telegram_user"),
  promoCode: text("promo_code"),
  discount: integer("discount"),
  status: text("status", { enum: ["new", "in_progress", "done"] })
    .notNull()
    .default("new"),
  telegramSent: boolean("telegram_sent").notNull().default(false),
  createdAt: createdAt(),
});

/** Discount codes won in the gift game: 5, 10 or 15 % */
export const promos = pgTable("promos", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  discount: integer("discount").notNull(),
  score: integer("score").notNull(),
  createdAt: createdAt(),
});
