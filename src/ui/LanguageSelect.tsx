import { useTranslation } from 'react-i18next';

import type { DisplayLanguage } from '../catalog/types';
import { i18n } from '../core/i18n';
import {
  isDisplayLanguage,
  isExplanationPreference,
  type ExplanationPreference,
} from '../core/language';
import { Field, FieldLabel } from './components/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/select';

type LanguageSelectProps = { id: string; disabled?: boolean } & (
  | {
      kind: 'ui' | 'question';
      language: DisplayLanguage;
      onChange: (language: DisplayLanguage) => void;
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
  const label = t(`language.${kind}`);
  const languageOptions = [
    ...(kind === 'explanation' ? [{ value: 'auto', label: t('language.followUi') }] : []),
    { value: 'en', label: t('english') },
    { value: 'vi', label: t('vietnamese') },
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
