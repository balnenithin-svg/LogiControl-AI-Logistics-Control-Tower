export type UserRole = 'admin' | 'operations' | 'dispatcher' | 'customer_support';
export type UserStatus = 'Active' | 'Inactive';
export type ManagedUserStatus = UserStatus | 'Unverified';

export interface ManagedUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  status: ManagedUserStatus;
  created_at: string | null;
  avatar_url?: string;
  password?: string;
  last_login?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  status?: UserStatus;
  avatar_url?: string;
  created_at: string;
}

export type AccessRequestStatus = 'Pending' | 'Approved' | 'Rejected';

export interface AccessRequest {
  id: string;
  full_name: string;
  corporate_email: string;
  requested_role: 'Admin' | 'Operations' | 'Dispatcher' | 'Customer Support' | UserRole;
  access_notes?: string;
  status: AccessRequestStatus;
  created_at: string;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
  admin_notes?: string | null;
  provisioning_status?: 'Provisioned' | 'Provisioning Required' | 'Skipped' | null;
  temporary_password?: string | null;
}

export interface AccessRequestsSummary {
  pending: number;
  approved: number;
  rejected: number;
  total: number;
}

// DATASET 1: dataco_supply_chain
export type DeliveryStatus = 'Late delivery' | 'Advance shipping' | 'Shipping on time' | 'Shipping canceled';
export type ShippingMode = 'Standard Class' | 'First Class' | 'Second Class' | 'Same Day';
export type OrderStatus = 'COMPLETE' | 'PENDING' | 'PROCESSING' | 'CLOSED' | 'CANCELED' | 'SUSPECTED_FRAUD' | 'PAYMENT_REVIEW';

export interface DataCoRecord {
  Type: string;
  'Days for shipping (real)': number;
  'Days for shipment (scheduled)': number;
  'Benefit per order': number;
  'Sales per customer': number;
  'Delivery Status': DeliveryStatus;
  'Late_delivery_risk': 0 | 1;
  'Category Id': number;
  'Category Name': string;
  'Customer City': string;
  'Customer Country': string;
  'Customer Email'?: string;
  'Customer Id': number;
  'Customer Segment': 'Consumer' | 'Corporate' | 'Home Office';
  'Customer State': string;
  'Customer Street'?: string;
  'Customer Zipcode'?: string;
  'Department Id': number;
  'Department Name': string;
  Latitude: number;
  Longitude: number;
  Market: 'Pacific Asia' | 'USCA' | 'Africa' | 'Europe' | 'LATAM';
  'Order City': string;
  'Order Country': string;
  'Order Customer Id': number;
  'order date (DateOrders)': string;
  'Order Id': number;
  'Order Item Cardprod Id': number;
  'Order Item Discount': number;
  'Order Item Discount Rate': number;
  'Order Item Id': number;
  'Order Item Product Price': number;
  'Order Item Profit Ratio': number;
  'Order Item Quantity': number;
  Sales: number;
  'Order Item Total': number;
  'Order Profit Per Order': number;
  'Order Region': string;
  'Order State': string;
  'Order Status': OrderStatus;
  'Order Zipcode'?: string;
  'Product Card Id': number;
  'Product Category Id': number;
  'Product Name': string;
  'Product Price': number;
  'Product Status': number;
  'shipping date (DateOrders)': string;
  'Shipping Mode': ShippingMode;
}

// DATASET 2: orders_logistics
export interface OrderLogisticsRecord {
  _id: string;
  OrderID: string;
  PickUpLocation: string;
  DropOffLocation: string;
  NumberofPackages: number;
  Weight_kg: number;
  Priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  DeliveryTimeWindow: string;
  Notes?: string;
  company_name_sender: string;
  company_name_receiving: string;
  AllocatedBikeID: string;
  Contrassegno: number;
  Delivered_at: string | null;
  isDelivered: boolean;
  cost_operation_incoming: number;
  roadName: string;
  DeliverToRecipientName: string;
  recipientName: string;
  ChosenDeliveryPath: string;
  signature?: string | null;
  failureReason?: string | null;
  rescheduledDate?: string | null;
  status?: string;
  isCancelled?: boolean;
  createdAt: string;
  updatedAt: string;
}

// DATASET 3: monitors_logistics
export interface LocationWaypoint {
  lat: number;
  lng: number;
  timestamp: string;
  address?: string;
  speed_kmh?: number;
  event?: 'departed' | 'checkpoint' | 'in_transit' | 'out_for_delivery' | 'traffic_slowdown' | 'delivered';
}

export interface MonitorLogisticsRecord {
  _id: string;
  orderId: string; // references orders_logistics.OrderID
  operator: string;
  locations: LocationWaypoint[];
  createdAt: string;
  updatedAt: string;
}

