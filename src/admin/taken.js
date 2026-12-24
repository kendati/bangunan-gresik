/** Tanggal pengambilan foto dari EXIF atau XMP, atau null. */
export function takenDate(text) {
  const m = text.match(/(20\d\d):(0[1-9]|1[0-2]):(0[1-9]|[12]\d|3[01]) \d\d:\d\d:\d\d/) || text.match(/xmp:CreateDate(?:="|>)(20\d\d)-(\d\d)-(\d\d)/);
  return m ? m.slice(1, 4).join('-') : null;
}
