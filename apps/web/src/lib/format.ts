const number = new Intl.NumberFormat("pt-AO", { maximumFractionDigits: 0 });

export const kz = {
  format: (value: number): string => `${number.format(value)} Kz`,
};

export const compactNumber = new Intl.NumberFormat("pt-AO", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString("pt-AO", {
    timeZone: "Africa/Luanda",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });