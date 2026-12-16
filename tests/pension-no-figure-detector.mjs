// Shared detector for the pension income-limit regression tests.
// Benefit amounts (for example, a monthly pension) are allowed; income limits are not.
export const PENSION_INCOME_FIGURE = /20,?000|1,?20,?000|1\.2 ?(lakh|ಲಕ್ಷ|लाख)|32,?000|3,?00,?000/i;
const MONEY = /(?:₹|\bRs\.?\b|rupee)/i;
const INCOME_WORD = /(?:income|earn|आय|कमा|ಆದಾಯ|ಸಂಪಾದ)/i;

/** True when text contains a known pension income-limit figure, or a money amount on an income line. */
export function hasPensionIncomeFigure(text) {
  const value = String(text ?? '');
  if (PENSION_INCOME_FIGURE.test(value)) return true;
  return value.split(/\r?\n/).some(line => MONEY.test(line) && INCOME_WORD.test(line));
}
