export const currencyCodes = [
  "IDR",
  "USD",
  "EUR",
  "GBP",
  "SGD",
  "JPY",
  "AUD",
  "MYR",
] as const
export type CurrencyCode = (typeof currencyCodes)[number]

export const currencyFractionDigits: Readonly<Record<CurrencyCode, number>> = {
  IDR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  SGD: 2,
  JPY: 0,
  AUD: 2,
  MYR: 2,
}
