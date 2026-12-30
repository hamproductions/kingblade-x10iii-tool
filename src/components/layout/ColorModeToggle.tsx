import { FaMoon, FaSun } from 'react-icons/fa6';
import { useTranslation } from 'react-i18next';
import { IconButton } from '../ui/styled/icon-button';
import { useColorModeContext } from '~/context/ColorModeContext';

export function ColorModeToggle() {
  const { t } = useTranslation();
  const { colorMode, setColorMode } = useColorModeContext();
  return (
    <IconButton
      variant="subtle"
      aria-label={t('toggle_color_mode')}
      onClick={() => setColorMode?.(colorMode === 'dark' ? 'light' : 'dark')}
    >
      {colorMode === 'dark' ? <FaMoon /> : <FaSun />}
    </IconButton>
  );
}
