import dotenv from 'dotenv';
dotenv.config();
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

// Supabase client
const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
const supabase = createClient(url, key);

export interface RawTrainRecord {
  ID: number;
  Warehouse_block: string;
  Mode_of_Shipment: string;
  Customer_care_calls: number;
  Customer_rating: number;
  Cost_of_the_Product: number;
  Prior_purchases: number;
  Product_importance: string;
  Gender: string;
  Discount_offered: number;
  Weight_in_gms: number;
  'Reached.on.Time_Y.N': number;
}

export interface FeatureStats {
  mean: number;
  std: number;
  min: number;
  max: number;
}

// Fetch all 10,999 records from public.train_logistics via paginated batches
export async function fetchAllTrainLogistics(): Promise<RawTrainRecord[]> {
  const allRecords: RawTrainRecord[] = [];
  const pageSize = 1000;
  let from = 0;
  let hasMore = true;

  console.log('Fetching all records from Supabase table: public.train_logistics...');

  while (hasMore) {
    const { data, error } = await supabase
      .from('train_logistics')
      .select('*')
      .order('ID', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(`Failed to fetch train_logistics batch: ${error.message}`);
    }

    if (!data || data.length === 0) {
      hasMore = false;
      break;
    }

    allRecords.push(...(data as RawTrainRecord[]));
    from += data.length;

    if (data.length < pageSize) {
      hasMore = false;
    }
  }

  console.log(`Successfully fetched ${allRecords.length} records from public.train_logistics.`);
  return allRecords;
}

export const FEATURE_NAMES = [
  'Customer_care_calls',
  'Customer_rating',
  'Cost_of_the_Product',
  'Prior_purchases',
  'Discount_offered',
  'Weight_in_gms',
  'Warehouse_block_A',
  'Warehouse_block_B',
  'Warehouse_block_C',
  'Warehouse_block_D',
  'Warehouse_block_F',
  'Mode_Flight',
  'Mode_Ship',
  'Mode_Road',
  'Importance_High',
  'Importance_Medium',
  'Importance_Low',
  'Gender_M'
];

export function extractFeatureVector(r: RawTrainRecord): number[] {
  return [
    Number(r.Customer_care_calls) || 0,
    Number(r.Customer_rating) || 0,
    Number(r.Cost_of_the_Product) || 0,
    Number(r.Prior_purchases) || 0,
    Number(r.Discount_offered) || 0,
    Number(r.Weight_in_gms) || 0,
    r.Warehouse_block?.toUpperCase() === 'A' ? 1 : 0,
    r.Warehouse_block?.toUpperCase() === 'B' ? 1 : 0,
    r.Warehouse_block?.toUpperCase() === 'C' ? 1 : 0,
    r.Warehouse_block?.toUpperCase() === 'D' ? 1 : 0,
    r.Warehouse_block?.toUpperCase() === 'F' ? 1 : 0,
    r.Mode_of_Shipment?.toLowerCase() === 'flight' ? 1 : 0,
    r.Mode_of_Shipment?.toLowerCase() === 'ship' ? 1 : 0,
    r.Mode_of_Shipment?.toLowerCase() === 'road' ? 1 : 0,
    r.Product_importance?.toLowerCase() === 'high' ? 1 : 0,
    r.Product_importance?.toLowerCase() === 'medium' ? 1 : 0,
    r.Product_importance?.toLowerCase() === 'low' ? 1 : 0,
    r.Gender?.toUpperCase() === 'M' ? 1 : 0
  ];
}

