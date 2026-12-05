import { Band } from "./Workshop";

const steps = [
  { title: "Запись", text: "По телефону, в Telegram или через форму. Подберём время без очереди." },
  { title: "Диагностика", text: "Мастер смотрит машину на подъёмнике при вас и называет причину." },
  {
    title: "Заказ-наряд",
    text: "Список работ и запчастей с ценой в сумах. Подписываете — начинаем.",
  },
  {
    title: "Ремонт",
    text: "Если найдём что-то ещё, сначала позвоним. Без звонка цена не меняется.",
  },
  { title: "Выдача", text: "Показываем замену, отдаём старые детали и гарантию на работы." },
];

export function Process() {
  return (
    <Band
      id="process"
      image="still-diag.jpg"
      alt="Компьютерная диагностика: графики датчиков и тахометр"
      flip
    >
      <h2 className="display text-[clamp(34px,4.4vw,56px)] text-ink">Как проходит ремонт</h2>
      <ol className="mt-8 border-t border-line">
        {steps.map((s, i) => (
          <li key={s.title} className="grid grid-cols-[40px_1fr] gap-x-4 border-b border-line py-4">
            <span className="tabular font-display text-[20px] font-bold leading-[26px] text-accent-ink">
              {i + 1}
            </span>
            <div>
              <h3 className="text-[16px] font-medium leading-[26px] text-ink">{s.title}</h3>
              <p className="mt-0.5 max-w-[32rem] text-[15px] leading-[22px] text-ink-2">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </Band>
  );
}
