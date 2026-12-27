export function teamPhone(input: string): string | null {
  const value = input.replace(/[\s().-]/g, "");
  const phone = value.replace(/^(?:0|254|\+254)?([17]\d{8})$/, "+254$1").replace(/^00/, "+");
  if (phone.startsWith("+254") && !/^\+254[1-9]\d{8}$/.test(phone)) return null;
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : null;
}
