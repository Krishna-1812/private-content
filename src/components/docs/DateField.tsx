import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { TextField } from '@/components/ui';
import {
  datePlaceholder,
  formatDateInput,
  isoToInput,
  parseDateInput,
  type DateOrder,
} from '@/features/docs/dates';

/** A date typed as digits in the local order (DD/MM/YYYY in India). Reports ISO "YYYY-MM-DD" or "". */
export function DateField({
  label,
  value,
  order,
  onChange,
}: {
  label: string;
  value: string;
  order: DateOrder;
  onChange: (iso: string) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState(() => isoToInput(value, order));
  const complete = text.replace(/\D/g, '').length === 8;
  const invalid = complete && !parseDateInput(text, order);
  return (
    <TextField
      label={label}
      value={text}
      placeholder={datePlaceholder(order)}
      keyboardType="number-pad"
      maxLength={10}
      mono
      error={invalid ? t('docs.check.date') : undefined}
      onChangeText={(raw) => {
        const next = formatDateInput(raw, order);
        setText(next);
        onChange(parseDateInput(next, order) ?? '');
      }}
    />
  );
}
