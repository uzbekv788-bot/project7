import Link from "next/link";
import { ReadingProgress } from "@/components/client";
import { SagaRail, SagaScene, type SagaSceneData } from "@/components/saga/SagaScene";
import { mediaById, srcSetOf } from "@/data/media";
import { getDictionary } from "@/lib/dictionary";
import { href, type L, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Сага", en: "The Saga" };
const lede = {
  ru: "Восемь сцен жизни Кратоса — от Олимпа до Девяти миров. Листайте медленно.",
  en: "Eight scenes from the life of Kratos, from Olympus to the Nine Realms. Scroll slowly.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/saga", title, lede);
}

type Scene = { id: string; image: string; focus?: string; eyebrow: L; title: L; body: L[]; games: string[]; link?: { path: string; label: L }; norse?: boolean };

const scenes: Scene[] = [
  {
    id: "olympus",
    image: "gow3-poseidon",
    focus: "60% 40%",
    eyebrow: { ru: "Восхождение", en: "The ascent" },
    title: { ru: "Вход на Олимп", en: "Entering Olympus" },
    body: [
      {
        ru: "В мире God of War Олимп — не далёкая легенда, а крепость богов над облаками, откуда они правят смертными и играют их судьбами.",
        en: "In the world of God of War, Olympus is no distant legend but the gods' fortress above the clouds, from which they rule mortals and play with their fates.",
      },
      {
        ru: "Кратос поднимается туда как победитель Ареса и новый бог войны. Его изгоняют. И он возвращается — на спине титаниды Геи, чтобы разрушить всё.",
        en: "Kratos rises there as the victor over Ares and the new God of War. He is cast out. And he returns, on the back of the Titan Gaia, to tear it all down.",
      },
    ],
    games: ["God of War", "God of War II", "God of War III"],
    link: { path: "/greece#mount-olympus", label: { ru: "Олимп: игра и миф", en: "Olympus: game and myth" } },
  },
  {
    id: "blades",
    image: "gr-kratos-blades",
    focus: "70% 35%",
    eyebrow: { ru: "Сделка", en: "The bargain" },
    title: { ru: "Клинки Хаоса", en: "The Blades of Chaos" },
    body: [
      {
        ru: "Проигрывая битву варварам, спартанский военачальник взывает к Аресу. Бог войны спасает его и дарит клинки, выкованные в глубинах Тартара. Цепи вплавляются в руки — цена службы.",
        en: "Losing a battle against barbarians, the Spartan commander calls upon Ares. The god of war saves him and gives him blades forged in the depths of Tartarus. Their chains sear into his arms: the price of servitude.",
      },
      {
        ru: "Через много лет на Севере Кратос всё ещё хранит их — завёрнутыми в ткань под полом своего дома.",
        en: "Many years later in the North, Kratos still keeps them, wrapped in cloth beneath the floor of his house.",
      },
    ],
    games: ["God of War", "God of War (2018)"],
    link: { path: "/weapons?w=blades-of-chaos", label: { ru: "Осмотреть клинки в 3D", en: "Inspect the blades in 3D" } },
  },
  {
    id: "tragedy",
    image: "val-young-kratos",
    focus: "65% 35%",
    eyebrow: { ru: "Пепел", en: "Ashes" },
    title: { ru: "Трагедия семьи", en: "The Family Tragedy" },
    body: [
      {
        ru: "Арес ведёт Кратоса к деревенскому храму. В слепой ярости Спартанец убивает всех внутри — и лишь потом узнаёт среди мёртвых жену Лисандру и дочь Каллиопу. Их привёл туда Арес.",
        en: "Ares leads Kratos to a village temple. In a blind rage the Spartan kills everyone inside, and only then recognises his wife Lysandra and daughter Calliope among the dead. Ares had brought them there.",
      },
      {
        ru: "Деревенский оракул проклинает его: пепел семьи навсегда въедается в кожу. Так рождается Призрак Спарты.",
        en: "The village oracle curses him: his family's ashes cling to his skin forever. So the Ghost of Sparta is born.",
      },
    ],
    games: ["God of War"],
    link: { path: "/history#family-death", label: { ru: "Читать главу", en: "Read the chapter" } },
  },
  {
    id: "fall",
    image: "gow3-storm",
    focus: "62% 45%",
    eyebrow: { ru: "Месть", en: "Revenge" },
    title: { ru: "Падение Олимпа", en: "The Fall of Olympus" },
    body: [
      {
        ru: "Преданный Зевсом, Кратос убивает богов одного за другим. Гибнет Посейдон — и моря затопляют землю. Гибнет Гелиос — и солнце гаснет. Гибнет Гермес — и приходит мор.",
        en: "Betrayed by Zeus, Kratos kills the gods one after another. Poseidon dies and the seas flood the land. Helios dies and the sun goes dark. Hermes dies and plague follows.",
      },
      {
        ru: "Когда падает и Зевс, мир лежит в руинах. Кратос пронзает себя Клинком Олимпа и отпускает силу надежды к людям.",
        en: "When Zeus too has fallen, the world lies in ruins. Kratos impales himself on the Blade of Olympus and releases the power of hope to mankind.",
      },
    ],
    games: ["God of War III"],
    link: { path: "/history#fall-of-olympus", label: { ru: "Читать главу", en: "Read the chapter" } },
  },
  {
    id: "voyage",
    image: "gow18-climb",
    focus: "60% 45%",
    eyebrow: { ru: "Молчание", en: "Silence" },
    title: { ru: "Путь на Север", en: "The Road North" },
    body: [
      {
        ru: "После Олимпа Кратос исчезает. Игры почти ничего не говорят о том, как он добрался до Севера, — и этот архив не заполняет пробел догадками.",
        en: "After Olympus, Kratos disappears. The games say almost nothing about how he reached the North, and this archive does not fill the gap with guesses.",
      },
      {
        ru: "Известно одно: он поселился в Мидгарде, встретил Фэй, и у них родился сын.",
        en: "One thing is known: he settled in Midgard, met Faye, and they had a son.",
      },
    ],
    games: ["God of War (2018)"],
    link: { path: "/history#between-worlds", label: { ru: "Между мирами", en: "Between worlds" } },
    norse: true,
  },
  {
    id: "father",
    image: "gow18-home",
    focus: "62% 40%",
    eyebrow: { ru: "Отец", en: "Father" },
    title: { ru: "Встреча с Атреем", en: "Meeting Atreus" },
    body: [
      {
        ru: "God of War (2018) начинается с прощания с Фэй. Её последняя воля — развеять прах с высочайшей вершины всех миров.",
        en: "God of War (2018) begins with a farewell to Faye. Her last wish is for her ashes to be scattered from the highest peak in all the realms.",
      },
      {
        ru: "Кратос почти не знает собственного сына. В этом пути ему придётся учить Атрея — и учиться самому: быть отцом, а не только воином.",
        en: "Kratos barely knows his own son. On this journey he must teach Atreus, and learn himself: to be a father, not only a warrior.",
      },
    ],
    games: ["God of War (2018)"],
    link: { path: "/characters/atreus", label: { ru: "Профиль Атрея", en: "Atreus's profile" } },
    norse: true,
  },
  {
    id: "realms",
    image: "r-sky",
    focus: "62% 40%",
    eyebrow: { ru: "Иггдрасиль", en: "Yggdrasil" },
    title: { ru: "Девять миров", en: "The Nine Realms" },
    body: [
      {
        ru: "Мировое древо связывает девять миров — от Асгарда до Хельхейма. Мидгард лежит в центре, у Озера девяти.",
        en: "The World Tree binds the nine realms, from Asgard to Helheim. Midgard lies at the centre, around the Lake of Nine.",
      },
      {
        ru: "Некоторые миры открыты для странствий, другие доступны лишь по сюжету или закрыты. Карты миров показывают, что где находится.",
        en: "Some realms are open to explore, others are reachable only through the story or are closed. The realm maps show what lies where.",
      },
    ],
    games: ["God of War (2018)", "Ragnarök"],
    link: { path: "/realms", label: { ru: "Открыть карты миров", en: "Open the realm maps" } },
    norse: true,
  },
  {
    id: "transformation",
    image: "r-wall",
    focus: "60% 40%",
    eyebrow: { ru: "Надежда", en: "Hope" },
    title: { ru: "Преображение", en: "Transformation" },
    body: [
      {
        ru: "После Рагнарёка Атрей уходит своей дорогой, а Кратос находит святилище, оставленное Фэй. На его стенах — будущее, в котором Кратоса не боятся, а почитают.",
        en: "After Ragnarök, Atreus goes his own way, and Kratos finds a shrine left by Faye. Its walls show a future in which Kratos is not feared but revered.",
      },
      {
        ru: "В Valhalla он встречается со своим прошлым лицом к лицу и вновь принимает имя бога войны — уже другим богом.",
        en: "In Valhalla he faces his past head-on and accepts the name God of War once more, as a different kind of god.",
      },
    ],
    games: ["Ragnarök", "Valhalla"],
    link: { path: "/history#transformation", label: { ru: "Читать финал", en: "Read the ending" } },
    norse: true,
  },
];

