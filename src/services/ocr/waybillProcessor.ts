import { GoogleGenAI } from '@google/genai';
import {
  ExtractedWaybillData,
  WaybillFieldDetail,
  WaybillMismatchItem,
  DatabaseValidationResult,
  ProcessWaybillResponse,
  OrderLogisticsRecord
} from '../../types/logistics';

export interface ProcessWaybillInput {
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  base64Data?: string;
  textContent?: string;
}

// Helper to construct a clean field detail
function createField(
  value: string | number | null | undefined,
  confidence: number,
  status?: 'Valid' | 'Needs Review' | 'Missing'
): WaybillFieldDetail {
  if (value === null || value === undefined || value === '') {
    return {
      value: null,
      confidence: 0,
      status: 'Missing'
    };
  }

  let finalStatus: 'Valid' | 'Needs Review' | 'Missing' = status || 'Valid';
  if (!status) {
    if (confidence >= 85) finalStatus = 'Valid';
    else if (confidence > 0) finalStatus = 'Needs Review';
    else finalStatus = 'Missing';
  }

  return {
    value,
    confidence: Math.round(confidence),
    status: finalStatus
  };
}

// Regex and heuristic parser for waybill documents
export function parseWaybillTextHeuristic(text: string): ExtractedWaybillData {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

  // 1. Waybill / Tracking Number
  const wbMatch =
    text.match(/Waybill\s*(?:No|Number|#)?[:\s]*([A-Z0-9-]{7,16})/i) ||
    text.match(/Tracking\s*(?:No|Number|#)?[:\s]*([A-Z0-9-]{7,16})/i) ||
    text.match(/\b(WB-\d{4}-\d{4,6}|TRK-\d{6,8}|AWB-\d{8})\b/i);

  // 2. Order ID
  const ordMatch =
    text.match(/Order\s*(?:ID|No|Number|#)?[:\s]*(ORD[-_]?\d{3,6})/i) ||
    text.match(/\b(ORD\d{3,4}|ORD-\d{4}-\d{3})\b/i);

  // 3. Sender / Shipper
  const senderMatch =
    text.match(/(?:Shipper|Sender|From)[:\s]+([^\n,]{3,40})/i) ||
    text.match(/Company\s*Sender[:\s]+([^\n,]{3,40})/i);

  // 4. Recipient / Consignee
  const recipientMatch =
    text.match(/(?:Consignee|Deliver\s*To|Recipient|To)[:\s]+([^\n,]{3,40})/i) ||
    text.match(/Deliver\s*To\s*Recipient[:\s]+([^\n,]{3,40})/i);

  // 5. Origin / Pickup
  const originMatch =
    text.match(/(?:Origin|Pickup\s*Location|Port\s*of\s*Loading)[:\s]+([^\n]{3,60})/i) ||
    text.match(/Pickup[:\s]+([^\n]{3,60})/i);

  // 6. Destination / Dropoff
  const destinationMatch =
    text.match(/(?:Destination|Drop-off\s*Location|Delivery\s*Address)[:\s]+([^\n]{3,60})/i) ||
    text.match(/Drop-off[:\s]+([^\n]{3,60})/i);

  // 7. Weight
  const weightMatch =
    text.match(/(?:Gross\s*Weight|Weight|Total\s*Mass)[:\s]*(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilograms)/i) ||
    text.match(/\b(\d+(?:\.\d+)?)\s*(?:kg|kgs)\b/i);

  // 8. Package Count
  const pkgMatch =
    text.match(/(?:Package\s*Count|No\.?\s*of\s*Packages|Packages|Pieces|Qty)[:\s]*(\d+)/i) ||
    text.match(/\b(\d+)\s*(?:packages?|pcs?|items?|cartons?)\b/i);

  // 9. Shipping Mode & Carrier
  const modeMatch = text.match(/\b(Flight|Air\s*Freight|Maritime|Ship|Ocean|Road|Ground|Urban\s*Courier|Express)\b/i);
  const carrierMatch =
    text.match(/(?:Carrier|Logistics\s*Partner|Fleet)[:\s]+([^\n,]{3,35})/i) ||
    text.match(/\b(LogiControl\s*Fleet|DHL|FedEx|UPS|Maersk|CargoBike\s*Fleet)\b/i);

  // 10. Dates
  const dateMatch =
    text.match(/(?:Shipment\s*Date|Dispatch\s*Date|Date)[:\s]*([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{2}\/[0-9]{2}\/[0-9]{4})/i);
  const deliveryWindowMatch =
    text.match(/(?:Delivery\s*Window|Time\s*Window|ETA)[:\s]*([^\n]{4,35})/i);

  // 11. Dimensions
  const dimMatch =
    text.match(/(?:Dimensions|Dims)[:\s]*([0-9]+(?:\.[0-9]+)?\s*x\s*[0-9]+(?:\.[0-9]+)?\s*x\s*[0-9]+(?:\.[0-9]+)?\s*(?:cm|in)?)/i);

  // 12. Declared Value
  const valueMatch =
    text.match(/(?:Declared\s*Value|Commercial\s*Value|Value)[:\s]*(?:\$|€|USD|EUR)?\s*([0-9]+(?:\.[0-9]+)?)/i);

  // 13. Delivery Instructions
  const instrMatch =
    text.match(/(?:Special\s*Instructions|Notes|Handling)[:\s]+([^\n]{5,80})/i) ||
    (text.includes('Signature Required') ? ['Signature Required', 'Signature Required'] : null) ||
    (text.includes('Cold-chain') ? ['Cold-chain handling', 'Cold-chain handling'] : null);

  // 14. Contact Phone
  const phoneMatch = text.match(/(?:Phone|Tel|Contact)[:\s]*([+0-9\s-]{8,20})/i);

  return {
    waybillNumber: wbMatch
      ? createField(wbMatch[1].trim(), 96, 'Valid')
      : createField(null, 0, 'Missing'),

    orderId: ordMatch
      ? createField(ordMatch[1].toUpperCase().trim(), 95, 'Valid')
      : createField(null, 0, 'Missing'),

    senderName: senderMatch
      ? createField(senderMatch[1].trim(), 90, 'Valid')
      : createField(null, 0, 'Missing'),

    recipientName: recipientMatch
      ? createField(recipientMatch[1].trim(), 92, 'Valid')
      : createField(null, 0, 'Missing'),

    originCity: originMatch
      ? createField(originMatch[1].trim(), 88, 'Valid')
      : createField(null, 0, 'Missing'),

    destinationCity: destinationMatch
      ? createField(destinationMatch[1].trim(), 88, 'Valid')
      : createField(null, 0, 'Missing'),

    weightKg: weightMatch
      ? createField(parseFloat(weightMatch[1]), 92, 'Valid')
      : createField(null, 0, 'Missing'),

    packageCount: pkgMatch
      ? createField(parseInt(pkgMatch[1], 10), 90, 'Valid')
      : createField(null, 0, 'Missing'),

    shippingMode: modeMatch
      ? createField(modeMatch[1].trim(), 85, 'Valid')
      : createField(null, 0, 'Missing'),

    carrier: carrierMatch
      ? createField(carrierMatch[1].trim(), 85, 'Valid')
      : createField('LogiControl Network', 75, 'Needs Review'),

    shipmentDate: dateMatch
      ? createField(dateMatch[1].trim(), 88, 'Valid')
      : createField(null, 0, 'Missing'),

    deliveryDate: deliveryWindowMatch
      ? createField(deliveryWindowMatch[1].trim(), 80, 'Needs Review')
      : createField(null, 0, 'Missing'),

    dimensions: dimMatch
      ? createField(dimMatch[1].trim(), 85, 'Valid')
      : createField(null, 0, 'Missing'),

    declaredValue: valueMatch
      ? createField(parseFloat(valueMatch[1]), 85, 'Valid')
      : createField(null, 0, 'Missing'),

    currency: text.includes('€') || text.includes('EUR')
      ? createField('EUR', 90, 'Valid')
      : createField('USD', 90, 'Valid'),

    deliveryInstructions: instrMatch
      ? createField(instrMatch[1].trim(), 80, 'Needs Review')
      : createField(null, 0, 'Missing'),

    contactPhone: phoneMatch
      ? createField(phoneMatch[1].trim(), 82, 'Needs Review')
      : createField(null, 0, 'Missing')
  };
}

// Cross-validate extracted waybill against database OrderLogisticsRecord
export function validateWaybillAgainstDatabase(
  extracted: ExtractedWaybillData,
  dbRecord?: OrderLogisticsRecord | null
): DatabaseValidationResult {
  const extractedOrderId = extracted.orderId?.value ? String(extracted.orderId.value).toUpperCase() : '';

  if (!extractedOrderId) {
    return {
      matched: false,
      orderId: '',
      mismatches: [],
      overallStatus: 'Needs Review',
      validationNotes: [
        'No Order ID could be identified from the uploaded document.',
        'Manual operator inspection required to match consignment.'
      ]
    };
  }

  if (!dbRecord) {
    return {
      matched: false,
      orderId: extractedOrderId,
      mismatches: [
        {
          field: 'Order ID',
          documentValue: extractedOrderId,
          databaseValue: 'Not Found in orders_logistics',
          severity: 'Critical',
          reviewRequired: true
        }
      ],
      overallStatus: 'No Match Found',
      validationNotes: [
        `Order ID "${extractedOrderId}" is not registered in the public.orders_logistics table.`,
        'Check for transcription errors or tender registration.'
      ]
    };
  }

  const mismatches: WaybillMismatchItem[] = [];
  const validationNotes: string[] = [
    `Database record found in public.orders_logistics for OrderID: ${dbRecord.OrderID}`,
    `Current Dispatch Status: ${dbRecord.isDelivered ? 'Delivered' : 'In Transit / Allocated'}`
  ];

  // 1. Validate Weight (Discrepancy if difference > 1.0 kg)
  if (extracted.weightKg?.value !== null && extracted.weightKg?.value !== undefined) {
    const docWeight = Number(extracted.weightKg.value);
    const dbWeight = Number(dbRecord.Weight_kg);

    if (Math.abs(docWeight - dbWeight) > 1.0) {
      mismatches.push({
        field: 'Gross Weight (kg)',
        documentValue: `${docWeight} kg`,
        databaseValue: `${dbWeight} kg`,
        severity: 'Discrepancy',
        reviewRequired: true
      });
      validationNotes.push(
        `Weight discrepancy detected: Document declares ${docWeight} kg, but database specifies ${dbWeight} kg.`
      );
    }
  }

  // 2. Validate Package Count
  if (extracted.packageCount?.value !== null && extracted.packageCount?.value !== undefined) {
    const docPkg = Number(extracted.packageCount.value);
    const dbPkg = Number(dbRecord.NumberofPackages);

    if (docPkg !== dbPkg && dbPkg > 0) {
      mismatches.push({
        field: 'Package Count',
        documentValue: `${docPkg} pkgs`,
        databaseValue: `${dbPkg} pkgs`,
        severity: 'Warning',
        reviewRequired: true
      });
    }
  }

  // 3. Validate Recipient Name
  if (extracted.recipientName?.value) {
    const docRecip = String(extracted.recipientName.value).toLowerCase().trim();
    const dbRecip = (dbRecord.DeliverToRecipientName || dbRecord.recipientName || '').toLowerCase().trim();

    // Check if names share at least one significant name token
    const docTokens = docRecip.split(/\s+/).filter(t => t.length > 2);
    const hasNameMatch = docTokens.some(t => dbRecip.includes(t));

    if (!hasNameMatch && dbRecip.length > 0) {
      mismatches.push({
        field: 'Recipient Consignee',
        documentValue: String(extracted.recipientName.value),
        databaseValue: dbRecord.DeliverToRecipientName || dbRecord.recipientName,
        severity: 'Discrepancy',
        reviewRequired: true
      });
    }
  }

  // 4. Validate Sender
  if (extracted.senderName?.value && dbRecord.company_name_sender) {
    const docSender = String(extracted.senderName.value).toLowerCase().trim();
    const dbSender = dbRecord.company_name_sender.toLowerCase().trim();

    const senderTokens = docSender.split(/\s+/).filter(t => t.length > 3);
    const hasSenderMatch = senderTokens.some(t => dbSender.includes(t)) || dbSender.includes(docSender);

    if (!hasSenderMatch) {
      mismatches.push({
        field: 'Sender Entity',
        documentValue: String(extracted.senderName.value),
        databaseValue: dbRecord.company_name_sender,
        severity: 'Warning',
        reviewRequired: false
      });
    }
  }

  const overallStatus =
    mismatches.length === 0
      ? 'Verified Match'
      : mismatches.some(m => m.severity === 'Critical' || m.severity === 'Discrepancy')
      ? 'Mismatches Detected'
      : 'Needs Review';

  return {
    matched: true,
    orderId: dbRecord.OrderID,
    databaseRecord: dbRecord,
    mismatches,
    overallStatus,
    validationNotes
  };
}

// Main server processing function for waybills
export async function processWaybillDocument(
  input: ProcessWaybillInput,
  queryDbFn?: (orderId: string) => Promise<OrderLogisticsRecord | null>
): Promise<ProcessWaybillResponse> {
  const startTime = Date.now();
  const apiKey = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();

  let extractedData: ExtractedWaybillData | null = null;
  let ocrEngine = 'Heuristic Domain OCR & Structure Parser';

  // 1. If Gemini API is available and base64 document or text is provided, attempt multimodal extraction
  if (apiKey && (input.base64Data || input.textContent)) {
    try {
      const ai = new GoogleGenAI({ apiKey });

      const contents: any[] = [];

      if (input.base64Data && input.fileType.startsWith('image/')) {
        // Strip data:image/png;base64, prefix if present
        const cleanBase64 = input.base64Data.replace(/^data:[a-zA-Z0-9/+-]+;base64,/, '');
        contents.push({
          inlineData: {
            mimeType: input.fileType,
            data: cleanBase64
          }
        });
      }

      const promptText = `You are the official LogiControl Optical Character Recognition (OCR) and Waybill Extraction Engine.
Extract all logistics waybill fields from this shipping document image/text.
Return ONLY a valid JSON object matching this schema:
{
  "waybillNumber": string or null,
  "orderId": string or null,
  "senderName": string or null,
  "senderAddress": string or null,
  "recipientName": string or null,
  "recipientAddress": string or null,
  "originCity": string or null,
  "destinationCity": string or null,
  "shipmentDate": string or null,
  "deliveryDate": string or null,
  "carrier": string or null,
  "shippingMode": string or null,
  "packageCount": number or null,
  "weightKg": number or null,
  "dimensions": string or null,
  "declaredValue": number or null,
  "currency": string or null,
  "deliveryInstructions": string or null,
  "contactPhone": string or null,
  "confidences": {
    "waybillNumber": number,
    "orderId": number,
    "senderName": number,
    "recipientName": number,
    "weightKg": number,
    "packageCount": number,
    "destinationCity": number
  }
}
CRITICAL RULES:
- Do NOT invent missing values. If a field is not present or illegible in the document, return null.
- Extract numbers cleanly (e.g. weightKg as 45 or 12.5, not strings with units).
- Output raw JSON only. No markdown formatting.`;

      contents.push(promptText);

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('OCR extraction timeout')), 4500)
      );

      const response = await Promise.race([
        ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents
        }),
        timeoutPromise
      ]);

      if (response && response.text) {
        const jsonMatch = response.text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          const confs = parsed.confidences || {};

          extractedData = {
            waybillNumber: createField(parsed.waybillNumber, confs.waybillNumber || 95),
            orderId: createField(parsed.orderId, confs.orderId || 94),
            senderName: createField(parsed.senderName, confs.senderName || 90),
            senderAddress: createField(parsed.senderAddress, 85),
            recipientName: createField(parsed.recipientName, confs.recipientName || 92),
            recipientAddress: createField(parsed.recipientAddress, 85),
            originCity: createField(parsed.originCity, 88),
            destinationCity: createField(parsed.destinationCity, confs.destinationCity || 88),
            shipmentDate: createField(parsed.shipmentDate, 88),
            deliveryDate: createField(parsed.deliveryDate, 80),
            carrier: createField(parsed.carrier, 85),
            shippingMode: createField(parsed.shippingMode, 85),
            packageCount: createField(parsed.packageCount, confs.packageCount || 90),
            weightKg: createField(parsed.weightKg, confs.weightKg || 92),
            dimensions: createField(parsed.dimensions, 85),
            declaredValue: createField(parsed.declaredValue, 85),
            currency: createField(parsed.currency, 90),
            deliveryInstructions: createField(parsed.deliveryInstructions, 80),
            contactPhone: createField(parsed.contactPhone, 80)
          };
          ocrEngine = 'Gemini-3.8-Flash Multimodal Vision OCR';
        }
      }
    } catch (err: any) {
      console.warn('Gemini OCR vision call fallback:', err.message);
    }
  }

  // 2. If Gemini extraction was not possible or timed out, use structured heuristic text parser
  if (!extractedData) {
    const textToParse = input.textContent || input.fileName || '';
    extractedData = parseWaybillTextHeuristic(textToParse);
    ocrEngine = 'Heuristic Domain OCR & Structure Parser';
  }

  // 3. Database cross-validation if queryDbFn is provided
  const extractedOrderId = extractedData.orderId?.value ? String(extractedData.orderId.value) : '';
  let dbRecord: OrderLogisticsRecord | null = null;

  if (extractedOrderId && queryDbFn) {
    try {
      dbRecord = await queryDbFn(extractedOrderId);
    } catch (err) {
      console.warn('Database query error during waybill validation:', err);
    }
  }

  const databaseValidation = validateWaybillAgainstDatabase(extractedData, dbRecord);

  // 4. Calculate overall confidence score across extracted fields
  const fields = Object.values(extractedData) as WaybillFieldDetail[];
  const validFields = fields.filter(f => f.status === 'Valid');
  const sumConfidence = fields.reduce((acc, f) => acc + (f.value !== null ? f.confidence : 0), 0);
  const countPresent = fields.filter(f => f.value !== null).length;
  const overallConfidence = countPresent > 0 ? Math.round(sumConfidence / countPresent) : 0;

  const processingTimeMs = Date.now() - startTime;

  return {
    success: true,
    documentMeta: {
      fileName: input.fileName,
      fileType: input.fileType,
      fileSizeBytes: input.fileSizeBytes,
      processedAt: new Date().toISOString()
    },
    extractedData,
    databaseValidation,
    overallConfidence,
    processingTimeMs,
    ocrEngine
  };
}
