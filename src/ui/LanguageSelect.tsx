import { useTranslation } from 'react-i18next';

import type { DisplayLanguage, StudyLanguage } from '../catalog/types';
import { useContentCert } from '../core/ContentLanguageScope';
import { i18n } from '../core/i18n';
import {
  bilingualStudyLanguage,
  contentLocales,
  isDisplayLanguage,
  isExplanationPreference,
  isStudyLanguage,
  LOCALE_LABELS,
  ORIGINAL_LOCALE,
  TRANSLATION_LOCALES,
  UI_LOCALES,
  type ExplanationPreference,
} from '../core/language';
import { Field, FieldLabel } from './components/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/select';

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
  const locales = contentLocales(useContentCert());
  const label = t(kind === 'study' ? 'language.question' : `language.${kind}`);
  const languageOptions = [
    ...(kind === 'explanation' ? [{ value: 'auto', label: t('language.followUi') }] : []),
    ...(kind === 'ui' ? UI_LOCALES : locales).map((locale) => ({
      value: locale,
      label: LOCALE_LABELS[locale],
    })),
    ...(kind === 'study'
      ? TRANSLATION_LOCALES.filter((locale) => locales.includes(locale)).map((locale) => ({
          value: bilingualStudyLanguage(locale),
          label: LOCALE_LABELS[ORIGINAL_LOCALE] + ' + ' + LOCALE_LABELS[locale],
        }))
      : []),
  ];
  const control = (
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
      <SelectTrigger
        id={id}
        aria-label={compact ? label : undefined}
        className={compact ? 'w-auto max-w-[50vw] shrink-0 px-2' : undefined}
      >
        <SelectValue />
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
