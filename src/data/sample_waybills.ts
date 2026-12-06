export interface SampleWaybill {
  id: string;
  name: string;
  fileName: string;
  fileType: string;
  description: string;
  testScenario: 'Verified Match' | 'Mismatches Detected' | 'Missing Fields (Needs Review)' | 'No Match Found';
  sampleText: string;
}

export const SAMPLE_WAYBILLS: SampleWaybill[] = [
  {
    id: 'sample-ord001-match',
    name: 'Waybill ORD001 (Verified Match)',
    fileName: 'waybill_ORD001_standard_dispatch.pdf',
    fileType: 'application/pdf',
    description: 'Fully verified consignment matching public.orders_logistics record for ORD001 with exact weight (60kg) and package count (12 pkgs).',
    testScenario: 'Verified Match',
    sampleText: `=======================================================
LOGICONTROL CARRIER CONSIGNMENT NOTE & WAYBILL
=======================================================
Waybill Number: WB-2024-88910
Order ID: ORD001
Tracking No: TRK-9918234
Shipment Date: 2024-03-12
Delivery Window: 09:00 - 13:00

SHIPPER / SENDER:
Company Sender: GreenLeaf Foods
Origin: Hub Central Depot (44.658229, 10.910007)

CONSIGNEE / RECIPIENT:
Deliver To Recipient: Rahul Sharma
Receiving Entity: Metro Retail
Destination: Via Emilia Centro 45 (44.647324, 10.926535)
Contact Phone: +39 02 8841 9920

CARGO SPECIFICATIONS:
Carrier: LogiControl Fleet
Shipping Mode: Road
Package Count: 12 packages
Gross Weight: 60 kg
Dimensions: 120 x 80 x 65 cm
Declared Value: $340.00 USD
Commercial Description: Organic packaged provisions

SPECIAL INSTRUCTIONS:
Signature Required upon delivery. Handle with dry cargo protocol.
=======================================================`
  },
  {
    id: 'sample-ord005-discrepancy',
    name: 'Waybill ORD005 (Weight Discrepancy)',
    fileName: 'waybill_ORD005_weight_mismatch.png',
    fileType: 'image/png',
    description: 'Waybill declares 42.0 kg, but public.orders_logistics record specifies 60.0 kg. Triggers automatic discrepancy alert.',
    testScenario: 'Mismatches Detected',
    sampleText: `=======================================================
LOGICONTROL FREIGHT WAYBILL - MANIFEST RECEIPT
=======================================================
Waybill Number: WB-2024-91042
Order ID: ORD005
Tracking Number: TRK-8812903
Shipment Date: 2024-03-14
Delivery Window: 14:00 - 18:00

SHIPPER:
Company Sender: DailyBasket
Origin: Modena Depot Platform 2 (44.658229, 10.910007)

RECIPIENT:
Deliver To Recipient: Kiran Rao
Receiving Company: Metro Retail
Destination: Via Farini 12 (44.647324, 10.926535)
Phone: +39 059 220194

FREIGHT DETAILS:
Carrier: LogiControl Fleet
Shipping Mode: Road Standard
Package Count: 10 packages
Gross Weight: 42 kg
Dimensions: 100 x 60 x 50 cm
Declared Value: $210.00 USD

DISPATCH NOTES:
Courier: Urban Cargo Bike B-04. Scale weigh-in registered at 42.0 kg.
=======================================================`
  },
  {
    id: 'sample-ord004-missing-fields',
    name: 'Waybill ORD004 (Needs Review)',
    fileName: 'waybill_ORD004_partial_manifest.jpg',
    fileType: 'image/jpeg',
    description: 'Document has partially smudged / missing gross weight and delivery date. Demonstrates "Needs Review" status without fabricating values.',
    testScenario: 'Missing Fields (Needs Review)',
    sampleText: `=======================================================
EXPRESS COURIER WAYBILL (PARTIAL SCAN)
=======================================================
Waybill Number: WB-2024-44120
Order ID: ORD004
Dispatch Date: 2024-03-15

FROM:
Shipper: CityGrocers
Origin Location: 44.657450, 10.931482

TO:
Deliver To: Neha Gupta
Destination: 44.658229, 10.910007

CARGO:
Package Count: 10 packages
Gross Weight: [ILLEGIBLE - SMUDGED BARCODE]
Shipping Mode: Road
Carrier: LogiControl Fleet

SPECIAL HANDLING:
Fragile glassware.
=======================================================`
  },
  {
    id: 'sample-ord999-no-match',
    name: 'Waybill ORD999 (No Database Match)',
    fileName: 'waybill_ORD999_unregistered.pdf',
    fileType: 'application/pdf',
    description: 'Waybill with unverified Order ID ORD999 not present in public.orders_logistics table. Verifies "No Match Found" response.',
    testScenario: 'No Match Found',
    sampleText: `=======================================================
INTERNATIONAL AIRWAY BILL (AWB)
=======================================================
Waybill Number: AWB-77192031
Order ID: ORD999
Flight No: LC-882
Date: 2024-03-20

SHIPPER:
From: Global Trans-Atlantic Freight Ltd.
Origin: London Heathrow Cargo Terminal (LHR)

CONSIGNEE:
Deliver To: Matteo Rossi
Destination: Corso Sempione 88, Milan, Italy
Phone: +39 02 4891 0022

DETAILS:
Carrier: Express Air Linehaul
Shipping Mode: Flight
Package Count: 4 packages
Gross Weight: 85 kg
Declared Value: €1450.00 EUR
Dimensions: 140 x 90 x 80 cm
Customs Entry: In Transit (DDP Terms)
=======================================================`
  }
];