export default async function SagaPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const data: SagaSceneData[] = scenes.map((s, i) => ({
    id: s.id,
    image: mediaById[s.image]
      ? { src: mediaById[s.image].src, srcSet: srcSetOf(mediaById[s.image]), focus: s.focus ?? mediaById[s.image].focus, title: tr(mediaById[s.image].title, locale), credit: mediaById[s.image].credit }
      : undefined,
    index: i,
    eyebrow: tr(s.eyebrow, locale),
    title: tr(s.title, locale),
    body: s.body.map((b) => tr(b, locale)),
    games: s.games,
    link: s.link ? { href: href(locale, s.link.path), label: tr(s.link.label, locale) } : undefined,
    norse: !!s.norse,
  }));

  return (
    <div className="saga-enter">
      <ReadingProgress label={d.ui.readingProgress} />
      <SagaRail items={data.map((s) => ({ id: s.id, title: s.title }))} label={d.ui.chapters} />
      <header className="grain vignette relative grid h-[100svh] min-h-[560px] place-items-center overflow-hidden text-center">
        {mediaById["gow3-keyart"] && (
          // eslint-disable-next-line @next/next/no-img-element
          <img aria-hidden src={mediaById["gow3-keyart"].src} srcSet={srcSetOf(mediaById["gow3-keyart"])} sizes="100vw" alt="" className="kenburns absolute inset-0 h-full w-full object-cover opacity-30" style={{ objectPosition: "50% 45%" }} />
        )}
        <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(45% 55% at 50% 50%, rgba(10,9,8,.35), rgba(10,9,8,.92) 75%), linear-gradient(180deg, transparent 60%, #0a0908)" }} />
        <div className="container-wide relative z-[2]">
          <p className="eyebrow">{d.navGroups.story}</p>
          <h1 className="mt-6 font-display text-[clamp(3.5rem,11vw,9rem)] leading-none text-marble">{tr(title, locale)}</h1>
          <p className="mx-auto mt-6 max-w-xl font-italic text-2xl italic text-parchment">{tr(lede, locale)}</p>
          <p className="mx-auto mt-6 max-w-lg font-sans text-sm text-ash">
            {ru ? "Содержит сюжетные события всех игр, включая финалы." : "Contains story events from every game, including the endings."}
          </p>
          <a href="#olympus" className="mt-12 inline-flex flex-col items-center gap-3 font-sans text-[0.65rem] font-semibold uppercase tracking-[0.35em] text-marble-dim hover:text-gold-bright">
            {d.ui.continue}
            <span aria-hidden className="block h-12 w-px bg-gradient-to-b from-gold to-transparent" />
          </a>
        </div>
      </header>
      {data.map((s) => (
        <SagaScene key={s.id} s={s} total={data.length} />
      ))}
      <section className="container-wide py-28 text-center">
        <p className="eyebrow">{ru ? "Дальше" : "Continue"}</p>
        <h2 className="mt-4 font-display text-5xl text-marble">{ru ? "Вся история — по главам" : "The whole story, chapter by chapter"}</h2>
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link href={href(locale, "/history")} className="btn btn-primary">
            {d.nav.history}
          </Link>
          <Link href={href(locale, "/timeline")} className="btn btn-ghost">
            {d.nav.timeline}
          </Link>
          <Link href={href(locale, "/compare")} className="btn btn-ghost">
            {d.nav.compare}
          </Link>
        </div>
      </section>
    </div>
  );
}
