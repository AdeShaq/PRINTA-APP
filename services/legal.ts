// Business details used by the Terms of Service, Privacy Policy and footer.
//
// Values in [[DOUBLE_BRACKETS]] are not known yet and MUST be filled in before
// launch. `legalPlaceholdersRemaining()` lists them; the legal pages show a
// warning banner while any remain.

import { LEGAL_VERSION } from '../shared/config.js';

export const LEGAL = {
  productName: 'PRINTA',
  /** Registered name of the business operating PRINTA (from the footer: "XGC - PRINTA"). */
  legalEntityName: '[[LEGAL_ENTITY_NAME]]',
  /** CAC registration number (RC/BN). */
  registrationNumber: '[[CAC_REGISTRATION_NUMBER]]',
  address: '[[REGISTERED_ADDRESS]]',
  supportEmail: '[[SUPPORT_EMAIL]]',
  privacyEmail: '[[PRIVACY_EMAIL]]',
  /** Data Protection Officer (required for data controllers of major importance under the NDPA). */
  dpoContact: '[[DPO_NAME_AND_EMAIL]]',
  websiteUrl: '[[WEBSITE_URL]]',
  governingLaw: 'the Federal Republic of Nigeria',
  disputeVenue: '[[DISPUTE_VENUE_CITY]]',
  effectiveDate: LEGAL_VERSION,
  /** Where Appwrite stores the data (the project's region). */
  hostingRegion: 'Frankfurt, Germany (European Union)',
  copyrightHolder: 'XGC - PRINTA',
} as const;

export function legalPlaceholdersRemaining(): string[] {
  return Object.values(LEGAL).filter((v) => typeof v === 'string' && /\[\[.+\]\]/.test(v)) as string[];
}

/** Show a value, or a readable stand-in while it is still a placeholder. */
export function legalValue(value: string): string {
  return /\[\[.+\]\]/.test(value) ? `[to be provided: ${value.slice(2, -2).toLowerCase().replace(/_/g, ' ')}]` : value;
}
