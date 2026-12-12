/**
 * Money is stored as integer paise so sums never drift (₹1 = 100 paise).
 * Convert only at the edges: user input in, formatted text out.
 */
export type Paise = number;

export function rupeesToPaise(rupees: number): Paise {
  if (!Number.isFinite(rupees)) {
    throw new RangeError(`Invalid rupee amount: ${rupees}`);
  }
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: Paise): number {
  return paise / 100;
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

export function formatPaise(paise: Paise): string {
  return inr.format(paiseToRupees(paise));
}
