import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import type { DisplayLanguage, StudyLanguage } from '../catalog/types';
import { i18n } from '../core/i18n';
import {
  isDisplayLanguage,
  isExplanationPreference,
  isStudyLanguage,
  ORIGINAL_LOCALE,
  TRANSLATION_LOCALES,
  type ReadingMode,
  type TranslationLocale,
  type ExplanationPreference,
} from '../core/language';
import { Button } from './components/button';
import { Field, FieldLabel } from './components/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/select';

type LanguageSelectProps = { id: string; disabled?: boolean } & (
  | {
      kind: 'ui' | 'question';
      language: DisplayLanguage;
      onChange: (language: DisplayLanguage) => void;
    }
  | {
      kind: 'study';
      language: StudyLanguage;
      onChange: (language: StudyLanguage) => void;
    }
  | {
      kind: 'explanation';
      language: ExplanationPreference;
      onChange: (language: ExplanationPreference) => void;
    }
);

export function LanguageSelect(props: LanguageSelectProps) {
  const { id, kind, language, disabled = false } = props;
  const { t } = useTranslation('practice', { i18n });
  const label = t(kind === 'study' ? 'language.question' : `language.${kind}`);
  const languageOptions = [
    ...(kind === 'explanation' ? [{ value: 'auto', label: t('language.followUi') }] : []),
    { value: 'en', label: t('english') },
    { value: 'vi', label: t('vietnamese') },
    ...(kind === 'study' ? [{ value: 'bilingual', label: t('language.bilingual') }] : []),
  ];

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        disabled={disabled}
        items={languageOptions}
        value={language}
        onValueChange={(value) => {
          if (props.kind === 'explanation') {
            if (isExplanationPreference(value)) props.onChange(value);
          } else if (props.kind === 'study') {
            if (isStudyLanguage(value)) props.onChange(value);
          } else if (isDisplayLanguage(value)) props.onChange(value);
        }}
      >
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent aria-label={label}>
          {languageOptions.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

export function LanguageToggle({
  kind,
  target,
  onClick,
  className,
}: {
  kind: 'question' | 'explanation';
  target: StudyLanguage;
  onClick: () => void;
  className?: string;
}) {
  const { t } = useTranslation('practice', { i18n });
  const label = t(
    target === 'bilingual' ? 'language.bilingualShort' : target === 'en' ? 'english' : 'vietnamese',
  );
  const action = t(kind === 'question' ? 'language.switchQuestion' : 'language.switchExplanation', {
    language: label,
  });

  return (
    <Button
      id={kind + '-language-toggle'}
      variant="outline"
      size="sm"
      className={className}
      aria-label={action}
      title={action}
      onClick={onClick}
    >
      <Languages
        className="size-3.5"
        aria-hidden="true"
      />
      {label}
    </Button>
  );
}

type AssistanceProps = {
  mode: ReadingMode;
  translationLocale: TranslationLocale;
  setTranslationLocale: (locale: TranslationLocale) => void;
  setMode: (mode: ReadingMode) => void;
  switchQuestionLanguage: () => void;
};

export function LanguageAssistance({
  model,
  loading,
}: {
  model: AssistanceProps;
  loading?: boolean;
}) {
  const { t } = useTranslation('practice', { i18n });
  const { mode, translationLocale, setMode, setTranslationLocale, switchQuestionLanguage } = model;
  const original = ORIGINAL_LOCALE.toUpperCase();
  const translated = translationLocale.toUpperCase();
  const modes: { value: ReadingMode; label: string }[] = [
    { value: 'original', label: t('language.originalMode', { language: original }) },
    {
      value: 'bilingual',
      label: t('language.bilingualMode', { language: original + ' + ' + translated }),
    },
    { value: 'translation', label: t('language.translationMode', { language: translated }) },
  ];
  const label =
    mode === 'bilingual'
      ? original + ' + ' + translated
      : mode === 'original'
        ? original
        : translated;

  return (
    <div
      className="flex shrink-0 items-center"
      role="group"
      aria-label={t('language.assistance')}
      aria-busy={loading}
    >
      <Button
        id="question-language-toggle"
        variant="outline"
        size="sm"
        className="rounded-r-none px-2"
        aria-label={t('language.toggleAssistance')}
        aria-pressed={mode !== 'original'}
        onClick={switchQuestionLanguage}
      >
        <Languages
          className="size-3.5"
          aria-hidden="true"
        />
        {label}
      </Button>
      <Select
        items={modes}
        value={mode}
        onValueChange={(value) => {
          if (value === 'original' || value === 'bilingual' || value === 'translation')
            setMode(value);
        }}
      >
        <SelectTrigger
          id="question-reading-mode"
          aria-label={t('language.readingMode')}
          className="w-auto rounded-l-none border-l-0 px-2 shadow-xs max-[760px]:min-w-11"
        />
        <SelectContent
          align="end"
          aria-label={t('language.readingMode')}
        >
          {modes.map((item) => (
            <SelectItem
              key={item.value}
              value={item.value}
            >
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {TRANSLATION_LOCALES.length > 1 && (
        <Select
          value={translationLocale}
          onValueChange={(value) => {
            const locale = TRANSLATION_LOCALES.find((item) => item === value);
            if (locale) setTranslationLocale(locale);
          }}
        >
          <SelectTrigger aria-label={t('language.translationLocale')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent aria-label={t('language.translationLocale')}>
            {TRANSLATION_LOCALES.map((locale) => (
              <SelectItem
                key={locale}
                value={locale}
              >
                {locale.toUpperCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
