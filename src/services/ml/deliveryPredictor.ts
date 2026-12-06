import fs from 'fs';
import path from 'path';

export interface DeliveryPredictionInput {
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
}

export interface PredictionResult {
  predictedClass: 1 | 0;
  status: 'On Time' | 'Delayed';
  probabilityOnTime: number;
  probabilityDelayed: number;
  confidence: number;
  riskLevel: 'Low' | 'Medium' | 'High';
  keyFactors: string[];
}

export interface TreeNode {
  isLeaf: boolean;
  prediction?: number;
  samples?: number;
  featureIndex?: number;
  featureName?: string;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

export interface ForestModel {
  trees: TreeNode[];
}

export interface ModelArtifact {
  metadata: {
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
    treeMetrics: {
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
    featureImportance: { feature: string; importance: number }[];
    trainedAt: string;
  };
  mainTree: TreeNode;
  forest: ForestModel;
}

let cachedArtifact: ModelArtifact | null = null;

export function getModelArtifact(): ModelArtifact {
  if (cachedArtifact) return cachedArtifact;

  const artifactPath = path.join(process.cwd(), 'src', 'data', 'trained_delivery_model.json');
  if (!fs.existsSync(artifactPath)) {
    throw new Error(`Model artifact file not found at ${artifactPath}. Please run train_delivery_model script.`);
  }

  const raw = fs.readFileSync(artifactPath, 'utf-8');
  cachedArtifact = JSON.parse(raw) as ModelArtifact;
  return cachedArtifact;
}

export function extractFeatureVectorFromInput(input: DeliveryPredictionInput): number[] {
  return [
    Number(input.Customer_care_calls) || 0,
    Number(input.Customer_rating) || 0,
    Number(input.Cost_of_the_Product) || 0,
    Number(input.Prior_purchases) || 0,
    Number(input.Discount_offered) || 0,
    Number(input.Weight_in_gms) || 0,
    input.Warehouse_block?.toUpperCase() === 'A' ? 1 : 0,
    input.Warehouse_block?.toUpperCase() === 'B' ? 1 : 0,
    input.Warehouse_block?.toUpperCase() === 'C' ? 1 : 0,
    input.Warehouse_block?.toUpperCase() === 'D' ? 1 : 0,
    input.Warehouse_block?.toUpperCase() === 'F' ? 1 : 0,
    input.Mode_of_Shipment?.toLowerCase() === 'flight' ? 1 : 0,
    input.Mode_of_Shipment?.toLowerCase() === 'ship' ? 1 : 0,
    input.Mode_of_Shipment?.toLowerCase() === 'road' ? 1 : 0,
    input.Product_importance?.toLowerCase() === 'high' ? 1 : 0,
    input.Product_importance?.toLowerCase() === 'medium' ? 1 : 0,
    input.Product_importance?.toLowerCase() === 'low' ? 1 : 0,
    input.Gender?.toUpperCase() === 'M' ? 1 : 0
  ];
}

function predictTree(node: TreeNode, x: number[]): number {
  if (node.isLeaf || node.featureIndex === undefined || node.threshold === undefined) {
    return node.prediction ?? 0.5;
  }
  if (x[node.featureIndex] <= node.threshold) {
    return predictTree(node.left!, x);
  } else {
    return predictTree(node.right!, x);
  }
}

function predictForest(forest: ForestModel, x: number[]): number {
  let sum = 0;
  for (const tree of forest.trees) {
    sum += predictTree(tree, x);
  }
  return sum / (forest.trees.length || 1);
}

export function predictDelivery(input: DeliveryPredictionInput): PredictionResult {
  const artifact = getModelArtifact();
  const x = extractFeatureVectorFromInput(input);

  const forestProb = predictForest(artifact.forest, x);
  const treeProb = predictTree(artifact.mainTree, x);

  // Ensemble weighted average: 70% Random Forest, 30% Decision Tree
  const rawProbOnTime = 0.7 * forestProb + 0.3 * treeProb;
  const probOnTime = Math.min(0.99, Math.max(0.01, Math.round(rawProbOnTime * 1000) / 1000));
  const probDelayed = Math.round((1 - probOnTime) * 1000) / 1000;

  const predictedClass: 1 | 0 = probOnTime >= 0.5 ? 1 : 0;
  const status: 'On Time' | 'Delayed' = predictedClass === 1 ? 'On Time' : 'Delayed';
  const confidence = predictedClass === 1 ? probOnTime : probDelayed;

  let riskLevel: 'Low' | 'Medium' | 'High' = 'Low';
  if (probDelayed >= 0.65) {
    riskLevel = 'High';
  } else if (probDelayed >= 0.40) {
    riskLevel = 'Medium';
  }

  // Key factors extraction
  const keyFactors: string[] = [];

  if (input.Discount_offered > 10) {
    keyFactors.push(`Promotional discount (${input.Discount_offered}%) exceeds 10%, which strongly correlates with priority carrier routing.`);
  } else {
    keyFactors.push(`Low discount offered (${input.Discount_offered}%) correlates with standard routing queues.`);
  }

  if (input.Weight_in_gms < 2000) {
    keyFactors.push(`Light parcel weight (${input.Weight_in_gms}g) benefits from automated sorting lanes.`);
  } else if (input.Weight_in_gms >= 2000 && input.Weight_in_gms <= 4000) {
    keyFactors.push(`Parcel weight (${input.Weight_in_gms}g) is in the 2,000g–4,000g transit corridor where linehaul bottlenecks frequently occur.`);
  } else {
    keyFactors.push(`Heavy parcel weight (${input.Weight_in_gms}g) follows bulk freight logistics protocols.`);
  }

  if (input.Customer_care_calls >= 5) {
    keyFactors.push(`High customer inquiry volume (${input.Customer_care_calls} calls) indicates prior operational friction.`);
  }

  if (input.Product_importance.toLowerCase() === 'high') {
    keyFactors.push(`High product importance elevates parcel SLA tier.`);
  }

  if (input.Mode_of_Shipment.toLowerCase() === 'flight') {
    keyFactors.push(`Flight dispatch minimizes long-distance ground transit exposure.`);
  } else if (input.Mode_of_Shipment.toLowerCase() === 'ship') {
    keyFactors.push(`Maritime shipment involves port handling intervals.`);
  }

  return {
    predictedClass,
    status,
    probabilityOnTime: probOnTime,
    probabilityDelayed: probDelayed,
    confidence: Math.round(confidence * 1000) / 10, // e.g. 84.5%
    riskLevel,
    keyFactors
  };
}
