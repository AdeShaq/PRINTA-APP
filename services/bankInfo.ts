
export interface BankDetails {
  name: string;
  keywords: string[];
  deepLink: string;
}

// A consolidated list of Nigerian banks with keywords for matching and their deep link URI schemes.
export const Banks: BankDetails[] = [
  { name: 'Access Bank', keywords: ['access bank', 'access'], deepLink: 'accessbank://' },
  { name: 'GTBank', keywords: ['guaranty trust bank', 'gtbank', 'gtb', 'gtco'], deepLink: 'gtworld://' },
  { name: 'Kuda Bank', keywords: ['kuda bank', 'kuda'], deepLink: 'kudabank://' },
  { name: 'Zenith Bank', keywords: ['zenith bank', 'zenith'], deepLink: 'zenithbank://' },
  { name: 'First Bank', keywords: ['first bank of nigeria', 'first bank', 'firstbank', 'fbn'], deepLink: 'firstmonie://' },
  { name: 'UBA', keywords: ['united bank for africa', 'uba'], deepLink: 'ubamobile://' },
  { name: 'OPay', keywords: ['opay'], deepLink: 'opay://' },
  // FIX: Corrected a typo `name:g` to `name:`. This resolves the `Cannot find name 'g'` error.
  { name: 'PalmPay', keywords: ['palmpay'], deepLink: 'palmpay://' },
  { name: 'ALAT', keywords: ['alat by wema', 'wema bank', 'alat'], deepLink: 'alat://' },
  { name: 'Fidelity Bank', keywords: ['fidelity bank', 'fidelity'], deepLink: 'fidelity://' },
  { name: 'Sterling Bank', keywords: ['sterling bank', 'onebank', 'sterling'], deepLink: 'sterling://' },
  { name: 'FCMB', keywords: ['first city monument bank', 'fcmb'], deepLink: 'fcmbmobile://' },
  { name: 'Moniepoint', keywords: ['moniepoint'], deepLink: 'moniepoint://' },
  { name: 'Keystone Bank', keywords: ['keystone bank', 'keystone'], deepLink: 'keymobile://' },
  { name: 'VBank', keywords: ['vbank', 'vfd'], deepLink: 'vfd://' },
  { name: 'Stanbic IBTC Bank', keywords: ['stanbic ibtc bank', 'stanbic'], deepLink: 'stanbic://' },
  { name: 'Union Bank', keywords: ['union bank'], deepLink: 'unionbank://' },
  { name: 'Polaris Bank', keywords: ['polaris bank', 'polaris'], deepLink: 'polaris://' },
  { name: 'PiggyVest', keywords: ['piggyvest'], deepLink: 'piggyvest://' },
];

/**
 * Finds a matching bank from our list based on the printer's input.
 * @param bankName The bank name string provided by the printer.
 * @returns The matched BankDetails object or undefined if no match is found.
 */
export const findBank = (bankName: string): BankDetails | undefined => {
    const normalizedBankName = bankName.toLowerCase().trim();
    if (!normalizedBankName) return undefined;
    
    // Using .find() is efficient as it stops on the first match.
    // The logic checks if any of the bank's keywords are present in the user-provided bank name.
    return Banks.find(bank => 
        bank.keywords.some(keyword => normalizedBankName.includes(keyword))
    );
};
