import type { Language } from '../catalog/types';
import { Field, FieldLabel } from './components/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './components/select';

const languageOptions = [
  { value: 'en', label: 'English' },
  { value: 'vi', label: 'Tiếng Việt' },
  { value: 'both', label: 'English + Tiếng Việt' },
];

export function LanguageSelect({
  language,
  onChange,
  id = 'language-select',
}: {
  language: Language;
  onChange: (language: Language) => void;
  id?: string;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>Ngôn ngữ</FieldLabel>
      <Select
        items={languageOptions}
        value={language}
        onValueChange={(value) => {
          if (value === 'en' || value === 'vi' || value === 'both') {
            onChange(value);
          }
        }}
      >
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent aria-label="Ngôn ngữ">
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