// DATASET 4: train_logistics
export interface TrainLogisticsRecord {
  ID: number;
  Warehouse_block: 'A' | 'B' | 'C' | 'D' | 'F';
  Mode_of_Shipment: 'Flight' | 'Ship' | 'Road';
  Customer_care_calls: number;
  Customer_rating: 1 | 2 | 3 | 4 | 5;
  Cost_of_the_Product: number;
  Prior_purchases: number;
  Product_importance: 'low' | 'medium' | 'high';
  Gender: 'M' | 'F';
  Discount_offered: number;
  Weight_in_gms: number;
  'Reached.on.Time_Y.N': 0 | 1;
}

// Filter State for Admin & Operations
export interface LogisticsFilters {
  shippingMode?: string;
  orderRegion?: string;
  orderCountry?: string;
  deliveryStatus?: string;
  year?: string;
  searchQuery?: string;
}

// Supabase Connection Status
export interface SupabaseConfig {
  url: string;
  anonKey: string;
  isConnected: boolean;
  lastChecked?: string;
  errorMessage?: string;
}

// Complete Operations Control & Delay Monitor Data Types
export interface OperationsTableCounts {
  orders_logistics: number;
  monitors_logistics: number;
  dataco_supply_chain: number;
  train_logistics: number;
}

export interface OperationsKPIs {
  totalOrders: number;
  delayedOrders: number;
  onTimeDeliveryRate: number;
  averageDeliveryDays: number;
  lateDeliveryRisk: number;
  monitoringRecords: number;
}

export interface ModePerformanceItem {
  label: string;
  value: number;
  secondaryText: string;
  color: string;
}

export interface CountryDelayItem {
  label: string;
  value: number;
  color: string;
}

export interface OperationsDashboardData {
  tableCounts: OperationsTableCounts;
  kpis: OperationsKPIs;
  shippingModePerformance: ModePerformanceItem[];
  countryDelays: CountryDelayItem[];
  recentMonitors: MonitorLogisticsRecord[];
  exceptionsList: DataCoRecord[];
}

// Complete Analytics & Supply Chain Intelligence Data Types (public.dataco_supply_chain)
export interface AnalyticsKPIs {
  totalOrders: number;
  totalSales: number;
  totalProfit: number;
  profitMargin: number;
  averageDeliveryDays: number;
  lateDeliveryRiskRate: number;
  lateOrdersCount: number;
}

export interface ShippingModeStatItem {
  label: string;
  value1: number;
  value2: number;
  label1: string;
  label2: string;
}

export interface DeliveryStatusItem {
  status: string;
  count: number;
  percentage: number;
  colorClass: string;
}

export interface RegionalSalesProfitItem {
  region: string;
  sales: number;
  profit: number;
}

export interface AnalyticsDashboardData {
  verifiedRowCount: number;
  kpis: AnalyticsKPIs;
  shippingModeStats: ShippingModeStatItem[];
  deliveryStatusData: DeliveryStatusItem[];
  ordersByCountry: Array<{ label: string; value: number; color: string }>;
  delayedByCity: Array<{ label: string; value: number; color: string }>;
  regionalSalesProfit: RegionalSalesProfitItem[];
  categories: string[];
  markets: string[];
}

export interface AdminDashboardData {
  success: boolean;
  verifiedRowCount: number;
  totalOrders: number;
  filterRatio: number;
  kpis: {
    totalOrders: number;
    deliveredOrders: number;
    delayedOrders: number;
    onTimeDeliveryRate: number;
    totalSales: number;
    totalProfit: number;
    averageDeliveryDays: number;
  };
  shippingModeChartData: Array<{
    label: string;
    value1: number;
    value2: number;
    label1: string;
    label2: string;
  }>;
  deliveryStatusChartData: Array<{
    status: string;
    count: number;
    percentage: number;
    colorClass: string;
  }>;
  ordersByCountryData: Array<{
    label: string;
    value: number;
    color: string;
  }>;
  delayedByCityData: Array<{
    label: string;
    value: number;
    color: string;
  }>;
  regionalSalesProfitData: Array<{
    region: string;
    sales: number;
    profit: number;
  }>;
  filterOptions: {
    shippingModes: string[];
    regions: string[];
    countries: string[];
    statuses: string[];
    years: string[];
  };
}

// Delivery Prediction ML Types (public.train_logistics - 10,999 records)
export interface DeliveryPredictionRequest {
  Warehouse_block: 'A' | 'B' | 'C' | 'D' | 'F';
  Mode_of_Shipment: 'Flight' | 'Ship' | 'Road';
  Customer_care_calls: number;
  Customer_rating: 1 | 2 | 3 | 4 | 5;
  Cost_of_the_Product: number;
  Prior_purchases: number;
  Product_importance: 'low' | 'medium' | 'high';
  Gender: 'F' | 'M';
  Discount_offered: number;
  Weight_in_gms: number;
}

