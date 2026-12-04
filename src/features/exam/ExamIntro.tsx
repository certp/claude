import type { CSSProperties } from 'react';
import React from 'react';

import { BLUEPRINTS } from '#/catalog/certificates.ts';
import { examCount } from '#/catalog/selectors.ts';
import type { Certificate, QuestionBank, ExamIntroSession } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { useQuestionLanguage } from '#/core/useLanguagePreference.ts';
import { LanguageSelect } from '#/practice/question/LanguageSelect.tsx';
import { Button } from '#/ui/components/button.tsx';
import { Card } from '#/ui/components/card.tsx';
import { ToggleGroup, ToggleGroupItem } from '#/ui/components/toggle-group.tsx';
import { Icon } from '#/ui/Icon.tsx';

import { ExamDomainPicker } from './ExamDomainPicker';
import { examSelection, examDomainQuotas } from './sampling.ts';
import { passMark } from './scoring.ts';

export function ExamIntro({
  cert: c,
  bank,
  session: s,
  onDomainsChange,
  onSizeChange,
  onStart,
  pending = false,
}: {
  cert: Certificate;
  bank: QuestionBank;
  session: ExamIntroSession;
  onDomainsChange: (domains: string[]) => void;
  onSizeChange: (size: string) => void;
  onStart: () => void;
  pending?: boolean;
}) {
  const { t } = useUiTranslation();
  const [language, setLanguage] = useQuestionLanguage();
  const choice = s.size || 'OFFICIAL',
    scope = examSelection(bank, s.domains, s.topic);
  const { total, domains, all } = scope;
  const n = examCount(choice, total, c.id),
    quota = examDomainQuotas(c.id, n, scope);

  return (
    <div
      className="layout single mx-auto grid max-w-[820px] grid-cols-[minmax(0,1fr)] items-start gap-5 p-5 max-lg:grid-cols-1 max-lg:p-3.5 max-md:grid-cols-[minmax(0,1fr)] max-md:gap-3 max-md:px-2 max-md:py-3 3xl:max-w-[1200px]"
      style={{ '--accent': c.accent } as CSSProperties}
    >
      <main className="main flex min-w-0 flex-col gap-4 max-md:gap-2.5">
        <Card className="panel hero grid gap-3 rounded-2xl border border-border bg-card p-4 max-md:shadow-none sm:gap-4 sm:p-5">
          <div>
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('exam.create')}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {c.name} · {c.sub}
            </p>
          </div>
          <section
            id="exam-setup-summary"
            className="grid min-w-0 gap-3 3xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] 3xl:items-start 3xl:gap-x-6"
          >
            <fieldset className="grid min-w-0 gap-1.5 border-0 p-0 3xl:col-start-2 3xl:row-start-1">
              <legend className="mb-1.5 text-sm font-semibold">{t('exam.size')}</legend>
              <ToggleGroup
                value={[choice]}
                onValueChange={(values) => {
                  if (values[0]) onSizeChange(values[0]);
                }}
                aria-label={t('exam.size')}
                id="question-count"
                className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1 sm:grid-cols-5"
              >
                {[
                  { value: '10', label: '10' },
                  { value: '20', label: '20' },
                  { value: '30', label: '30' },
                  {
                    value: 'OFFICIAL',
                    label: t(all ? 'exam.officialSize' : 'exam.customSize', {
                      count: BLUEPRINTS[c.id].items,
                    }),
                  },
                  { value: 'ALL', label: t('exam.all') },
                ].map(({ value, label }) => (
                  <ToggleGroupItem
                    key={value}
                    value={value}
                    data-exam-size={value}
                    className="min-h-11 cursor-pointer rounded-md px-2 py-1 text-sm font-medium text-foreground transition-colors hover:bg-card aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:min-h-9"
                  >
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </fieldset>
            <div className="min-w-0 3xl:col-start-1 3xl:row-span-6 3xl:row-start-1">
              <ExamDomainPicker
                bank={bank}
                domains={domains}
                quota={quota}
                count={n}
                onChange={onDomainsChange}
              />
            </div>
            <div className="min-w-0 3xl:col-start-2">
              <LanguageSelect
                id="exam-language-select"
                kind="question"
                language={language}
                onChange={setLanguage}
                disabled={pending}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs 3xl:col-start-2">
              <span className="text-muted-foreground">{t('exam.target')}</span>
              <span className="font-semibold tabular-nums">
                {t('exam.correctCount', { count: passMark(n) })}
              </span>
            </div>
            <p
              role="status"
              className="text-xs text-muted-foreground 3xl:col-start-2"
            >
              {!n
                ? t('exam.chooseDomain')
                : n === total
                  ? t('exam.allQuestions')
                  : all
                    ? t('exam.weighted')
                    : t('exam.custom')}
            </p>
            <div className="sticky bottom-0 z-10 -mx-4 border-t border-border bg-card px-4 py-2 sm:static sm:mx-0 sm:border-0 sm:p-0 3xl:col-start-2">
              <Button
                variant="default"
                className="min-h-11 w-full font-semibold"
                id="btn-start"
                disabled={!n || pending}
                onClick={onStart}
              >
                <Icon name="play" />
                {pending ? t('exam.loading') : t('exam.start', { count: n })}
              </Button>
            </div>
            {c.id === 'ccap' && (
              <p className="sub text-sm text-muted 3xl:col-start-2">{t('exam.disclaimer')}</p>
            )}
            <details className="text-xs leading-relaxed text-muted-foreground 3xl:col-start-2">
              <summary className="cursor-pointer font-medium">{t('exam.scoringSources')}</summary>
              <div className="mt-2 grid gap-2">
                <p className="sub text-sm text-muted">{t('exam.targetDisclaimer')}</p>
                <p className="sub text-sm text-muted">
                  <a
                    className="text-primary underline"
                    href={BLUEPRINTS[bank.cert].source}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t('exam.guide')}
                  </a>
                </p>
              </div>
            </details>
          </section>
        </Card>
      </main>
    </div>
  );
}
