import { useTranslation } from 'react-i18next';

interface LogData {
  situation: string;
  analysis: string;
  result: string;
  experience: string;
}

interface Props {
  data: LogData;
  onChange: (data: LogData) => void;
  showExperience: boolean;
  experienceRequired: boolean;
}

function TextareaField({
  testId,
  value,
  onChange,
  placeholder,
  label,
}: {
  testId: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <div className="space-y-1">
      <label className="text-xs uppercase tracking-wide text-stone-500">{label}</label>
      <textarea
        data-testid={testId}
        rows={Math.max(3, value.split('\n').length)}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full resize-none rounded border border-stone-200 bg-white p-3 font-mono text-sm focus:border-stone-800 focus:outline-none placeholder:text-stone-400"
        placeholder={placeholder}
      />
    </div>
  );
}

export default function LogEditor({ data, onChange, showExperience, experienceRequired }: Props) {
  const { t } = useTranslation();

  const update = (field: keyof LogData) => (value: string) => {
    onChange({ ...data, [field]: value });
  };

  return (
    <div data-testid="log-editor" className="space-y-4">
      <TextareaField
        testId="log-field-situation"
        value={data.situation}
        onChange={update('situation')}
        placeholder={t('workshop.placeholder.situation')}
        label={t('workshop.field.situation')}
      />
      <TextareaField
        testId="log-field-analysis"
        value={data.analysis}
        onChange={update('analysis')}
        placeholder={t('workshop.placeholder.analysis')}
        label={t('workshop.field.analysis')}
      />
      <TextareaField
        testId="log-field-result"
        value={data.result}
        onChange={update('result')}
        placeholder={t('workshop.placeholder.result')}
        label={t('workshop.field.result')}
      />
      {showExperience && (
        <TextareaField
          testId="log-field-experience"
          value={data.experience}
          onChange={update('experience')}
          placeholder={
            experienceRequired
              ? t('workshop.toast.new_cognition_requires_experience')
              : t('workshop.placeholder.experience')
          }
          label={t('workshop.field.experience')}
        />
      )}
    </div>
  );
}

export type { LogData };
