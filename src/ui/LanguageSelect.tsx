import { useTranslation } from 'react-i18next';

import type { DisplayLanguage } from '../catalog/types';
import { i18n } from '../core/i18n';
import { isDisplayLanguage } from '../core/language';
import { Field, FieldLabel } from './components/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/select';

export function LanguageSelect({
  language,
  onChange,
  id,
  kind,
  disabled = false,
}: {
  language: DisplayLanguage;
  onChange: (language: DisplayLanguage) => void;
  id: string;
  kind: 'ui' | 'question';
  disabled?: boolean;
}) {
  const { t } = useTranslation('practice', { i18n });
  const label = t(kind === 'ui' ? 'language.ui' : 'language.question');
  const languageOptions = [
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
          if (isDisplayLanguage(value)) onChange(value);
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
