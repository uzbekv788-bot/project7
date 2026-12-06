export type QaEntry = {
  id: number;
  question: string;
  answer: string;
  source: "admin" | "ai";
  isPublished: boolean;
  hits: number;
  createdAt: string;
  updatedAt: string;
};

export type FeedbackStatus = "new" | "in_progress" | "done";

export type Feedback = {
  id: number;
  name: string;
  phone: string;
  car: string | null;
  plate: string | null;
  service: string | null;
  message: string | null;
  channel: "web" | "telegram";
  status: FeedbackStatus;
  telegramSent: boolean;
  promoCode: string | null;
  discount: number | null;
  createdAt: string;
};

export type ChatSessionRow = {
  id: string;
  channel: "web" | "telegram";
  createdAt: string;
  lastMessageAt: string;
  messageCount: number;
  preview: string | null;
};

export type AdminMessage = {
  id: number;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  source: "base" | "ai" | "fallback" | null;
  replyTo: number | null;
  editedAt: string | null;
  createdAt: string;
};

export type Stats = {
  feedbackNew: number;
  feedbackTotal: number;
  questionsToday: number;
  answeredFromBase: number;
  answeredByAi: number;
  qaTotal: number;
  qaAi: number;
  sessions: number;
  latestFeedback: Feedback[];
  latestQuestions: { id: number; content: string; source: string | null; createdAt: string }[];
};