export interface TreeNode {
  isLeaf: boolean;
  prediction?: number; // probability of class 1 (On Time)
  samples?: number;
  featureIndex?: number;
  featureName?: string;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

function calculateGini(y: number[]): number {
  if (y.length === 0) return 0;
  let p1 = 0;
  for (let i = 0; i < y.length; i++) {
    if (y[i] === 1) p1++;
  }
  const prob1 = p1 / y.length;
  const prob0 = 1 - prob1;
  return 1 - (prob1 * prob1 + prob0 * prob0);
}

function buildDecisionTree(
  X: number[][],
  y: number[],
  depth: number = 0,
  maxDepth: number = 5,
  minSamplesSplit: number = 20,
  featureIndices?: number[]
): TreeNode {
  const n = X.length;
  const numPositives = y.filter(v => v === 1).length;
  const p1 = n > 0 ? numPositives / n : 0.5;

  // Base cases: max depth, pure node, or too few samples
  if (depth >= maxDepth || n < minSamplesSplit || p1 === 0 || p1 === 1) {
    return {
      isLeaf: true,
      prediction: Math.round(p1 * 1000) / 1000,
      samples: n
    };
  }

  const currentGini = calculateGini(y);
  let bestGain = 0;
  let bestFeat = -1;
  let bestThresh = 0;
  let bestLeftIndices: number[] = [];
  let bestRightIndices: number[] = [];

  const availableFeatures = featureIndices || Array.from({ length: X[0].length }, (_, i) => i);

  for (const f of availableFeatures) {
    // Get unique sorted values for split candidates
    const vals = Array.from(new Set(X.map(row => row[f]))).sort((a, b) => a - b);
    if (vals.length <= 1) continue;

    // Pick candidate midpoints (sample if too many)
    let candidates: number[] = [];
    if (vals.length <= 20) {
      for (let i = 0; i < vals.length - 1; i++) {
        candidates.push((vals[i] + vals[i + 1]) / 2);
      }
    } else {
      // Pick 20 quantiles
      for (let q = 1; q <= 20; q++) {
        const idx = Math.floor((vals.length - 1) * (q / 21));
        candidates.push(vals[idx]);
      }
      candidates = Array.from(new Set(candidates));
    }

    for (const thresh of candidates) {
      const leftIdx: number[] = [];
      const rightIdx: number[] = [];

      for (let i = 0; i < n; i++) {
        if (X[i][f] <= thresh) leftIdx.push(i);
        else rightIdx.push(i);
      }

      if (leftIdx.length < 5 || rightIdx.length < 5) continue;

      const yLeft = leftIdx.map(i => y[i]);
      const yRight = rightIdx.map(i => y[i]);

      const giniLeft = calculateGini(yLeft);
      const giniRight = calculateGini(yRight);

      const weightedGini = (leftIdx.length / n) * giniLeft + (rightIdx.length / n) * giniRight;
      const gain = currentGini - weightedGini;

      if (gain > bestGain) {
        bestGain = gain;
        bestFeat = f;
        bestThresh = thresh;
        bestLeftIndices = leftIdx;
        bestRightIndices = rightIdx;
      }
    }
  }

  if (bestGain <= 1e-5 || bestFeat === -1) {
    return {
      isLeaf: true,
      prediction: Math.round(p1 * 1000) / 1000,
      samples: n
    };
  }

  const X_left = bestLeftIndices.map(i => X[i]);
  const y_left = bestLeftIndices.map(i => y[i]);
  const X_right = bestRightIndices.map(i => X[i]);
  const y_right = bestRightIndices.map(i => y[i]);

  return {
    isLeaf: false,
    samples: n,
    featureIndex: bestFeat,
    featureName: FEATURE_NAMES[bestFeat],
    threshold: Math.round(bestThresh * 100) / 100,
    left: buildDecisionTree(X_left, y_left, depth + 1, maxDepth, minSamplesSplit, availableFeatures),
    right: buildDecisionTree(X_right, y_right, depth + 1, maxDepth, minSamplesSplit, availableFeatures)
  };
}

export function predictTree(node: TreeNode, x: number[]): number {
  if (node.isLeaf || node.featureIndex === undefined || node.threshold === undefined) {
    return node.prediction ?? 0.5;
  }
  if (x[node.featureIndex] <= node.threshold) {
    return predictTree(node.left!, x);
  } else {
    return predictTree(node.right!, x);
  }
}

// Random Forest ensemble
export interface ForestModel {
  trees: TreeNode[];
}

export function trainForest(
  X: number[][],
  y: number[],
  numTrees: number = 25,
  maxDepth: number = 6,
  minSamplesSplit: number = 15
): ForestModel {
  const n = X.length;
  const numFeatures = X[0].length;
  const numFeaturesSub = Math.max(4, Math.floor(Math.sqrt(numFeatures) * 1.5));
  const trees: TreeNode[] = [];

  // Seeded PRNG for reproducibility
  let seed = 12345;
  function random() {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  }

  for (let t = 0; t < numTrees; t++) {
    // Bootstrap sampling with replacement
    const bootIndices: number[] = [];
    for (let i = 0; i < n; i++) {
      bootIndices.push(Math.floor(random() * n));
    }

    // Feature subsampling
    const allFeats = Array.from({ length: numFeatures }, (_, i) => i);
    // Shuffle feats
    for (let i = allFeats.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [allFeats[i], allFeats[j]] = [allFeats[j], allFeats[i]];
    }
    const subFeats = allFeats.slice(0, numFeaturesSub);

    const X_boot = bootIndices.map(i => X[i]);
    const y_boot = bootIndices.map(i => y[i]);

    const tree = buildDecisionTree(X_boot, y_boot, 0, maxDepth, minSamplesSplit, subFeats);
    trees.push(tree);
  }

  return { trees };
}

export function predictForest(forest: ForestModel, x: number[]): number {
  let sum = 0;
  for (const tree of forest.trees) {
    sum += predictTree(tree, x);
  }
  return sum / forest.trees.length;
}

// Feature importance counter for trees
function countImportance(node: TreeNode, importanceMap: Record<string, number>) {
  if (node.isLeaf || node.featureName === undefined) return;
  importanceMap[node.featureName] = (importanceMap[node.featureName] || 0) + 1;
  if (node.left) countImportance(node.left, importanceMap);
  if (node.right) countImportance(node.right, importanceMap);
}

// Main training pipeline execution
export async function runTraining() {
  const records = await fetchAllTrainLogistics();
  const totalCount = records.length;

  if (totalCount !== 10999) {
    console.warn(`Warning: Total records count is ${totalCount}, expected 10,999.`);
  }

  // Deterministic 80/20 train/validation split
  const indices = Array.from({ length: totalCount }, (_, i) => i);
  let seed = 42;
  function random() {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  }
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const splitIdx = Math.floor(totalCount * 0.8);
  const trainIndices = indices.slice(0, splitIdx);
  const valIndices = indices.slice(splitIdx);

  const X_train = trainIndices.map(i => extractFeatureVector(records[i]));
  const y_train = trainIndices.map(i => records[i]['Reached.on.Time_Y.N']);

  const X_val = valIndices.map(i => extractFeatureVector(records[i]));
  const y_val = valIndices.map(i => records[i]['Reached.on.Time_Y.N']);

  console.log(`Dataset verified: ${totalCount} records. Train: ${X_train.length}, Validation: ${X_val.length}`);

  // Train Decision Tree Classifier (Depth 5)
  console.log('Training Optimized Decision Tree Classifier...');
  const mainTree = buildDecisionTree(X_train, y_train, 0, 5, 20);

  // Train Random Forest Ensemble (25 Trees)
  console.log('Training Random Forest Ensemble Classifier (25 trees)...');
  const forest = trainForest(X_train, y_train, 25, 6, 15);

  // Evaluation helper
  function evaluate(name: string, predictFn: (x: number[]) => number) {
    let tp = 0, fp = 0, tn = 0, fn = 0;
    const scores: { prob: number; label: number }[] = [];

    for (let i = 0; i < X_val.length; i++) {
      const prob = predictFn(X_val[i]);
      const actual = y_val[i];
      scores.push({ prob, label: actual });

      const pred = prob >= 0.5 ? 1 : 0;
      if (pred === 1 && actual === 1) tp++;
      else if (pred === 1 && actual === 0) fp++;
      else if (pred === 0 && actual === 0) tn++;
      else fn++;
    }

    const accuracy = (tp + tn) / (tp + tn + fp + fn);
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    // ROC-AUC calculation
    scores.sort((a, b) => b.prob - a.prob);
    const totalPositives = scores.filter(s => s.label === 1).length;
    const totalNegatives = scores.length - totalPositives;
    let aucSum = 0;
    let truePos = 0;
    let falsePos = 0;
    let prevFPR = 0;
    let prevTPR = 0;

    for (const item of scores) {
      if (item.label === 1) truePos++;
      else falsePos++;
      const curFPR = falsePos / (totalNegatives || 1);
      const curTPR = truePos / (totalPositives || 1);
      aucSum += ((curFPR - prevFPR) * (curTPR + prevTPR)) / 2;
      prevFPR = curFPR;
      prevTPR = curTPR;
    }

    return {
      name,
      accuracy: Math.round(accuracy * 1000) / 1000,
      precision: Math.round(precision * 1000) / 1000,
      recall: Math.round(recall * 1000) / 1000,
      f1Score: Math.round(f1Score * 1000) / 1000,
      rocAuc: Math.round(aucSum * 1000) / 1000,
      confusionMatrix: {
        truePositives: tp,
        falsePositives: fp,
        trueNegatives: tn,
        falseNegatives: fn
      }
    };
  }

  const treeMetrics = evaluate('Decision Tree (Depth 5)', x => predictTree(mainTree, x));
  const forestMetrics = evaluate('Random Forest Classifier (25 Estimators)', x => predictForest(forest, x));

  console.log('Decision Tree Metrics:', JSON.stringify(treeMetrics, null, 2));
  console.log('Random Forest Metrics:', JSON.stringify(forestMetrics, null, 2));

  // Calculate feature importances
  const importanceMap: Record<string, number> = {};
  for (const name of FEATURE_NAMES) importanceMap[name] = 0;
  for (const tree of forest.trees) {
    countImportance(tree, importanceMap);
  }
  countImportance(mainTree, importanceMap);

  const totalSplits = Object.values(importanceMap).reduce((a, b) => a + b, 0) || 1;
  const featureImportance = Object.entries(importanceMap)
    .map(([feature, count]) => ({
      feature,
      importance: Math.round((count / totalSplits) * 1000) / 10
    }))
    .sort((a, b) => b.importance - a.importance);

  const modelArtifact = {
    metadata: {
      modelType: 'Random Forest & Decision Tree Ensemble',
      datasetName: 'public.train_logistics',
      totalDatasetRows: totalCount,
      trainRows: X_train.length,
      validationRows: X_val.length,
      targetVariable: 'Reached.on.Time_Y.N (1 = On Time, 0 = Delayed)',
      featuresUsed: FEATURE_NAMES,
      metrics: forestMetrics,
      treeMetrics,
      featureImportance,
      trainedAt: new Date().toISOString()
    },
    mainTree,
    forest
  };

  const outputPath = path.join(process.cwd(), 'src', 'data', 'trained_delivery_model.json');
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(modelArtifact, null, 2), 'utf-8');
  console.log(`Saved trained model artifact to: ${outputPath}`);

  return modelArtifact;
}

runTraining()
  .then(() => {
    console.log('Training successful!');
    process.exit(0);
  })
  .catch(err => {
    console.error('Training failed:', err);
    process.exit(1);
  });
