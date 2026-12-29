// يصنع ملف إكسل حقيقي (xlsx) داخل المتصفح بلا مكتبات: ملفات XML داخل أرشيف zip غير مضغوط

function zip(files) {
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const pack = list => { // [القيمة، عدد البايتات]
    const v = new DataView(new ArrayBuffer(list.reduce((n, x) => n + x[1], 0)));
    let at = 0;
    for (const [value, size] of list) { size === 4 ? v.setUint32(at, value, true) : v.setUint16(at, value, true); at += size; }
    return new Uint8Array(v.buffer);
  };
  const parts = [], index = [];
  let offset = 0, indexSize = 0;
  for (const [path, text] of Object.entries(files)) {
    const name = new TextEncoder().encode(path), data = new TextEncoder().encode(text);
    const info = [[20, 2], [0, 2], [0, 2], [0, 2], [0x21, 2], [crc(data), 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]];
    const head = pack([[0x04034b50, 4], ...info]);
    const entry = pack([[0x02014b50, 4], [20, 2], ...info, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]]);
    parts.push(head, name, data);
    index.push(entry, name);
    offset += head.length + name.length + data.length;
    indexSize += entry.length + name.length;
  }
  const n = Object.keys(files).length;
  return new Blob([...parts, ...index, pack([[0x06054b50, 4], [0, 2], [0, 2], [n, 2], [n, 2], [indexSize, 4], [offset, 4], [0, 2]])],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// columns: [{ title, max, align: 'right' | 'center' | 'ltr', bold }]
// rows: [{ fill: رقم من FILLS, cells: [نص أو رقم], done: رقم العمود الذي يُلوّن بالأخضر }]
function xlsx(sheetName, columns, rows) {
  const FILLS = ['FFFFFF', 'E8F3EC', 'FBF3E2']; // العزاب أبيض، والعوائل لونان بالتناوب لتتميز كل عائلة
  const HEAD = '1F4E79', GREEN = 'BFE3CB', ALIGN = ['right', 'center', 'ltr'];
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', pkg = 'http://schemas.openxmlformats.org/package/2006';
  const clean = v => esc(String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, ''));
  const letter = i => String.fromCharCode(65 + i); // حتى 26 عموداً

  const solid = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  const xf = (font, fill, align) => `<xf numFmtId="0" fontId="${font}" fillId="${fill}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${align === 'right' ? 'right' : 'center'}" vertical="center" wrapText="1" readingOrder="${align === 'ltr' ? 1 : 2}"/></xf>`;
  const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>', xf(1, 2, 'center')];
  const style = {};
  [...FILLS, GREEN].forEach((_, f) => ALIGN.forEach(a => [0, 2].forEach(font => { style[[f, a, font]] = xfs.push(xf(font, f + 3, a)) - 1; })));
  const styles = `${xml}<styleSheet xmlns="${main}"><fonts count="3"><font><sz val="11"/><color rgb="FF1F2933"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FF1F2933"/><name val="Arial"/></font></fonts>`
    + `<fills count="${FILLS.length + 4}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${[HEAD, ...FILLS, GREEN].map(solid).join('')}</fills>`
    + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${['left', 'right', 'top', 'bottom'].map(s => `<${s} style="thin"><color rgb="FFC5CED6"/></${s}>`).join('')}<diagonal/></border></borders>`
    + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

  const strings = new Map();
  let used = 0;
  const cell = (ref, v, s) => {
    if (v === '' || v == null) return `<c r="${ref}" s="${s}"/>`;
    if (typeof v === 'number') return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
    used++;
    if (!strings.has(v)) strings.set(v, strings.size);
    return `<c r="${ref}" s="${s}" t="s"><v>${strings.get(v)}</v></c>`;
  };
  const width = columns.map((c, i) => Math.min(c.max, Math.max(c.title.length + 5, ...rows.map(r => String(r.cells[i] ?? '').length + 3))));
  const lines = r => Math.max(1, ...r.cells.map((v, i) => Math.ceil(String(v ?? '').length / (width[i] - 1))));
  const body = `<row r="1" ht="30" customHeight="1">${columns.map((c, i) => cell(letter(i) + 1, c.title, 1)).join('')}</row>`
    + rows.map((r, n) => `<row r="${n + 2}" ht="${7 + 15 * lines(r)}" customHeight="1">${r.cells.map((v, i) =>
      cell(letter(i) + (n + 2), v, style[[i === r.done ? FILLS.length : r.fill, columns[i].align, columns[i].bold ? 2 : 0]])).join('')}</row>`).join('');
  const area = `A1:${letter(columns.length - 1)}${rows.length + 1}`, fixed = area.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2');
  const sheet = `${xml}<worksheet xmlns="${main}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="${area}"/>`
    + `<sheetViews><sheetView rightToLeft="1" showGridLines="0" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>`
    + `<sheetFormatPr defaultRowHeight="15"/><cols>${width.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
    + `<sheetData>${body}</sheetData><autoFilter ref="${area}"/><printOptions horizontalCentered="1"/><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.5" header="0.2" footer="0.2"/>`
    + `<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;C&amp;P / &amp;N</oddFooter></headerFooter>`
    + `<ignoredErrors><ignoredError sqref="${area}" numberStoredAsText="1"/></ignoredErrors></worksheet>`;

  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  return zip({
    '[Content_Types].xml': `${xml}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${type}sharedStrings+xml"/></Types>`,
    '_rels/.rels': `${xml}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${xml}<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${sheetName}'!${fixed}</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">'${sheetName}'!$1:$1</definedName></definedNames></workbook>`,
    'xl/_rels/workbook.xml.rels': `${xml}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/><Relationship Id="rId3" Type="${rel}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': sheet,
    'xl/styles.xml': styles,
    'xl/sharedStrings.xml': `${xml}<sst xmlns="${main}" count="${used}" uniqueCount="${strings.size}">${[...strings.keys()].map(s => `<si><t xml:space="preserve">${clean(s)}</t></si>`).join('')}</sst>`
  });
}
