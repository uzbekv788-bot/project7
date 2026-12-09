"use client";

import { useMemo, useState } from "react";
import { AppHeader } from "@/components/shell/app-header";
import { SlideView } from "@/components/slide/slide-view";
import { useStyleFonts } from "@/components/slide/use-fonts";
import { Badge, SegmentedControl, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { demoDeck, LAYOUT_ORDER, SAMPLE_EN, SAMPLE_RU, STRESS_RU } from "@/core/demo/decks";
import { LAYOUT_META } from "@/core/layout/layouts";
import type { Density } from "@/core/model/types";
import { fitDeck, fitSlide, type FitNote, type FittedSlide } from "@/core/overflow/fit";
import { BUILTIN_STYLES, getStyle } from "@/core/styles/builtin";
import { getMeasurer } from "@/core/text/measure";

const NOTE_LABEL: Record<FitNote, { label: string; tone: "neutral" | "accent" | "warn" | "danger" | "ok" }> =
  {
    scaled: { label: "шрифт уменьшен", tone: "neutral" },
    compact: { label: "компактно", tone: "accent" },
    "layout-changed": { label: "макет изменён", tone: "warn" },
    split: { label: "перенос", tone: "warn" },
    overflow: { label: "переполнение", tone: "danger" },
  };

function Notes({ notes }: { notes: FitNote[] }) {
  if (!notes.length) return <Badge tone="ok">влезает</Badge>;
  return (
    <span className="flex flex-wrap gap-1">
      {notes.map((n) => (
        <Badge key={n} tone={NOTE_LABEL[n].tone}>
          {NOTE_LABEL[n].label}
        </Badge>
      ))}
    </span>
  );
}

export function Gallery() {
  const [styleId, setStyleId] = useState("editorial");
  const [lang, setLang] = useState<"ru" | "en">("ru");
  const [density, setDensity] = useState<Density>("comfortable");
  const [stress, setStress] = useState(false);
  const [debug, setDebug] = useState(false);
  const style = getStyle(styleId);
  const ready = useStyleFonts(style);
  const locale = lang === "ru" ? "ru-RU" : "en-US";

  const layouts = useMemo(() => {
    if (!ready) return [];
    const sample = lang === "ru" ? SAMPLE_RU : SAMPLE_EN;
    const m = getMeasurer();
    return LAYOUT_ORDER.map((layoutId, i) => {
      const content = stress && lang === "ru" ? (STRESS_RU[layoutId] ?? sample[layoutId]) : sample[layoutId];
      const t0 = performance.now();
      const fitted = fitSlide(
        { layoutId, content, density },
        { style, m, deckTitle: "Стратегия роста 2027", language: lang, index: i, total: LAYOUT_ORDER.length },
      );
      return { layoutId, fitted, ms: performance.now() - t0 };
    });
  }, [ready, style, lang, density, stress]);

  const deck: FittedSlide[] = useMemo(() => {
    if (!ready) return [];
    const d = demoDeck(lang);
    return fitDeck(d.slides, { style, m: getMeasurer(), deckTitle: d.title, language: lang });
  }, [ready, style, lang]);

  return (
    <>
      <AppHeader>
        <Badge tone="accent">dev</Badge>
      </AppHeader>
      <main id="main" className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6">
        <header className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">Макеты и стили</h1>
            <p className="mt-2 max-w-2xl text-muted">
              {LAYOUT_ORDER.length} композиций × {BUILTIN_STYLES.length} стилей. {style.description}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl
              label="Стиль"
              value={styleId}
              onValueChange={setStyleId}
              options={BUILTIN_STYLES.map((s) => ({ value: s.id, label: s.name }))}
            />
            <SegmentedControl
              label="Язык"
              value={lang}
              onValueChange={setLang}
              options={[
                { value: "ru", label: "RU" },
                { value: "en", label: "EN" },
              ]}
            />
          </div>
        </header>

        <Tabs defaultValue="layouts">
          <TabsList className="mb-6">
            <TabsTrigger value="layouts">Галерея макетов</TabsTrigger>
            <TabsTrigger value="deck">Демо-колода</TabsTrigger>
          </TabsList>

          <TabsContent value="layouts">
            <div className="mb-6 flex flex-wrap items-center gap-x-8 gap-y-3">
              <SegmentedControl
                label="Плотность"
                size="sm"
                value={density}
                onValueChange={setDensity}
                options={[
                  { value: "comfortable", label: "Свободно" },
                  { value: "compact", label: "Компактно" },
                ]}
              />
              <Switch
                checked={stress}
                onCheckedChange={setStress}
                label="Длинный текст (стресс-тест)"
                className="w-64"
              />
              <Switch
                checked={debug}
                onCheckedChange={setDebug}
                label="Рамки текстовых блоков"
                className="w-60"
              />
            </div>
            <div className="grid gap-x-6 gap-y-10 md:grid-cols-2 xl:grid-cols-3" data-testid="gallery-grid">
              {layouts.map(({ layoutId, fitted, ms }) => (
                <figure key={layoutId} className="min-w-0" data-layout={layoutId}>
                  <div className="space-y-2">
                    {fitted.map((f) => (
                      <SlideView
                        key={f.slide.id}
                        slide={f.slide}
                        style={style}
                        debug={debug}
                        interactive
                        locale={locale}
                        className="shadow-slide"
                      />
                    ))}
                  </div>
                  <figcaption className="mt-3 flex items-start justify-between gap-3">
                    <span>
                      <span className="block text-sm font-medium">{LAYOUT_META[layoutId].name}</span>
                      <span className="block text-xs text-muted">
                        {LAYOUT_META[layoutId].description}
                        {fitted.length > 1 ? ` · ${fitted.length} слайда` : ""} ·{" "}
                        <span className="tnum">{ms.toFixed(0)} мс</span>
                      </span>
                    </span>
                    <Notes notes={[...new Set(fitted.flatMap((f) => f.notes))]} />
                  </figcaption>
                </figure>
              ))}
              {!ready
                ? Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className="skeleton aspect-video rounded-md" />
                  ))
                : null}
            </div>
          </TabsContent>

          <TabsContent value="deck">
            <div className="grid gap-6 md:grid-cols-2" data-testid="demo-deck">
              {deck.map((f, i) => (
                <figure key={f.slide.id} className="min-w-0">
                  <SlideView
                    slide={f.slide}
                    style={style}
                    interactive
                    locale={locale}
                    className="shadow-slide"
                  />
                  <figcaption className="mt-2 flex items-center justify-between text-xs text-muted">
                    <span className="tnum">
                      {String(i + 1).padStart(2, "0")} ·{" "}
                      {LAYOUT_META[f.slide.layoutId as keyof typeof LAYOUT_META]?.name}
                    </span>
                    <Notes notes={f.notes} />
                  </figcaption>
                </figure>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </>
  );
}
