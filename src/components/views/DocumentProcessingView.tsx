import React, { useState, useRef } from 'react';
import {
  FileText,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  RefreshCw,
  Eye,
  FileCheck,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
  Database,
  Layers,
  Scale,
  Package,
  Plane,
  Truck,
  Ship,
  MapPin,
  Building,
  User,
  Phone,
  DollarSign,
  HelpCircle,
  Bot,
  RotateCcw,
  Zap,
  X
} from 'lucide-react';
import {
  ProcessWaybillResponse,
  ExtractedWaybillData,
  DatabaseValidationResult,
  WaybillFieldDetail
} from '../../types/logistics';
import { uploadAndProcessWaybill } from '../../services/supabase';
import { SAMPLE_WAYBILLS, SampleWaybill } from '../../data/sample_waybills';
import { TruckLoading } from '../common/TruckLoading';

interface DocumentProcessingViewProps {
  onOpenAIAssistantWithQuery?: (initialQuery: string) => void;
}

export const DocumentProcessingView: React.FC<DocumentProcessingViewProps> = ({
  onOpenAIAssistantWithQuery
}) => {
  // Upload and processing state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const [processingResult, setProcessingResult] = useState<ProcessWaybillResponse | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle local file selection
  const handleFileSelect = (file: File) => {
    // Validate file format
    const allowedTypes = [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'text/plain'
    ];

    if (!allowedTypes.includes(file.type) && !file.name.match(/\.(pdf|png|jpg|jpeg|webp|txt)$/i)) {
      setProcessingError('Unsupported document format. Please upload a PDF, PNG, JPG/JPEG, or WebP waybill document.');
      return;
    }

    // Validate size (10 MB maximum)
    if (file.size > 10 * 1024 * 1024) {
      setProcessingError('File size exceeds the 10 MB limit. Please select a smaller document.');
      return;
    }

    setProcessingError(null);
    setSelectedFile(file);
    setActiveSampleId(null);

    // Create preview URL for images
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      setFilePreviewUrl(url);
    } else {
      setFilePreviewUrl(null);
    }

    // Auto-process the uploaded document
    processDocument(file);
  };

  // Convert File to base64 and send to server API
  const processDocument = async (file: File) => {
    setIsProcessing(true);
    setProcessingError(null);
    setProcessingResult(null);

    try {
      const reader = new FileReader();

      reader.onload = async () => {
        try {
          const base64Data = reader.result as string;

          const response = await uploadAndProcessWaybill({
            fileName: file.name,
            fileType: file.type || 'application/pdf',
            fileSizeBytes: file.size,
            base64Data
          });

          setProcessingResult(response);
        } catch (err: any) {
          console.error('OCR processing failure:', err);
          setProcessingError(err.message || 'Failed to extract waybill fields from document.');
        } finally {
          setIsProcessing(false);
        }
      };

      reader.onerror = () => {
        setProcessingError('Failed to read the selected file from disk.');
        setIsProcessing(false);
      };

      reader.readAsDataURL(file);
    } catch (err: any) {
      setProcessingError(err.message || 'Error initializing document upload.');
      setIsProcessing(false);
    }
  };

  // Process a pre-configured sample waybill for 1-click testing
  const handleLoadSample = async (sample: SampleWaybill) => {
    setActiveSampleId(sample.id);
    setSelectedFile(null);
    setFilePreviewUrl(null);
    setProcessingError(null);
    setProcessingResult(null);
    setIsProcessing(true);

    try {
      const response = await uploadAndProcessWaybill({
        fileName: sample.fileName,
        fileType: sample.fileType,
        fileSizeBytes: 1024 * 45, // ~45 KB simulated
        textContent: sample.sampleText
      });

      setProcessingResult(response);
    } catch (err: any) {
      console.error('Sample processing error:', err);
      setProcessingError(err.message || 'Failed to process sample waybill.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  // Reset/Clear upload state
  const handleReset = () => {
    setSelectedFile(null);
    setFilePreviewUrl(null);
    setProcessingResult(null);
    setProcessingError(null);
    setActiveSampleId(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Launch AI Assistant with waybill context
  const handleAskAIAboutWaybill = () => {
    if (!processingResult || !onOpenAIAssistantWithQuery) return;

    const data = processingResult.extractedData;
    const orderId = data.orderId?.value || 'Unknown';
    const validation = processingResult.databaseValidation;

    let query = `I am reviewing waybill document for Order ${orderId}. `;
    if (validation.mismatches.length > 0) {
      const mismatchList = validation.mismatches
        .map(m => `${m.field} (Waybill: ${m.documentValue}, Database: ${m.databaseValue})`)
        .join('; ');
      query += `Discrepancies detected: ${mismatchList}. What is our company SOP for handling this discrepancy?`;
    } else {
      query += `The waybill matches our database with ${processingResult.overallConfidence}% confidence. Are there special handling requirements or SLA guidelines for this shipment?`;
    }

    onOpenAIAssistantWithQuery(query);
  };

  // Helper badge for field confidence
  const renderConfidenceBadge = (field?: WaybillFieldDetail) => {
    if (!field || field.value === null || field.value === undefined) {
      return (
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium">
          Missing
        </span>
      );
    }

    if (field.status === 'Valid') {
      return (
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold flex items-center gap-1">
          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
          {field.confidence}% Valid
        </span>
      );
    }

    return (
      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 font-semibold flex items-center gap-1">
        <AlertTriangle className="w-2.5 h-2.5 text-amber-600" />
        {field.confidence}% Review
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <FileCheck className="w-5 h-5 text-blue-600" />
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Waybill & OCR Document Processing</h2>
            <span className="text-[10px] bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full font-mono font-medium flex items-center gap-1 border border-blue-200">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
              Live Document Parsing Engine
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Extract consignment waybills, shipping manifests, and airway bills with automatic cross-validation against <strong className="font-semibold text-slate-700">public.orders_logistics</strong>.
          </p>
        </div>

        {/* Status Indicators */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg text-xs text-slate-700">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Strictly Read-Only · Zero Database Overwrites</span>
          </div>
          {(selectedFile || processingResult) && (
            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition cursor-pointer shadow-2xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Upload Console & Testing Samples */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Drag and Drop Upload & Sample Selectors */}
        <div className="lg:col-span-5 space-y-4">
          {/* Upload Dropzone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all bg-white shadow-2xs ${
              isDragging
                ? 'border-blue-500 bg-blue-50/50 scale-[1.01]'
                : 'border-slate-200 hover:border-blue-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,application/pdf,image/*"
              className="hidden"
              onChange={e => {
                if (e.target.files && e.target.files.length > 0) {
                  handleFileSelect(e.target.files[0]);
                }
              }}
            />

            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
              <UploadCloud className="w-6 h-6" />
            </div>

            <h4 className="text-sm font-bold text-slate-800">
              Drag & Drop Waybill Document
            </h4>
            <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
              Upload shipping note, carrier waybill, or manifest in <strong>PDF, PNG, JPG, or WebP</strong> (Max 10 MB).
            </p>

            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessing}
                className="btn-primary-animated px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" />
                Browse Document Files
              </button>
            </div>
          </div>

          {/* 1-Click Operational Test Waybills */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-500" />
                Rapid Test Waybills (Live Scenarios)
              </h4>
              <span className="text-[10px] font-mono text-slate-400">1-Click Test</span>
            </div>

            <div className="space-y-2">
              {SAMPLE_WAYBILLS.map(sample => {
                const isActive = activeSampleId === sample.id;
                return (
                  <button
                    key={sample.id}
                    onClick={() => handleLoadSample(sample)}
                    disabled={isProcessing}
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      isActive
                        ? 'border-blue-500 bg-blue-50/60 shadow-2xs'
                        : 'border-slate-200 hover:border-slate-300 bg-slate-50/50 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-slate-900">{sample.name}</span>
                      <span
                        className={`text-[9.5px] font-mono px-2 py-0.5 rounded-full font-bold ${
                          sample.testScenario === 'Verified Match'
                            ? 'bg-emerald-100 text-emerald-800'
                            : sample.testScenario === 'Mismatches Detected'
                            ? 'bg-rose-100 text-rose-800'
                            : sample.testScenario === 'No Match Found'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {sample.testScenario}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                      {sample.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Document Preview Thumbnail if Image Selected */}
          {filePreviewUrl && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-2">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-blue-600" />
                Uploaded Image Preview
              </div>
              <div className="border border-slate-200 rounded-lg overflow-hidden max-h-48 flex items-center justify-center bg-slate-900/5">
                <img
                  src={filePreviewUrl}
                  alt="Waybill Preview"
                  className="max-h-48 object-contain w-full"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right: OCR Extraction Results & Database Cross-Validation */}
        <div className="lg:col-span-7 space-y-4">
          {/* Loading State */}
          {isProcessing && (
            <TruckLoading 
              message="Executing Character Extraction..."
              subMessage="Parsing waybill identifiers and cross-referencing against database records"
            />
          )}

          {/* Error State */}
          {processingError && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 shadow-2xs text-rose-900 space-y-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                <h4 className="font-bold text-sm">Waybill Extraction Error</h4>
              </div>
              <p className="text-xs text-rose-800 leading-relaxed">
                {processingError}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3 py-1.5 text-xs font-semibold bg-white border border-rose-300 text-rose-700 rounded-lg hover:bg-rose-100 transition cursor-pointer"
                >
                  Dismiss & Try Again
                </button>
              </div>
            </div>
          )}

          {/* Results State */}
          {processingResult && !isProcessing && (
            <div className="space-y-4">
              {/* Document Meta & Processing Summary Banner */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs">
                    {processingResult.documentMeta.fileType.includes('pdf') ? 'PDF' : 'IMG'}
                  </div>
                  <div>
                    <div className="font-bold text-xs text-slate-900 flex items-center gap-2">
                      <span>{processingResult.documentMeta.fileName}</span>
                      <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                        {Math.round(processingResult.documentMeta.fileSizeBytes / 1024)} KB
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Engine: <span className="font-medium text-slate-700">{processingResult.ocrEngine}</span> · Extracted in {processingResult.processingTimeMs}ms
                    </div>
                  </div>
                </div>

                {/* Overall Confidence Badge */}
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Overall Confidence</div>
                  <div className="text-base font-bold text-indigo-600 font-mono">
                    {processingResult.overallConfidence}%
                  </div>
                </div>
              </div>

              {/* Database Cross-Validation Card */}
              <div
                className={`border rounded-xl p-4 shadow-2xs space-y-3 ${
                  processingResult.databaseValidation.overallStatus === 'Verified Match'
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                    : processingResult.databaseValidation.overallStatus === 'Mismatches Detected'
                    ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                    : processingResult.databaseValidation.overallStatus === 'No Match Found'
                    ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between pb-2 border-b border-current/10">
                  <div className="flex items-center gap-2">
                    {processingResult.databaseValidation.overallStatus === 'Verified Match' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : processingResult.databaseValidation.overallStatus === 'Mismatches Detected' ? (
                      <AlertTriangle className="w-5 h-5 text-rose-600" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-amber-600" />
                    )}
                    <h4 className="font-bold text-sm tracking-tight">
                      Database Cross-Validation: {processingResult.databaseValidation.overallStatus}
                    </h4>
                  </div>
                  <span className="text-[10px] font-mono font-bold bg-white/80 px-2 py-0.5 rounded border border-current/20">
                    Order ID: {processingResult.extractedData.orderId?.value || 'N/A'}
                  </span>
                </div>

                {/* Validation Notes */}
                <div className="space-y-1 text-xs">
                  {processingResult.databaseValidation.validationNotes.map((note, idx) => (
                    <div key={idx} className="flex items-start gap-1.5 opacity-90">
                      <span>•</span>
                      <span>{note}</span>
                    </div>
                  ))}
                </div>

                {/* Mismatches Discrepancy Table if any detected */}
                {processingResult.databaseValidation.mismatches.length > 0 && (
                  <div className="mt-3 bg-white border border-rose-200 rounded-lg p-3 text-xs space-y-2 text-slate-800">
                    <div className="font-bold text-rose-800 text-xs flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                      Discrepancies Requiring Operator Review:
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-slate-50 text-slate-500 uppercase font-semibold text-[9.5px]">
                          <tr>
                            <th className="p-1.5">Field</th>
                            <th className="p-1.5">Document Value</th>
                            <th className="p-1.5">Database Value</th>
                            <th className="p-1.5">Severity</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {processingResult.databaseValidation.mismatches.map((m, idx) => (
                            <tr key={idx} className="hover:bg-rose-50/30">
                              <td className="p-1.5 font-semibold text-slate-700">{m.field}</td>
                              <td className="p-1.5 font-mono text-rose-700 font-bold">{m.documentValue}</td>
                              <td className="p-1.5 font-mono text-slate-600">{m.databaseValue}</td>
                              <td className="p-1.5">
                                <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800">
                                  {m.severity}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* Extracted Logistics Fields Cards */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-blue-600" />
                    Extracted Waybill Specifications
                  </h4>
                  <span className="text-[10px] text-slate-400 font-mono">
                    Zero Hallucination · Strictly Extracted Data
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {/* Waybill Number */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Waybill #</span>
                      {renderConfidenceBadge(processingResult.extractedData.waybillNumber)}
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-900 truncate">
                      {processingResult.extractedData.waybillNumber?.value || '—'}
                    </div>
                  </div>

                  {/* Order ID */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Order ID</span>
                      {renderConfidenceBadge(processingResult.extractedData.orderId)}
                    </div>
                    <div className="text-xs font-mono font-bold text-blue-700 truncate">
                      {processingResult.extractedData.orderId?.value || '—'}
                    </div>
                  </div>

                  {/* Gross Weight */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <Scale className="w-3 h-3 text-slate-400" />
                        Gross Weight
                      </span>
                      {renderConfidenceBadge(processingResult.extractedData.weightKg)}
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-900">
                      {processingResult.extractedData.weightKg?.value !== null && processingResult.extractedData.weightKg?.value !== undefined
                        ? `${processingResult.extractedData.weightKg.value} kg`
                        : 'Not detected (Needs Review)'}
                    </div>
                  </div>

                  {/* Package Count */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Packages Qty</span>
                      {renderConfidenceBadge(processingResult.extractedData.packageCount)}
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-900">
                      {processingResult.extractedData.packageCount?.value !== null && processingResult.extractedData.packageCount?.value !== undefined
                        ? `${processingResult.extractedData.packageCount.value} pkgs`
                        : '—'}
                    </div>
                  </div>

                  {/* Mode & Carrier */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Mode / Carrier</span>
                      {renderConfidenceBadge(processingResult.extractedData.shippingMode)}
                    </div>
                    <div className="text-xs font-medium text-slate-900 truncate flex items-center gap-1">
                      {processingResult.extractedData.shippingMode?.value === 'Flight' && <Plane className="w-3 h-3 text-blue-500" />}
                      {processingResult.extractedData.shippingMode?.value === 'Road' && <Truck className="w-3 h-3 text-slate-500" />}
                      {processingResult.extractedData.shippingMode?.value === 'Ship' && <Ship className="w-3 h-3 text-amber-500" />}
                      <span>{processingResult.extractedData.shippingMode?.value || 'Standard'}</span>
                      <span className="text-slate-400 font-mono">({processingResult.extractedData.carrier?.value || 'Fleet'})</span>
                    </div>
                  </div>

                  {/* Declared Value */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Declared Value</span>
                      {renderConfidenceBadge(processingResult.extractedData.declaredValue)}
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-900">
                      {processingResult.extractedData.declaredValue?.value
                        ? `${processingResult.extractedData.currency?.value === 'EUR' ? '€' : '$'}${processingResult.extractedData.declaredValue.value}`
                        : '—'}
                    </div>
                  </div>

                  {/* Shipper */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1 sm:col-span-2 md:col-span-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <Building className="w-3 h-3 text-slate-400" />
                        Shipper / Sender
                      </span>
                      {renderConfidenceBadge(processingResult.extractedData.senderName)}
                    </div>
                    <div className="text-xs font-medium text-slate-900 truncate">
                      {processingResult.extractedData.senderName?.value || '—'}
                    </div>
                    {processingResult.extractedData.originCity?.value && (
                      <div className="text-[10px] text-slate-400 truncate">
                        Origin: {processingResult.extractedData.originCity.value}
                      </div>
                    )}
                  </div>

                  {/* Consignee */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1 sm:col-span-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3 text-slate-400" />
                        Consignee / Recipient
                      </span>
                      {renderConfidenceBadge(processingResult.extractedData.recipientName)}
                    </div>
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {processingResult.extractedData.recipientName?.value || '—'}
                    </div>
                    {processingResult.extractedData.destinationCity?.value && (
                      <div className="text-[10px] text-slate-500 truncate flex items-center gap-1">
                        <MapPin className="w-2.5 h-2.5 text-slate-400" />
                        {processingResult.extractedData.destinationCity.value}
                      </div>
                    )}
                  </div>
                </div>

                {/* Special Instructions & Dimensions */}
                {(processingResult.extractedData.deliveryInstructions?.value || processingResult.extractedData.dimensions?.value) && (
                  <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {processingResult.extractedData.dimensions?.value && (
                      <div className="p-2.5 bg-slate-50 rounded-lg text-slate-700">
                        <span className="font-semibold text-slate-500 text-[10px] block">Dimensions:</span>
                        <span className="font-mono">{processingResult.extractedData.dimensions.value}</span>
                      </div>
                    )}
                    {processingResult.extractedData.deliveryInstructions?.value && (
                      <div className="p-2.5 bg-slate-50 rounded-lg text-slate-700">
                        <span className="font-semibold text-slate-500 text-[10px] block">Special Instructions:</span>
                        <span>{processingResult.extractedData.deliveryInstructions.value}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* AI Assistant Cross-Investigation Action */}
                {onOpenAIAssistantWithQuery && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">
                      Investigate discrepancies against company logistics SOPs
                    </span>
                    <button
                      type="button"
                      onClick={handleAskAIAboutWaybill}
                      className="px-3.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-lg border border-indigo-200 transition cursor-pointer flex items-center gap-1.5"
                    >
                      <Bot className="w-3.5 h-3.5 text-indigo-600" />
                      Ask AI Assistant About This Waybill →
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Empty State */}
          {!processingResult && !isProcessing && !processingError && (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center shadow-2xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                <FileCheck className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">No Waybill Processed Yet</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                Upload a waybill document on the left or click one of the <strong>Rapid Test Waybills</strong> to see real OCR field extraction, confidence scores, and cross-validation against the 567 records in <code>orders_logistics</code>.
              </p>
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => handleLoadSample(SAMPLE_WAYBILLS[0])}
                  className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-xs rounded-lg border border-blue-200 transition cursor-pointer flex items-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  Test with Verified Waybill (ORD001)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
