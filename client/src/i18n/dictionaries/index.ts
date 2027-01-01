import { auth as authAr } from './auth.ar';
import { auth as authEn } from './auth.en';
import { auth as authFr } from './auth.fr';
import { shell as shellAr } from './shell.ar';
import { shell as shellEn } from './shell.en';
import { shell as shellFr } from './shell.fr';
import { orders as ordersAr } from './orders.ar';
import { orders as ordersEn } from './orders.en';
import { orders as ordersFr } from './orders.fr';
import { home as homeAr } from './home.ar';
import { home as homeEn } from './home.en';
import { home as homeFr } from './home.fr';

export const dictionaries = {
  ar: { ...authAr, ...shellAr, ...ordersAr, ...homeAr },
  en: { ...authEn, ...shellEn, ...ordersEn, ...homeEn },
  fr: { ...authFr, ...shellFr, ...ordersFr, ...homeFr },
};
