import AdmZip from 'adm-zip';
import { normalizeProductSpecificationProfile, canonicalizeSpecKey } from '../data/product-specs';

export const EXCEL_TEMPLATE_COLUMNS = [
  'title',
  'category',
  'sku',
  'brand',
  'basePrice',
  'baseMrp',
  'costPrice',
  'stockQuantity',
  'lowStockThreshold',
  'description',
  'material',
  'dimensions',
  'weight',
  'origin',
  'warranty',
  'returnPolicy',
  'dispatchTime',
  'careInstructions',
  'isCodAvailable',
  'hsnCode',
  'gstRate',
  'images',
  'videoUrl',
  'videoAspectRatio',
] as const;

export const SAMPLE_EXCEL_PRODUCTS: Array<Record<string, any>> = [
  {
    title: 'Pro Studio Wireless Noise-Canceling Headphones',
    category: 'Electronics & Computers',
    sku: 'AUD-PRO-901',
    brand: 'SonicCraft',
    basePrice: 4499,
    baseMrp: 6999,
    costPrice: 1950,
    stockQuantity: 35,
    lowStockThreshold: 5,
    description:
      'Active Noise Cancellation (ANC) wireless over-ear headphones with 45-hour battery life, Bluetooth 5.3, and ultra-soft memory foam ear cushions.',
    material: 'Anodized Aluminum & Memory Foam',
    dimensions: '19 x 16 x 8 cm',
    weight: '265 g',
    origin: 'India',
    warranty: '1-Year Manufacturer Warranty',
    returnPolicy: '7-Day Hassle-Free Returns & Replacements',
    dispatchTime: 'Dispatches within 24–48 Business Hours via Insured Air Courier',
    careInstructions: 'Wipe earcups with dry microfiber cloth. Store in protective case.',
    isCodAvailable: 'true',
    hsnCode: '85183000',
    gstRate: 18,
    images:
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=80|https://images.unsplash.com/photo-1484704849700-f032a568e944?auto=format&fit=crop&w=1000&q=80',
    videoUrl: '',
  },
  {
    title: 'Handcrafted Brass Peacock Urli Bowl (12 Inch)',
    category: 'Brass Sculptures & Diyas',
    sku: 'ART-URLI-12',
    brand: 'Moradabad Atelier',
    basePrice: 2899,
    baseMrp: 4499,
    costPrice: 1200,
    stockQuantity: 25,
    lowStockThreshold: 5,
    description:
      'Traditional sand-cast virgin brass urli bowl adorned with twin sculpted peacocks for floating flowers and festive home decor.',
    material: 'Solid Virgin Cast Brass',
    dimensions: '30 cm (Diameter) x 14 cm (Height)',
    weight: '2,100 g',
    origin: 'Moradabad, Uttar Pradesh, India',
    warranty: '1-Year Craftsmanship Warranty',
    returnPolicy: '7-Day Hassle-Free Returns & Replacements',
    dispatchTime: 'Dispatches within 24–48 Business Hours via Insured Air Courier',
    careInstructions: 'Clean with soft dry cloth or pitambari powder. Avoid harsh acids.',
    isCodAvailable: 'true',
    hsnCode: '74199990',
    gstRate: 12,
    images:
      'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?auto=format&fit=crop&w=1000&q=80|https://images.unsplash.com/photo-1615529182904-14819c35db37?auto=format&fit=crop&w=1000&q=80',
    videoUrl: '',
  },
  {
    title: 'Kashi Handwoven Pure Mulberry Silk Zari Saree',
    category: 'Handloom Textiles & Sarees',
    sku: 'TEX-KASHI-08',
    brand: 'Varanasi Weavers Guild',
    basePrice: 6499,
    baseMrp: 9999,
    costPrice: 2900,
    stockQuantity: 15,
    lowStockThreshold: 3,
    description:
      'Authentic pit-loom woven Banarasi Katan silk saree featuring intricate floral zari brocade pallu and matching unstitched blouse piece.',
    material: '100% Pure Mulberry Katan Silk',
    dimensions: '6.3 m (Length) x 1.15 m (Width)',
    weight: '780 g',
    origin: 'Varanasi, Uttar Pradesh, India',
    warranty: 'Silk Mark Authenticity Guarantee',
    returnPolicy: '7-Day Easy Exchange & Return',
    dispatchTime: 'Dispatches within 24–48 Business Hours via Insured Air Courier',
    careInstructions: 'Dry clean only. Store wrapped in unbleached cotton muslin.',
    isCodAvailable: 'true',
    hsnCode: '50072010',
    gstRate: 5,
    images:
      'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1000&q=80|https://images.unsplash.com/photo-1607344645866-009c320b5ab8?auto=format&fit=crop&w=1000&q=80',
    videoUrl: '',
  },
];

