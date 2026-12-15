const number = new Intl.NumberFormat("pt-AO", { maximumFractionDigits: 0 });

export const kz = {
  format: (value: number): string => `${number.format(value)} Kz`,
};

export const compactNumber = new Intl.NumberFormat("pt-AO", {
  notation: "compact",
  maximumFractionDigits: 1,
});