import { useTranslation } from 'react-i18next';

import type { DisplayLanguage } from '../catalog/types';
import { i18n } from '../core/i18n';
import { isDisplayLanguage } from '../core/language';
import { Field, FieldLabel } from './components/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/select';

export function LanguageSelect({
  language,
  onChange,
  id = 'language-select',
}: {
  language: DisplayLanguage;
  onChange: (language: DisplayLanguage) => void;
  id?: string;
}) {
  // Application chrome remains Vietnamese; the content locale is independent.
  const { t } = useTranslation('practice', { i18n, lng: 'vi' });
  const languageOptions = [
    { value: 'en', label: t('english') },
    { value: 'vi', label: t('vietnamese') },
  ];

  return (
    <Field>
      <FieldLabel htmlFor={id}>{t('language')}</FieldLabel>
      <Select
        items={languageOptions}
        value={language}
        onValueChange={(value) => {
          if (isDisplayLanguage(value)) onChange(value);
        }}
      >
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent aria-label={t('language')}>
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