function escapeXml(str: any): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function decodeXml(str: string): string {
  return String(str || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function colIndexToLetter(indexZeroBased: number): string {
  let n = indexZeroBased + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function colLetterToIndex(colRef: string): number {
  let idx = 0;
  for (let i = 0; i < colRef.length; i++) {
    idx = idx * 26 + (colRef.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function escapeCsvCell(val: any): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function generateCatalogCsv(rowsInput: Array<Record<string, any>> = SAMPLE_EXCEL_PRODUCTS): string {
  const header = EXCEL_TEMPLATE_COLUMNS.join(',');
  const rows = rowsInput.map((row) =>
    EXCEL_TEMPLATE_COLUMNS.map((col) => {
      let val = row[col];
      if (col === 'images' && Array.isArray(val)) {
        val = val.join('|');
      } else if (col === 'isCodAvailable' && typeof val === 'boolean') {
        val = val ? 'true' : 'false';
      }
      return escapeCsvCell(val);
    }).join(',')
  );
  return '\uFEFF' + [header, ...rows].join('\r\n');
}

export function generateSampleCatalogCsv(): string {
  return generateCatalogCsv(SAMPLE_EXCEL_PRODUCTS);
}

/**
 * Generates a genuine Office Open XML (.xlsx) workbook buffer using AdmZip.
 * Compatible with Microsoft Excel, Google Sheets, and LibreOffice Calc.
 */
export function generateCatalogXlsx(rowsInput: Array<Record<string, any>> = SAMPLE_EXCEL_PRODUCTS): Buffer {
  const zip = new AdmZip();

  const allRows: Array<Array<string | number>> = [
    [...EXCEL_TEMPLATE_COLUMNS],
    ...rowsInput.map((r) =>
      EXCEL_TEMPLATE_COLUMNS.map((col) => {
        let val = r[col];
        if (col === 'images' && Array.isArray(val)) {
          val = val.join('|');
        } else if (col === 'isCodAvailable' && typeof val === 'boolean') {
          val = val ? 'true' : 'false';
        }
        if (typeof val === 'number') return val;
        return val === undefined || val === null ? '' : String(val);
      })
    ),
  ];

  const sheetRowsXml = allRows
    .map((cells, rIdx) => {
      const rowNum = rIdx + 1;
      const cellXml = cells
        .map((val, cIdx) => {
          const ref = `${colIndexToLetter(cIdx)}${rowNum}`;
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}" s="${rIdx === 0 ? 1 : 0}"><v>${val}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr" s="${rIdx === 0 ? 1 : 0}"><is><t>${escapeXml(val)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rowNum}">${cellXml}</row>`;
    })
    .join('');

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Products" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF059669"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`;

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetRowsXml}</sheetData>
</worksheet>`;

  zip.addFile('[Content_Types].xml', Buffer.from(contentTypesXml, 'utf8'));
  zip.addFile('_rels/.rels', Buffer.from(rootRelsXml, 'utf8'));
  zip.addFile('xl/workbook.xml', Buffer.from(workbookXml, 'utf8'));
  zip.addFile('xl/_rels/workbook.xml.rels', Buffer.from(workbookRelsXml, 'utf8'));
  zip.addFile('xl/styles.xml', Buffer.from(stylesXml, 'utf8'));
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(sheetXml, 'utf8'));

  return zip.toBuffer();
}

export function generateSampleCatalogXlsx(): Buffer {
  return generateCatalogXlsx(SAMPLE_EXCEL_PRODUCTS);
}

export function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const clean = csvText.replace(/^\uFEFF/, '');
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

export function parseXlsxMatrix(buffer: Buffer): string[][] {
  const zip = new AdmZip(buffer);
  const sharedStringsEntry = zip.getEntry('xl/sharedStrings.xml');
  const sharedStrings: string[] = [];
  if (sharedStringsEntry) {
    const ssXml = sharedStringsEntry.getData().toString('utf8');
    const siMatches = ssXml.match(/<si\b[^>]*>[\s\S]*?<\/si>/gi) || [];
    for (const si of siMatches) {
      const tMatches = [...si.matchAll(/<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/gi)];
      sharedStrings.push(tMatches.map((m) => decodeXml(m[1])).join(''));
    }
  }

  const sheetEntry =
    zip.getEntry('xl/worksheets/sheet1.xml') ||
    zip.getEntries().find((e) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(e.entryName));

  if (!sheetEntry) {
    throw new Error('No worksheet found inside Excel (.xlsx) workbook.');
  }

  const sheetXml = sheetEntry.getData().toString('utf8');
  const rows: string[][] = [];
  const rowMatches = sheetXml.match(/<row\b[^>]*>[\s\S]*?<\/row>/gi) || [];

  for (const rowXml of rowMatches) {
    const cells: string[] = [];
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/gi;
    let cMatch: RegExpExecArray | null;
    while ((cMatch = cellRegex.exec(rowXml)) !== null) {
      const attrs = cMatch[1] || '';
      const inner = cMatch[2] || '';
      const refMatch = /\br=["']([A-Z]+)\d+["']/i.exec(attrs);
      const typeMatch = /\bt=["']([^"']+)["']/i.exec(attrs);
      const cellType = typeMatch ? typeMatch[1] : '';
      const colIdx = refMatch ? colLetterToIndex(refMatch[1].toUpperCase()) : cells.length;

      let value = '';
      if (cellType === 'inlineStr') {
        const tMatches = [...inner.matchAll(/<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/gi)];
        value = tMatches.map((m) => decodeXml(m[1])).join('');
      } else {
        const vMatch = /<v[^>]*>([\s\S]*?)<\/v>/i.exec(inner);
        const rawV = vMatch ? decodeXml(vMatch[1]) : '';
        if (cellType === 's') {
          const sIdx = parseInt(rawV, 10);
          value = Number.isFinite(sIdx) && sharedStrings[sIdx] !== undefined ? sharedStrings[sIdx] : '';
        } else {
          value = rawV;
        }
      }
      while (cells.length <= colIdx) cells.push('');
      cells[colIdx] = value.trim();
    }
    if (cells.some((c) => c !== '')) rows.push(cells);
  }

  return rows;
}

const COLUMN_FIELD_ALIASES: Record<string, string> = {
  title: 'title',
  'product title': 'title',
  name: 'title',
  'product name': 'title',
  category: 'category',
  'store category': 'category',
  sku: 'sku',
  'sku code': 'sku',
  'item code': 'sku',
  brand: 'brand',
  vendor: 'brand',
  manufacturer: 'manufacturer',
  'manufactured by': 'manufacturer',
  packer: 'packer',
  'packed by': 'packer',
  importer: 'importer',
  'imported by': 'importer',
  price: 'basePrice',
  'selling price': 'basePrice',
  baseprice: 'basePrice',
  'base price': 'basePrice',
  mrp: 'baseMrp',
  'mrp price': 'baseMrp',
  basemrp: 'baseMrp',
  'compare price': 'baseMrp',
  cost: 'costPrice',
  'cost price': 'costPrice',
  costprice: 'costPrice',
  cogs: 'costPrice',
  quantity: 'stockQuantity',
  stock: 'stockQuantity',
  'stock quantity': 'stockQuantity',
  stockquantity: 'stockQuantity',
  qty: 'stockQuantity',
  'low stock': 'lowStockThreshold',
  'low stock threshold': 'lowStockThreshold',
  lowstockthreshold: 'lowStockThreshold',
  description: 'description',
  'product description': 'description',
  material: 'material',
  'primary material': 'material',
  dimensions: 'dimensions',
  dimension: 'dimensions',
  weight: 'weight',
  'weight (approx.)': 'weight',
  origin: 'origin',
  'country of origin': 'origin',
  warranty: 'warranty',
  'warranty period': 'warranty',
  'warranty details': 'warrantyDetails',
  'warranty summary': 'warrantyDetails',
  'warranty claim url': 'warrantyClaimUrl',
  'claim url': 'warrantyClaimUrl',
  'return policy': 'returnPolicy',
  returnpolicy: 'returnPolicy',
  returns: 'returnPolicy',
  'dispatch time': 'dispatchTime',
  'dispatch timeline': 'dispatchTime',
  dispatchtime: 'dispatchTime',
  'delivery time': 'deliveryTime',
  'delivery estimate': 'deliveryTime',
  deliverytime: 'deliveryTime',
  'craft technique': 'craftTechnique',
  'gi tag': 'giTagStatus',
  'gi status': 'giTagStatus',
  'artisan guild': 'artisanGuild',
  'certified purity': 'certifiedPurity',
  'support phone': 'supportPhone',
  helpline: 'supportPhone',
  'support email': 'supportEmail',
  whatsapp: 'supportWhatsapp',
  'support whatsapp': 'supportWhatsapp',
  'support hours': 'supportHours',
  'manual url': 'manualUrl',
  'spec sheet': 'manualUrl',
  'care instructions': 'careInstructions',
  careinstructions: 'careInstructions',
  'care & preservation': 'careInstructions',
  cod: 'isCodAvailable',
  'cash on delivery': 'isCodAvailable',
  iscodavailable: 'isCodAvailable',
  'cod available': 'isCodAvailable',
  hsn: 'hsnCode',
  'hsn code': 'hsnCode',
  hsncode: 'hsnCode',
  gst: 'gstRate',
  'gst %': 'gstRate',
  'gst rate': 'gstRate',
  gstrate: 'gstRate',
  image: 'images',
  images: 'images',
  photo: 'images',
  photos: 'images',
  'image url': 'images',
  'image urls': 'images',
  'photo urls': 'images',
  video: 'videoUrl',
  'video url': 'videoUrl',
  videourl: 'videoUrl',
  'video aspect ratio': 'videoAspectRatio',
  'aspect ratio': 'videoAspectRatio',
  videoaspectratio: 'videoAspectRatio',
  specifications: 'specifications',
  specs: 'specifications',
  tags: 'tags',
};

export function mapMatrixToCatalogPayloads(matrix: string[][]): Array<Record<string, any>> {
  if (!Array.isArray(matrix) || matrix.length === 0) return [];

  const firstRow = matrix[0].map((c) => c.trim());
  const hasHeader = firstRow.some((c) => Boolean(COLUMN_FIELD_ALIASES[c.toLowerCase()]));

  // Headerless 6-column legacy fallback: Title, Price, MRP, Stock, Category, SKU[, Images]
  if (!hasHeader) {
    return matrix
      .filter((r) => r.some((c) => c.trim() !== ''))
      .map((parts) => {
        const imgs = parts[6]
          ? parts[6]
              .split(/[|;\n]/)
              .map((u) => u.trim())
              .filter(Boolean)
          : [];
        return {
          title: parts[0] || 'Imported Product',
          basePrice: Number(parts[1]) || 1500,
          baseMrp: Number(parts[2]) || Math.round((Number(parts[1]) || 1500) * 1.35),
          stockQuantity: parts[3] !== undefined && parts[3] !== '' ? Number(parts[3]) : 20,
          category: parts[4] || 'Heritage Crafts & Decor',
          sku: parts[5] || `BULK-${Math.floor(1000 + Math.random() * 9000)}`,
          ...(imgs.length > 0 ? { images: imgs, coverImageUrl: imgs[0] } : {}),
          importedFrom: 'EXCEL_IMPORT',
        };
      });
  }

  const headers = firstRow;
  const dataRows = matrix.slice(1);
  const products: Array<Record<string, any>> = [];

  for (const row of dataRows) {
    if (!row.some((c) => c.trim() !== '')) continue;
    const item: Record<string, any> = { importedFrom: 'EXCEL_IMPORT' };
    const extraSpecs: Record<string, string> = {};

    headers.forEach((rawHeader, idx) => {
      const val = (row[idx] ?? '').trim();
      if (!rawHeader || val === '') return;
      const mappedKey = COLUMN_FIELD_ALIASES[rawHeader.toLowerCase()];

      if (!mappedKey) {
        const canon = canonicalizeSpecKey(rawHeader);
        if (canon) extraSpecs[canon] = val;
        return;
      }

      if (mappedKey === 'basePrice' || mappedKey === 'baseMrp' || mappedKey === 'costPrice' || mappedKey === 'stockQuantity' || mappedKey === 'lowStockThreshold' || mappedKey === 'gstRate') {
        const num = Number(val.replace(/[^0-9.-]/g, ''));
        if (Number.isFinite(num)) item[mappedKey] = num;
      } else if (mappedKey === 'isCodAvailable') {
        item.isCodAvailable = !/^(false|no|0|prepaid|off)$/i.test(val);
      } else if (mappedKey === 'images') {
        const imgs = val
          .split(/[|;\n]/)
          .map((u) => u.trim())
          .filter(Boolean);
        if (imgs.length > 0) {
          item.images = imgs;
          item.coverImageUrl = imgs[0];
        }
      } else if (mappedKey === 'tags') {
        item.tags = val
          .split(/[|,]/)
          .map((t) => t.trim())
          .filter(Boolean);
      } else if (mappedKey === 'specifications') {
        try {
          const parsed = JSON.parse(val);
          if (parsed && typeof parsed === 'object') Object.assign(extraSpecs, parsed);
        } catch {
          val.split(/[;\n]/).forEach((pair) => {
            const sep = pair.indexOf(':');
            if (sep > 0) {
              const k = pair.slice(0, sep).trim();
              const v = pair.slice(sep + 1).trim();
              if (k && v) extraSpecs[canonicalizeSpecKey(k)] = v;
            }
          });
        }
      } else {
        item[mappedKey] = val;
      }
    });

    if (!item.title) continue;
    const profile = normalizeProductSpecificationProfile({
      ...item,
      specifications: extraSpecs,
    });
    item.specifications = profile.specifications;
    item.sku = profile.sku;
    products.push(item);
  }

  return products;
}
