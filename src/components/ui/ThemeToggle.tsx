import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export function ThemeToggle({ showLabel = false, className = '' }: { showLabel?: boolean; className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'light';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
      title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
      className={`inline-flex items-center justify-center gap-2 h-9 ${
        showLabel ? 'px-3' : 'w-9'
      } rounded-lg border transition-all duration-150 ${
        isLight
          ? 'bg-white border-[#D6DCE2] text-[#1E242B] hover:border-[#2FB463] shadow-sm'
          : 'bg-[#17191B] border-[#272C32] text-[#C0C7D0] hover:text-white hover:border-[#39414B]'
      } ${className}`}
    >
      {isLight ? (
        <Moon className="h-4 w-4 text-[#34404D]" />
      ) : (
        <Sun className="h-4 w-4 text-[#2FB463]" />
      )}
      {showLabel && (
        <span className="text-xs font-medium whitespace-nowrap">
          {isLight ? 'Dark' : 'Light'}
        </span>
      )}
    </button>
  );
}
