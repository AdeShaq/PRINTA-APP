
export interface BankDetails {
  name: string;
  keywords: string[];
  deepLink: string | null;
  androidLink: string | null;
  iosLink: string | null;
}

// A consolidated list of Nigerian banks with keywords, deep links, and app store links.
export const Banks: BankDetails[] = [
  { name: 'Access Bank', keywords: ['access bank', 'access more', 'access'], deepLink: 'accessbank://', androidLink: 'https://play.google.com/store/apps/details?id=com.accessbank.mobile', iosLink: 'https://apps.apple.com/ng/app/access-more/id1501024389' },
  { name: 'GTBank', keywords: ['guaranty trust bank', 'gtbank', 'gtb', 'gtco', 'gtworld'], deepLink: 'gtworld://', androidLink: 'https://play.google.com/store/apps/details?id=com.gtbank.app', iosLink: 'https://apps.apple.com/ng/app/gtworld/id1227647130' },
  { name: 'Kuda Bank', keywords: ['kuda bank', 'kuda'], deepLink: 'kudabank://', androidLink: 'https://play.google.com/store/apps/details?id=com.kudabank', iosLink: 'https://apps.apple.com/ng/app/kuda-free-transfer-payment/id1467373738' },
  { name: 'Zenith Bank', keywords: ['zenith bank', 'zenith'], deepLink: 'zenithbank://', androidLink: 'https://play.google.com/store/apps/details?id=com.zenithbank.mobile', iosLink: 'https://apps.apple.com/ng/app/zenith-bank-eazymoney/id732850254' },
  { name: 'First Bank', keywords: ['first bank of nigeria', 'first bank', 'firstbank', 'fbn', 'firstmobile'], deepLink: 'firstmonie://', androidLink: 'https://play.google.com/store/apps/details?id=com.firstbank.mobile', iosLink: 'https://apps.apple.com/cy/app/firstmobile-app/id1039809331' },
  { name: 'UBA', keywords: ['united bank for africa', 'uba'], deepLink: 'ubamobile://', androidLink: 'https://play.google.com/store/apps/details?id=com.uba.vericash', iosLink: 'https://apps.apple.com/ng/app/uba-mobile-banking/id1000669926' },
  { name: 'OPay', keywords: ['opay'], deepLink: 'opay://', androidLink: 'https://play.google.com/store/apps/details?id=team.opay.pay', iosLink: 'https://apps.apple.com/ng/app/opay-we-are-beyond-banking/id1463776084' },
  { name: 'PalmPay', keywords: ['palmpay'], deepLink: 'palmpay://', androidLink: 'https://play.google.com/store/apps/details?id=com.transsnet.palmpay', iosLink: 'https://apps.apple.com/ng/app/palmpay-transfers-bills/id1479656820' },
  { name: 'ALAT', keywords: ['alat by wema', 'wema bank', 'alat'], deepLink: 'alat://', androidLink: 'https://play.google.com/store/apps/details?id=com.wemabank.alat.prod', iosLink: 'https://apps.apple.com/ng/app/alat/id1225838613' },
  { name: 'Fidelity Bank', keywords: ['fidelity bank', 'fidelity'], deepLink: 'fidelity://', androidLink: 'https://play.google.com/store/apps/details?id=com.interswitchng.www', iosLink: 'https://apps.apple.com/ng/app/fidelity-online-banking/id1051038075' },
  { name: 'Sterling Bank', keywords: ['sterling bank', 'onebank', 'sterling'], deepLink: 'sterling://', androidLink: 'https://play.google.com/store/apps/details?id=com.sterlingng.sterlingmobile', iosLink: 'https://apps.apple.com/ng/app/sterling-onebank/id1489139430' },
  { name: 'FCMB', keywords: ['first city monument bank', 'fcmb'], deepLink: 'fcmbmobile://', androidLink: 'https://play.google.com/store/apps/details?id=com.appzonegroup.fcmb', iosLink: 'https://apps.apple.com/ng/app/fcmb-mobile/id1444638628' },
  { name: 'Moniepoint', keywords: ['moniepoint'], deepLink: 'moniepoint://', androidLink: 'https://play.google.com/store/apps/details?id=com.moniepoint.business', iosLink: 'https://apps.apple.com/ng/app/moniepoint-personal-banking/id6452756675' },
  { name: 'Keystone Bank', keywords: ['keystone bank', 'keymobile', 'keystone'], deepLink: 'keymobile://', androidLink: 'https://play.google.com/store/apps/details?id=com.qucoon.keystonemobilebankingapp', iosLink: 'https://apps.apple.com/ng/app/keymobile/id1332114961' },
  { name: 'VBank', keywords: ['vbank', 'vfd', 'v by vfd'], deepLink: 'vfd://', androidLink: 'https://play.google.com/store/apps/details?id=com.vfd.app', iosLink: 'https://apps.apple.com/ng/app/v-by-vfd/id1462870303' },
  { name: 'PiggyVest', keywords: ['piggyvest'], deepLink: 'piggyvest://', androidLink: 'https://play.google.com/store/apps/details?id=com.piggyvest', iosLink: 'https://apps.apple.com/ng/app/piggyvest/id1218435511' },
  { name: 'Stanbic IBTC Bank', keywords: ['stanbic ibtc bank', 'stanbic'], deepLink: 'stanbic://', androidLink: null, iosLink: null },
  { name: 'Union Bank', keywords: ['union bank'], deepLink: 'unionbank://', androidLink: null, iosLink: null },
  { name: 'Polaris Bank', keywords: ['polaris bank', 'polaris'], deepLink: 'polaris://', androidLink: null, iosLink: null },
];

/**
 * Finds a matching bank from our list based on the printer's input.
 * @param bankName The bank name string provided by the printer.
 * @returns The matched BankDetails object or undefined if no match is found.
 */
export const findBank = (bankName: string): BankDetails | undefined => {
    const normalizedBankName = bankName.toLowerCase().trim();
    if (!normalizedBankName) return undefined;
    
    return Banks.find(bank => 
        bank.keywords.some(keyword => normalizedBankName.includes(keyword))
    );
};
