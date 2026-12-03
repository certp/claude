import type { CSSProperties } from 'react';
import React from 'react';

import { BLUEPRINTS } from '../catalog/certificates.ts';
import { examCount } from '../catalog/selectors.ts';
import type { Certificate, QuestionBank, ExamIntroSession } from '../catalog/types';
import { useUiTranslation } from '../core/i18n';
import { useQuestionLanguage } from '../core/useLanguagePreference';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { ToggleGroup, ToggleGroupItem } from '../ui/components/toggle-group';
import { Icon } from '../ui/Icon';
import { LanguageSelect } from '../ui/LanguageSelect';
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
      className="layout single mx-auto grid max-w-[820px] grid-cols-[minmax(0,1fr)] items-start gap-5 p-5 max-[900px]:grid-cols-1 max-[900px]:p-3.5 max-[760px]:grid-cols-[minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-2.5 min-[1800px]:max-w-[1200px]"
      style={{ '--accent': c.accent } as CSSProperties}
    >
      <main className="main flex min-w-0 flex-col gap-4 max-[760px]:gap-2.5">
        <Card className="panel hero grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:gap-4 sm:p-5">
          <div>
            <h2 className="text-lg font-semibold sm:text-xl">{t('exam.create')}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {c.name} · {c.sub}
            </p>
          </div>
          <section
            id="exam-setup-summary"
            className="grid min-w-0 gap-3 min-[1800px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] min-[1800px]:items-start min-[1800px]:gap-x-6"
          >
            <fieldset className="grid min-w-0 gap-1.5 border-0 p-0 min-[1800px]:col-start-2 min-[1800px]:row-start-1">
              <legend className="mb-1.5 text-sm font-semibold">{t('exam.size')}</legend>
              <ToggleGroup
                value={[choice]}
                onValueChange={(values) => {
                  if (values[0]) onSizeChange(values[0]);
                }}
                aria-label={t('exam.size')}
                id="question-count"
                className="grid grid-cols-3 gap-1 rounded-lg bg-secondary p-1 sm:grid-cols-5"
              >
                {[
                  { value: '10', label: '10' },
                  { value: '20', label: '20' },
                  { value: '30', label: '30' },
                  {
                    value: 'OFFICIAL',
                    label: t(
                      all && c.id !== 'synthetic' ? 'exam.officialSize' : 'exam.customSize',
                      {
                        count: BLUEPRINTS[c.id].items,
                      },
                    ),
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
            <div className="min-w-0 min-[1800px]:col-start-1 min-[1800px]:row-span-6 min-[1800px]:row-start-1">
              <ExamDomainPicker
                bank={bank}
                domains={domains}
                quota={quota}
                count={n}
                onChange={onDomainsChange}
              />
            </div>
            <div className="min-w-0 min-[1800px]:col-start-2">
              <LanguageSelect
                id="exam-language-select"
                kind="question"
                language={language}
                onChange={setLanguage}
                disabled={pending}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs min-[1800px]:col-start-2">
              <span className="text-muted-foreground">{t('exam.target')}</span>
              <span className="font-semibold tabular-nums">
                {t('exam.correctCount', { count: passMark(n) })}
              </span>
            </div>
            <p
              role="status"
              className="text-xs text-muted-foreground min-[1800px]:col-start-2"
            >
              {!n
                ? t('exam.chooseDomain')
                : n === total
                  ? t('exam.allQuestions')
                  : all
                    ? t('exam.weighted')
                    : t('exam.custom')}
            </p>
            <div className="sticky bottom-0 z-10 -mx-4 border-t border-border bg-card px-4 py-2 min-[1800px]:col-start-2 sm:static sm:mx-0 sm:border-0 sm:p-0">
              <Button
                variant="default"
                className="min-h-11 w-full rounded-lg font-semibold disabled:border-muted disabled:bg-secondary disabled:text-gray-ink disabled:opacity-100"
                id="btn-start"
                disabled={!n || pending}
                onClick={onStart}
              >
                <Icon name="play" />
                {pending ? t('exam.loading') : t('exam.start', { count: n })}
              </Button>
            </div>
            {c.id === 'ccap' && (
              <p className="sub text-sm text-muted min-[1800px]:col-start-2">
                {t('exam.disclaimer')}
              </p>
            )}
            {c.id !== 'synthetic' && (
              <details className="text-xs leading-relaxed text-muted-foreground min-[1800px]:col-start-2">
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
            )}
          </section>
        </Card>
      </main>
    </div>
  );
}
