import { auth as authAr } from './auth.ar';
import { auth as authEn } from './auth.en';
import { auth as authFr } from './auth.fr';
import { shell as shellAr } from './shell.ar';
import { shell as shellEn } from './shell.en';
import { shell as shellFr } from './shell.fr';

export const dictionaries = {
  ar: { ...authAr, ...shellAr },
  en: { ...authEn, ...shellEn },
  fr: { ...authFr, ...shellFr },
};
