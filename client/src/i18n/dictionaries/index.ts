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
import { products as productsAr } from './products.ar';
import { products as productsEn } from './products.en';
import { products as productsFr } from './products.fr';
import { categories as categoriesAr } from './categories.ar';
import { categories as categoriesEn } from './categories.en';
import { categories as categoriesFr } from './categories.fr';
import { customers as customersAr } from './customers.ar';
import { customers as customersEn } from './customers.en';
import { customers as customersFr } from './customers.fr';
import { callcenter as callcenterAr } from './callcenter.ar';
import { callcenter as callcenterEn } from './callcenter.en';
import { callcenter as callcenterFr } from './callcenter.fr';
import { delivery as deliveryAr } from './delivery.ar';
import { delivery as deliveryEn } from './delivery.en';
import { delivery as deliveryFr } from './delivery.fr';
import { settings as settingsAr } from './settings.ar';
import { settings as settingsEn } from './settings.en';
import { settings as settingsFr } from './settings.fr';
import { reports as reportsAr } from './reports.ar';
import { reports as reportsEn } from './reports.en';
import { reports as reportsFr } from './reports.fr';
import { offers as offersAr } from './offers.ar';
import { offers as offersEn } from './offers.en';
import { offers as offersFr } from './offers.fr';
import { funnels as funnelsAr } from './funnels.ar';
import { funnels as funnelsEn } from './funnels.en';
import { funnels as funnelsFr } from './funnels.fr';
import { funnelImport as funnelImportAr } from './funnelimport.ar';
import { funnelImport as funnelImportEn } from './funnelimport.en';
import { funnelImport as funnelImportFr } from './funnelimport.fr';
import { appearance as appearanceAr } from './appearance.ar';
import { appearance as appearanceEn } from './appearance.en';
import { appearance as appearanceFr } from './appearance.fr';
import { editor as editorAr } from './editor.ar';
import { editor as editorEn } from './editor.en';
import { editor as editorFr } from './editor.fr';
import { templateEditor as templateEditorAr } from './templateeditor.ar';
import { templateEditor as templateEditorEn } from './templateeditor.en';
import { templateEditor as templateEditorFr } from './templateeditor.fr';

export const dictionaries = {
  ar: { ...authAr, ...shellAr, ...ordersAr, ...homeAr, ...productsAr, ...categoriesAr, ...customersAr, ...callcenterAr, ...deliveryAr, ...settingsAr, ...reportsAr, ...offersAr, ...funnelsAr, ...funnelImportAr, ...appearanceAr, ...editorAr, ...templateEditorAr },
  en: { ...authEn, ...shellEn, ...ordersEn, ...homeEn, ...productsEn, ...categoriesEn, ...customersEn, ...callcenterEn, ...deliveryEn, ...settingsEn, ...reportsEn, ...offersEn, ...funnelsEn, ...funnelImportEn, ...appearanceEn, ...editorEn, ...templateEditorEn },
  fr: { ...authFr, ...shellFr, ...ordersFr, ...homeFr, ...productsFr, ...categoriesFr, ...customersFr, ...callcenterFr, ...deliveryFr, ...settingsFr, ...reportsFr, ...offersFr, ...funnelsFr, ...funnelImportFr, ...appearanceFr, ...editorFr, ...templateEditorFr },
};
