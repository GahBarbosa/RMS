export function centsFromInput(value: string): number | null {
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(value.trim())) return null;
  const [integer, decimal = ""] = value.trim().replace(",", ".").split(".");
  const cents = Number(integer) * 100 + Number(decimal.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}
