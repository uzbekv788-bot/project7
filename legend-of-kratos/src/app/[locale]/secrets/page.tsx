import { SpoilerGate } from "@/components/client";
import { SecretsBoard, type SecretView } from "@/components/secrets/SecretsBoard";
import { Note, PageHero } from "@/components/ui";
import { characterById } from "@/data/characters";
import { gameById } from "@/data/games";
import { secrets } from "@/data/secrets";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Тайны и отсылки", en: "Secrets and references" };
const lede = {
  ru: "Скрытые детали, слова разработчиков, отсылки к мифам и фанатские теории. У каждой записи есть метка: насколько ей можно верить.",
  en: "Hidden details, words from the developers, references to myth and fan theories. Every entry carries a label saying how far it can be trusted.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/secrets", title, lede);
}

export default async function SecretsPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const order = { confirmed: 0, developer: 1, myth: 2, theory: 3 } as const;
  const list: SecretView[] = [...secrets]
    .sort((a, b) => order[a.label] - order[b.label])
    .map((s) => ({
      id: s.id,
      label: s.label,
      title: tr(s.title, locale),
      body: tr(s.body, locale),
      games: s.games.map((g) => ({ id: g, short: gameById[g].short })),
      source: s.source,
      characters: (s.characters ?? []).filter((c) => characterById[c]).map((c) => ({ id: c, name: tr(characterById[c].name, locale) })),
    }));

  return (
    <>
      <PageHero eyebrow={d.navGroups.museum} title={tr(title, locale)} lede={tr(lede, locale)} sigil="eye">
        <Note>
          {ru
            ? "Фанатские теории отмечены отдельно и не выдаются за канон. Если у утверждения разработчиков нет ссылки, указано, где оно прозвучало."
            : "Fan theories are marked separately and never presented as canon. Where a developer statement has no link, the entry says where it was made."}
        </Note>
      </PageHero>
      <SpoilerGate title={d.ui.spoilerTitle} body={d.ui.spoilerBody} accept={d.ui.spoilerAccept} remember={d.ui.spoilerRemember}>
        <div className="container-wide py-14">
          <SecretsBoard
            secrets={list}
            labels={{ confirmed: d.ui.confirmed, developer: d.ui.developer, myth: d.ui.myth, theory: d.ui.fanTheory }}
            help={
              ru
                ? {
                    confirmed: "Показано или сказано в самих играх.",
                    developer: "Сказано разработчиками или издателем; источник указан.",
                    myth: "Отсылка к настоящей мифологии, на которую опираются игры.",
                    theory: "Догадки фанатов. Не подтверждено.",
                  }
                : {
                    confirmed: "Shown or stated in the games themselves.",
                    developer: "Stated by the developers or the publisher; source given.",
                    myth: "A reference to the real mythology the games draw on.",
                    theory: "Fan speculation. Not confirmed.",
                  }
            }
            ui={{
              all: d.ui.all,
              filter: d.ui.filters,
              source: ru ? "Источник" : "Source",
              theoryWarning: ru ? "Это теория, а не канон. Игры её не подтверждают." : "This is a theory, not canon. The games do not confirm it.",
              characters: d.ui.characters,
            }}
            timelineBase={href(locale, "/timeline")}
            profileBase={href(locale, "/characters/")}
          />
        </div>
      </SpoilerGate>
    </>
  );
}
