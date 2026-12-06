"use client";

import Link from "next/link";
import { Card, Empty, ErrorNote, Loading, PageHeader, useResource } from "@/components/admin/ui";
import { Plate } from "@/components/site/Plate";
import { formatDateTime } from "@/lib/format";
import type { Stats } from "@/lib/admin-types";

export default function OverviewPage() {
  const { data, error, loading } = useResource<Stats>("/api/admin/stats");

  return (
    <>
      <PageHeader title="Обзор" description="Заявки и вопросы клиентов за последнее время" />
      {error && <ErrorNote text={error} />}
      {loading && !data && <Loading />}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              label="Новые заявки"
              value={data.feedbackNew}
              note={`всего ${data.feedbackTotal}`}
            />
            <Stat
              label="Вопросов сегодня"
              value={data.questionsToday}
              note={`диалогов ${data.sessions}`}
            />
            <Stat
              label="Ответы из базы"
              value={data.answeredFromBase}
              note={`ИИ ответил ${data.answeredByAi}`}
            />
            <Stat
              label="Записей в базе"
              value={data.qaTotal}
              note={`от ИИ ${data.qaAi}, проверьте их`}
            />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
            <Card>
              <div className="flex h-12 items-center justify-between border-b border-line px-5">
                <h2 className="text-[15px] font-medium">Последние заявки</h2>
                <Link href="/admin/feedback" className="text-[13px] text-g-ink-2 hover:text-g-ink">
                  Все заявки
                </Link>
              </div>
              {data.latestFeedback.length === 0 ? (
                <Empty title="Заявок пока нет" text="Они появятся после отправки формы на сайте" />
              ) : (
                <ul className="divide-y divide-line">
                  {data.latestFeedback.map((f) => (
                    <li key={f.id} className="flex items-center gap-4 px-5 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] text-g-ink">
                          {f.name}
                          <span className="text-g-ink-3"> · {f.service ?? "диагностика"}</span>
                        </p>
                        <p className="tabular text-[13px] text-g-ink-3">{f.phone}</p>
                      </div>
                      {f.discount ? (
                        <span className="tabular rounded-[2px] bg-accent/10 px-1.5 py-0.5 text-[12px] font-medium text-accent">
                          −{f.discount}%
                        </span>
                      ) : null}
                      {f.plate && <Plate value={f.plate} size="sm" />}
                      <span className="tabular hidden text-[12px] text-g-ink-3 sm:block">
                        {formatDateTime(f.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <div className="flex h-12 items-center justify-between border-b border-line px-5">
                <h2 className="text-[15px] font-medium">Последние вопросы</h2>
                <Link href="/admin/chats" className="text-[13px] text-g-ink-2 hover:text-g-ink">
                  Диалоги
                </Link>
              </div>
              {data.latestQuestions.length === 0 ? (
                <Empty title="Вопросов пока нет" />
              ) : (
                <ul className="divide-y divide-line">
                  {data.latestQuestions.map((q) => (
                    <li key={q.id} className="px-5 py-3">
                      <p className="line-clamp-2 text-[14px] text-g-ink">{q.content}</p>
                      <p className="tabular mt-0.5 text-[12px] text-g-ink-3">
                        {formatDateTime(q.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <Card className="px-5 py-4">
      <p className="text-[13px] text-g-ink-2">{label}</p>
      <p className="tabular mt-2 text-[30px] font-medium leading-none text-g-ink">{value}</p>
      <p className="mt-2 text-[12px] text-g-ink-3">{note}</p>
    </Card>
  );
}