export interface DeliveryPredictionResponse {
  success: boolean;
  predictedClass: 1 | 0;
  status: 'On Time' | 'Delayed';
  probabilityOnTime: number;
  probabilityDelayed: number;
  confidence: number;
  riskLevel: 'Low' | 'Medium' | 'High';
  keyFactors: string[];
  error?: string;
}

export interface PredictionModelInfo {
  modelType: string;
  datasetName: string;
  totalDatasetRows: number;
  trainRows: number;
  validationRows: number;
  targetVariable: string;
  featuresUsed: string[];
  metrics: {
    name: string;
    accuracy: number;
    precision: number;
    recall: number;
    f1Score: number;
    rocAuc: number;
    confusionMatrix: {
      truePositives: number;
      falsePositives: number;
      trueNegatives: number;
      falseNegatives: number;
    };
  };
  treeMetrics?: {
    name: string;
    accuracy: number;
    precision: number;
    recall: number;
    f1Score: number;
    rocAuc: number;
    confusionMatrix: {
      truePositives: number;
      falsePositives: number;
      trueNegatives: number;
      falseNegatives: number;
    };
  };
  featureImportance: Array<{ feature: string; importance: number }>;
  trainedAt: string;
}

// RAG-based Logistics AI Assistant Types
export interface RAGSourceReference {
  id: string;
  title: string;
  category: string;
  section: string;
  excerpt: string;
  relevanceScore: number;
}

export interface RAGQueryResponse {
  success: boolean;
  answer: string;
  sources: RAGSourceReference[];
  hasRelevantKnowledge: boolean;
  query: string;
  retrievalMetadata: {
    chunksRetrieved: number;
    highestScore: number;
    modelUsed: string;
    engineType: string;
    datasetGrounding?: string;
  };
  error?: string;
}

export interface KnowledgeBaseDocSummary {
  id: string;
  title: string;
  category: string;
  tags: string[];
  effectiveDate: string;
  summary: string;
  sectionCount: number;
  sectionTitles: string[];
}

export interface KnowledgeBaseCatalogResponse {
  success: boolean;
  version: string;
  organization: string;
  lastUpdated: string;
  totalDocuments: number;
  categories: string[];
  documents: KnowledgeBaseDocSummary[];
}

export interface EmbeddingBackfillErrorDetail {
  chunkId: string;
  documentId: string;
  message: string;
}

export interface EmbeddingBackfillProgress {
  status: 'idle' | 'running' | 'completed' | 'completed_with_errors' | 'failed';
  runId: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  model: string;
  dimensions: number;
  totalChunks: number;
  alreadyEmbedded: number;
  newlyEmbedded: number;
  failed: number;
  remaining: number;
  errors: EmbeddingBackfillErrorDetail[];
  lastError?: string;
}

export interface EmbeddingBackfillStatusResponse {
  success: boolean;
  geminiConfigured: boolean;
  progress: EmbeddingBackfillProgress;
  error?: string;
}

export interface EmbeddingBackfillStartResponse {
  success: boolean;
  message?: string;
  progress?: EmbeddingBackfillProgress;
  error?: string;
}

// OCR & Waybill Document Processing Types
export interface WaybillFieldDetail {
  value: string | number | null;
  confidence: number; // 0 to 100%
  status: 'Valid' | 'Needs Review' | 'Missing';
}

export interface ExtractedWaybillData {
  waybillNumber?: WaybillFieldDetail;
  orderId?: WaybillFieldDetail;
  shipmentId?: WaybillFieldDetail;
  senderName?: WaybillFieldDetail;
  senderAddress?: WaybillFieldDetail;
  recipientName?: WaybillFieldDetail;
  recipientAddress?: WaybillFieldDetail;
  originCity?: WaybillFieldDetail;
  destinationCity?: WaybillFieldDetail;
  shipmentDate?: WaybillFieldDetail;
  deliveryDate?: WaybillFieldDetail;
  carrier?: WaybillFieldDetail;
  shippingMode?: WaybillFieldDetail;
  packageCount?: WaybillFieldDetail;
  weightKg?: WaybillFieldDetail;
  dimensions?: WaybillFieldDetail;
  productDescription?: WaybillFieldDetail;
  declaredValue?: WaybillFieldDetail;
  currency?: WaybillFieldDetail;
  deliveryInstructions?: WaybillFieldDetail;
  contactPhone?: WaybillFieldDetail;
}

export interface WaybillMismatchItem {
  field: string;
  documentValue: string | number;
  databaseValue: string | number;
  severity: 'Warning' | 'Discrepancy' | 'Critical';
  reviewRequired: boolean;
}

