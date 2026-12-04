import { useTranslation } from 'react-i18next';

import type { DisplayLanguage, StudyLanguage } from '#/catalog/types.ts';
import { i18n } from '#/core/i18n.ts';
import {
  bilingualLocale,
  bilingualStudyLanguage,
  DISPLAY_LOCALES,
  isDisplayLanguage,
  isExplanationPreference,
  isStudyLanguage,
  LOCALE_LABELS,
  ORIGINAL_LOCALE,
  TRANSLATION_LOCALES,
  UI_LOCALES,
  type ExplanationPreference,
} from '#/core/language.ts';
import { Field, FieldLabel } from '#/ui/components/field.tsx';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/ui/components/select.tsx';

import { changeReadingView } from './reading-transition';

type LanguageSelectProps = { id: string; disabled?: boolean; compact?: boolean } & (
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
  const { id, kind, language, disabled = false, compact = false } = props;
  const { t } = useTranslation('practice', { i18n });
  const label = t(kind === 'study' ? 'language.question' : `language.${kind}`);
  const languageOptions = [
    ...(kind === 'explanation' ? [{ value: 'auto', label: t('language.followUi') }] : []),
    ...(kind === 'ui' ? UI_LOCALES : DISPLAY_LOCALES).map((locale) => ({
      value: locale,
      label: LOCALE_LABELS[locale],
    })),
    ...(kind === 'study'
      ? TRANSLATION_LOCALES.map((locale) => ({
          value: bilingualStudyLanguage(locale),
          label: LOCALE_LABELS[ORIGINAL_LOCALE] + ' + ' + LOCALE_LABELS[locale],
        }))
      : []),
  ];
  const translatedLocale = bilingualLocale(language);
  const shortLabel = translatedLocale
    ? `${ORIGINAL_LOCALE.toUpperCase()} + ${translatedLocale.toUpperCase()}`
    : language.toUpperCase();
  const shortStudy = compact && kind === 'study';
  const control = (
    <Select
      disabled={disabled}
      items={languageOptions}
      value={language}
      onValueChange={(value) => {
        if (value === language) return;
        if (props.kind === 'explanation') {
          if (isExplanationPreference(value)) changeReadingView(() => props.onChange(value));
        } else if (props.kind === 'study') {
          if (isStudyLanguage(value)) changeReadingView(() => props.onChange(value));
        } else if (isDisplayLanguage(value)) {
          if (props.kind === 'ui') changeReadingView(() => props.onChange(value));
          else props.onChange(value);
        }
      }}
    >
      <SelectTrigger
        id={id}
        aria-label={compact ? label : undefined}
        className={
          compact
            ? 'w-auto max-w-[50vw] shrink-0 border-transparent bg-secondary px-2 shadow-none'
            : undefined
        }
      >
        {shortStudy ? (
          <>
            <SelectValue className="max-md:hidden" />
            <span className="md:hidden">{shortLabel}</span>
          </>
        ) : (
          <SelectValue />
        )}
      </SelectTrigger>
      <SelectContent
        align={compact ? 'end' : 'start'}
        aria-label={label}
      >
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
  );

  if (compact) return control;

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {control}
    </Field>
  );
}
