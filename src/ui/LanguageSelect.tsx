import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import type { DisplayLanguage, StudyLanguage } from '../catalog/types';
import { i18n } from '../core/i18n';
import {
  isDisplayLanguage,
  isExplanationPreference,
  isStudyLanguage,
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
