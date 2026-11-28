import { toast } from '../components/ui';
import { EMBEDDED, getSaver } from './host';

/** Excel'in Türkçe ayarlarıyla açılan (noktalı virgül, BOM) CSV üretir. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (value: string | number) => {
    let text = typeof value === 'number' ? String(value).replace('.', ',') : value;
    // Metinler formül olarak yorumlanmasın (sayılar olduğu gibi kalır)
    if (typeof value === 'string' && /^[=+\-@]/.test(text)) text = `'${text}`;
    return /[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return '﻿' + rows.map((row) => row.map(cell).join(';')).join('\r\n');
}

export function downloadCsv(name: string, rows: (string | number)[][]) {
  if (EMBEDDED) {
    void getSaver().then((saver) =>
      saver?.save({ filename: name, data: toCsv(rows) }).catch((error: { code?: string }) => {
        if (error.code !== 'declined') toast('Dosya indirilemedi. Biraz sonra yeniden dene.');
      }),
    );
    return;
  }
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
