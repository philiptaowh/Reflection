import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';

interface Props {
  value: string;
  onChange: (value: string) => void;
}

export default function SearchBar({ value, onChange }: Props) {
  const { t } = useTranslation();

  return (
    <div className="relative">
      <Search
        size={14}
        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400"
      />
      <input
        data-testid="cognition-search-input"
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t('library.search.placeholder')}
        className="w-full pl-8 pr-3 py-2 text-sm rounded border border-stone-200 bg-white focus:border-stone-800 focus:outline-none placeholder:text-stone-400"
      />
    </div>
  );
}