export interface DatabaseValidationResult {
  matched: boolean;
  orderId: string;
  databaseRecord?: OrderLogisticsRecord;
  mismatches: WaybillMismatchItem[];
  overallStatus: 'Verified Match' | 'Mismatches Detected' | 'No Match Found' | 'Needs Review';
  validationNotes: string[];
}

export interface ProcessWaybillResponse {
  success: boolean;
  documentMeta: {
    fileName: string;
    fileType: string;
    fileSizeBytes: number;
    processedAt: string;
    pagesCount?: number;
  };
  extractedData: ExtractedWaybillData;
  databaseValidation: DatabaseValidationResult;
  overallConfidence: number;
  processingTimeMs: number;
  ocrEngine: string;
  error?: string;
}

// Automated Customer Notification & Exception Alert Types
export type NotificationExceptionType =
  | 'Delivery Delay'
  | 'High Delivery Risk'
  | 'Status Change / Rescheduled'
  | 'Telemetry Exception'
  | 'Waybill Discrepancy';

export type NotificationChannel = 'Email' | 'SMS';

export type NotificationStatus =
  | 'Draft'
  | 'Pending Review'
  | 'Approved'
  | 'Simulated'
  | 'Sent (Simulated)'
  | 'Sent'
  | 'Failed';

export type NotificationRiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export interface CustomerNotification {
  id: string;
  idempotencyKey: string;
  orderId: string;
  recipientName: string;
  recipientContact: string; // Real customer contact or 'Not available'
  contactAvailable: boolean; // false when dataset has no real contact info
  canSend: boolean; // only true if contactAvailable and approved
  exceptionType: NotificationExceptionType;
  riskLevel: NotificationRiskLevel;
  status: NotificationStatus;
  channel: NotificationChannel;
  subject: string;
  messageBody: string;
  smsBody: string;
  shipmentStatus: string;
  expectedDelivery?: string;
  carrierOrMode?: string;
  details?: string;
  isSimulated: boolean;
  simulationProviderInfo: string;
  createdAt: string;
  sentAt?: string | null;
  failureReason?: string | null;
  sourceModule: 'orders_logistics' | 'dataco_supply_chain' | 'delivery_prediction' | 'monitors_logistics' | 'waybill_ocr';
  groundingData: {
    dataset: string;
    keyFields: Record<string, any>;
  };
}

export interface NotificationSummary {
  totalExceptions: number;
  highRiskCount: number;
  delayedCount: number;
  pendingReviewCount: number;
  approvedCount: number;
  sentSimulatedCount: number;
  channels: {
    email: number;
    sms: number;
  };
}

export interface NotificationCandidateResponse {
  success: boolean;
  summary: NotificationSummary;
  candidates: CustomerNotification[];
  providerStatus: {
    isLiveGatewayConnected: boolean;
    providerName: string;
    mode: 'simulation' | 'production';
    notice: string;
  };
}

export interface NotificationHistoryResponse {
  success: boolean;
  history: CustomerNotification[];
  totalSent: number;
}

export interface ReportsData {
  shipmentPerformance: {
    totalShipments: number;
    delivered: number;
    delayed: number;
    onTimePerformance: number;
    averageDeliveryDays: number;
    source: string;
  };
  deliveryRisk: {
    delayedShipments: number;
    lateDeliveryRate: number;
    statusDistribution: {
      status: string;
      count: number;
      percentage: number;
      colorClass?: string;
    }[];
    modeComparison: {
      mode: string;
      delayRate: number;
      delayedCount: number;
      totalCount: number;
    }[];
    source: string;
  };
  financialPerformance: {
    totalSales: number;
    operatingProfit: number;
    profitMargin: number;
    source: string;
  };
  shippingModeAnalysis: {
    modes: {
      mode: string;
      delayRate: number;
      delayedCount: number;
      totalCount: number;
    }[];
    label: string;
    source: string;
  };
  destinationAnalysis: {
    title: string;
    destinations: {
      destination: string;
      lateShipments: number;
      totalShipments: number;
      latePercentage: number;
    }[];
    source: string;
  };
  fleetDispatch: {
    totalOrders: number;
    assignedOrders: number;
    notAllocated: number;
    bikeDistribution: {
      bikeId: string;
      count: number;
      percentage: number;
    }[];
    note: string;
    source: string;
  };
  telemetryCoverage: {
    totalMonitorRecords: number;
    uniqueMonitoredOrders: number;
    ordersWithMultipleMonitors: number;
    totalOrders: number;
    coveragePercentage: number;
    note: string;
    relationship: string;
    source: string;
  };
  mlDataset: {
    totalRecords: number;
    targetField: string;
    classDistribution: {
      classLabel: string;
      classValue: number;
      count: number;
      percentage: number;
    }[];
    note: string;
    source: string;
  };
  filtersApplied: {
    shippingMode: string;
    deliveryStatus: string;
    destination: string;
    year: string;
  };
  allowedSections: string[];
}


