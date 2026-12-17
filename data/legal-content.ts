export const legalLastUpdated = '2026-12-15';

export const termsIntroParagraphs = [
  'termsIntro1',
  'termsIntro2',
  'termsIntro3',
  'termsIntro4',
  'termsIntro5',
] as const;

export const termsHighlights = [
  'termsHighlightReturns',
  'termsHighlightExchanges',
  'termsHighlightQuality',
] as const;

export const termsReturnConditions = [
  'termsReturnCondition1',
  'termsReturnCondition2',
] as const;

export const termsReturnExclusions = [
  'termsReturnExclusion1',
  'termsReturnExclusion2',
  'termsReturnExclusion3',
  'termsReturnExclusion4',
] as const;

export const termsExchangeConditions = [
  'termsExchangeCondition1',
  'termsExchangeCondition2',
  'termsExchangeCondition3',
] as const;

export const termsExchangeExclusions = [
  'termsExchangeExclusion1',
  'termsExchangeExclusion2',
  'termsExchangeExclusion3',
  'termsExchangeExclusion4',
] as const;

export const termsIntlDamagedItems = [
  'termsIntlDamagedItem1',
  'termsIntlDamagedItem2',
  'termsIntlDamagedItem3',
  'termsIntlDamagedItem4',
] as const;

export const termsIntlNonReturnableItems = [
  'termsIntlNonReturnableItem1',
  'termsIntlNonReturnableItem2',
  'termsIntlNonReturnableItem3',
  'termsIntlNonReturnableItem4',
  'termsIntlNonReturnableItem5',
] as const;

export const termsIntlSimpleSections = [
  'termsIntlShipping',
  'termsIntlCustoms',
  'termsIntlRefunds',
  'termsIntlCancellation',
] as const;

export const termsCustomerServicePhones = [
  { label: '+962 79 888 98 11', href: 'tel:+962798889811' },
  { label: '0096278 90 20 334', href: 'tel:+962789020334' },
  { label: '0096277 93 93 93 7', href: 'tel:+962779393937' },
] as const;

export const termsRequiredKeys = [
  'termsTitle',
  'termsDescription',
  ...termsIntroParagraphs,
  ...termsHighlights.flatMap((key) => [`${key}Title`, `${key}Body`]),
  'termsReturnTitle',
  'termsReturnIntro',
  ...termsReturnConditions,
  'termsReturnExclusionsTitle',
  ...termsReturnExclusions,
  'termsExchangeTitle',
  'termsExchangeIntro',
  ...termsExchangeConditions,
  'termsExchangeExclusionsTitle',
  ...termsExchangeExclusions,
  'termsIntlTitle',
  'termsIntlIntro',
  'termsIntlDamagedTitle',
  'termsIntlDamagedBody1',
  'termsIntlDamagedListIntro',
  ...termsIntlDamagedItems,
  'termsIntlDamagedBody2',
  'termsIntlReturnsTitle',
  'termsIntlReturnsBody1',
  'termsIntlReturnsBody2',
  'termsIntlNonReturnableTitle',
  'termsIntlNonReturnableIntro',
  ...termsIntlNonReturnableItems,
  ...termsIntlSimpleSections.flatMap((section) => [`${section}Title`, `${section}Body`]),
  'termsNoticeTitle',
  'termsNoticeBody1',
  'termsNoticeBody2',
  'termsContactTitle',
  'termsContactBody',
] as const;

export const privacyProvidedItems = [
  'privacyCollectProvided1',
  'privacyCollectProvided2',
  'privacyCollectProvided3',
  'privacyCollectProvided4',
] as const;

export const privacyAutoItems = [
  'privacyCollectAuto1',
  'privacyCollectAuto2',
  'privacyCollectAuto3',
] as const;

export const privacyUseItems = [
  'privacyUse1',
  'privacyUse2',
  'privacyUse3',
  'privacyUse4',
  'privacyUse5',
  'privacyUse6',
] as const;

export const privacyShareItems = [
  'privacyShare1',
  'privacyShare2',
  'privacyShare3',
  'privacyShare4',
] as const;

export const privacyCookieItems = [
  'privacyCookie1',
  'privacyCookie2',
  'privacyCookie3',
] as const;

export const privacyRightItems = [
  'privacyRight1',
  'privacyRight2',
  'privacyRight3',
  'privacyRight4',
] as const;

export const privacySimpleSections = [
  'privacyRetention',
  'privacySecurity',
  'privacyChildren',
  'privacyThirdParty',
  'privacyChanges',
] as const;

export const privacyRequiredKeys = [
  'privacyTitle',
  'privacyDescription',
  'privacyIntro',
  'privacyCollectTitle',
  'privacyCollectIntro',
  'privacyCollectProvidedTitle',
  ...privacyProvidedItems,
  'privacyCollectAutoTitle',
  ...privacyAutoItems,
  'privacyCollectPaymentTitle',
  'privacyCollectPaymentBody',
  'privacyUseTitle',
  'privacyUseIntro',
  ...privacyUseItems,
  'privacyPaymentTitle',
  'privacyPaymentIntro',
  'privacyPaymentMethods',
  'privacyCryptoTitle',
  'privacyCryptoBody',
  'privacyDeliveryTitle',
  'privacyDeliveryBody1',
  'privacyDeliveryBody2',
  'privacyShareTitle',
  'privacyShareIntro',
  ...privacyShareItems,
  'privacyCookiesTitle',
  'privacyCookiesIntro',
  ...privacyCookieItems,
  'privacyCookiesNote',
  ...privacySimpleSections.flatMap((section) => [`${section}Title`, `${section}Body`]),
  'privacyRightsTitle',
  'privacyRightsIntro',
  ...privacyRightItems,
  'privacyRightsContact',
  'privacyContactTitle',
  'privacyContactStoreName',
  'privacyContactWebsiteLabel',
  'privacyContactEmailLabel',
  'privacyContactLocationLabel',
  'privacyContactLocation',
  'privacyContactBody',
] as const;
