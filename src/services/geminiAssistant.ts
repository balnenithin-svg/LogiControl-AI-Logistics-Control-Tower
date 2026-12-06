import { GoogleGenAI } from '@google/genai';
import { DataCoRecord, OrderLogisticsRecord, MonitorLogisticsRecord } from '../types/logistics';
import { calculateDataCoKPIs, calculateOrdersKPIs } from './datasetData';

export interface AssistantMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  datasetReferenced?: 'DataCo' | 'Orders' | 'Monitors' | 'Train';
  dataPoints?: Record<string, any>;
}

export async function askLogisticsAssistant(
  question: string,
  dataCoRecords: DataCoRecord[],
  orders: OrderLogisticsRecord[],
  monitors: MonitorLogisticsRecord[]
): Promise<{ reply: string; datasetReferenced?: 'DataCo' | 'Orders' | 'Monitors' | 'Train'; dataPoints?: any }> {
  const q = question.toLowerCase();

  // 1. Compute actual ground-truth statistics from datasets
  // Delay rate by Shipping Mode (from DataCo)
  const shippingModeStats: Record<string, { total: number; delayed: number; rate: number }> = {};
  dataCoRecords.forEach(r => {
    const mode = r['Shipping Mode'] || 'Unknown';
    if (!shippingModeStats[mode]) {
      shippingModeStats[mode] = { total: 0, delayed: 0, rate: 0 };
    }
    shippingModeStats[mode].total += 1;
    if (r['Delivery Status'] === 'Late delivery' || r['Late_delivery_risk'] === 1) {
      shippingModeStats[mode].delayed += 1;
    }
  });

  Object.keys(shippingModeStats).forEach(m => {
    const s = shippingModeStats[m];
    s.rate = s.total > 0 ? Math.round((s.delayed / s.total) * 1000) / 10 : 0;
  });

  // Cities with delayed orders (from DataCo)
  const cityDelays: Record<string, number> = {};
  dataCoRecords.forEach(r => {
    if (r['Delivery Status'] === 'Late delivery' || r['Late_delivery_risk'] === 1) {
      const city = r['Order City'] || 'Unknown';
      cityDelays[city] = (cityDelays[city] || 0) + 1;
    }
  });
  const sortedCitiesWithDelays = Object.entries(cityDelays)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  // Overall KPIs
  const dataCoKPIs = calculateDataCoKPIs(dataCoRecords);
  const ordersKPIs = calculateOrdersKPIs(orders);

  // High risk shipments
  const highRiskOrders = dataCoRecords
    .filter(r => r.Late_delivery_risk === 1)
    .map(r => ({
      orderId: r['Order Id'],
      city: r['Order City'],
      country: r['Order Country'],
      status: r['Delivery Status'],
      mode: r['Shipping Mode'],
      daysReal: r['Days for shipping (real)'],
      daysSched: r['Days for shipment (scheduled)']
    }));

  // Check if query is asking for a specific order's tracking in Orders + Monitors
  const orderIdMatch = question.match(/ORD[-_]\d+[-_]?\d*/i) || question.match(/\b\d{5,6}\b/);

  // If Gemini API Key is available, use GoogleGenAI with strict grounding
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY || (typeof process !== 'undefined' ? process.env?.GEMINI_API_KEY : '');

  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are the AI Logistics Control Tower Assistant for LogiControl.
Answer the user's question using ONLY the provided verified ground-truth data from our datasets (dataco_supply_chain, orders_logistics, monitors_logistics).
CRITICAL RULES:
- Do NOT fabricate or invent numbers, shipment IDs, locations, or dates.
- If the requested data is not present in the verified dataset metrics below, answer strictly with: "Insufficient data available."
- Be concise, accurate, and professional.

VERIFIED METRICS:
DataCo Overview:
- Total Orders: ${dataCoKPIs.totalOrders}
- Delivered Orders: ${dataCoKPIs.deliveredOrders}
- Delayed Orders: ${dataCoKPIs.delayedOrders}
- On-Time Delivery Rate: ${dataCoKPIs.onTimeDeliveryRate}%
- Total Sales: $${dataCoKPIs.totalSales}
- Total Profit: $${dataCoKPIs.totalProfit}
- Average Real Shipping Days: ${dataCoKPIs.averageDeliveryDays} days

Delay Rate by Shipping Mode:
${JSON.stringify(shippingModeStats, null, 2)}

Top Cities by Delayed Orders:
${JSON.stringify(sortedCitiesWithDelays)}

Orders Logistics Overview:
- Total Orders: ${ordersKPIs.totalOrders}
- Delivered: ${ordersKPIs.deliveredOrders}
- In Transit: ${ordersKPIs.inTransit}
- Priority Orders: ${ordersKPIs.priorityOrders}

Monitors Available for Orders:
${JSON.stringify(
  monitors.map(m => ({
    orderId: m.orderId,
    operator: m.operator,
    waypointCount: m.locations.length,
    latestLocation: m.locations[m.locations.length - 1]?.address || 'In transit'
  }))
)}

High Risk Shipments:
${JSON.stringify(highRiskOrders.slice(0, 5))}

USER QUESTION: "${question}"`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt
      });

      if (response.text) {
        return {
          reply: response.text.trim(),
          datasetReferenced: question.toLowerCase().includes('track') || question.toLowerCase().includes('bike') ? 'Orders' : 'DataCo'
        };
      }
    } catch (err) {
      console.warn('Gemini API call failed, falling back to deterministic dataset query engine:', err);
    }
  }

  // Deterministic Ground-Truth Dataset Analyzer (Safe, accurate, never invents data)
  if (q.includes('shipping mode') && (q.includes('highest') || q.includes('delay rate') || q.includes('delay'))) {
    const sortedModes = Object.entries(shippingModeStats).sort((a, b) => b[1].rate - a[1].rate);
    const top = sortedModes[0];
    const details = sortedModes.map(([m, s]) => `• ${m}: ${s.rate}% delay rate (${s.delayed} delayed of ${s.total} total)`).join('\n');
    return {
      reply: `Based on verified DataCo supply chain records, the shipping mode with the highest delay rate is **${top[0]}** at **${top[1].rate}%**.\n\nComplete breakdown by shipping mode:\n${details}`,
      datasetReferenced: 'DataCo',
      dataPoints: shippingModeStats
    };
  }

  if (q.includes('cit') && (q.includes('delayed') || q.includes('most delay'))) {
    if (sortedCitiesWithDelays.length === 0) {
      return { reply: 'No delayed orders recorded for cities in the current active filter set.', datasetReferenced: 'DataCo' };
    }
    const list = sortedCitiesWithDelays.map(([city, count]) => `• **${city}**: ${count} delayed order(s)`).join('\n');
    return {
      reply: `According to the DataCo supply chain dataset, the cities with the highest count of delayed shipments are:\n\n${list}`,
      datasetReferenced: 'DataCo',
      dataPoints: sortedCitiesWithDelays
    };
  }

  if (q.includes('delivery performance') || (q.includes('on-time') && q.includes('rate')) || q.includes('current performance')) {
    return {
      reply: `Current operational performance metrics from verified DataCo records:\n\n• **On-Time Delivery Rate**: ${dataCoKPIs.onTimeDeliveryRate}%\n• **Total Orders**: ${dataCoKPIs.totalOrders}\n• **Delivered/Completed**: ${dataCoKPIs.deliveredOrders}\n• **Delayed Orders**: ${dataCoKPIs.delayedOrders}\n• **Average Shipping Days**: ${dataCoKPIs.averageDeliveryDays} days\n• **Total Sales**: $${dataCoKPIs.totalSales.toLocaleString()}`,
      datasetReferenced: 'DataCo',
      dataPoints: dataCoKPIs
    };
  }

  if (q.includes('high-risk') || q.includes('high risk') || q.includes('risk')) {
    if (highRiskOrders.length === 0) {
      return { reply: 'No high-risk shipments flagged in the current dataset.', datasetReferenced: 'DataCo' };
    }
    const sample = highRiskOrders.slice(0, 5);
    const list = sample.map(o => `• Order #${o.orderId} → Destination: ${o.city}, ${o.country} | Mode: ${o.mode} | Status: ${o.status}`).join('\n');
    return {
      reply: `Found ${highRiskOrders.length} shipments flagged with \`Late_delivery_risk = 1\` in the DataCo dataset:\n\n${list}`,
      datasetReferenced: 'DataCo',
      dataPoints: sample
    };
  }

  if (orderIdMatch || q.includes('tracking') || q.includes('track')) {
    const targetId = orderIdMatch ? orderIdMatch[0].toUpperCase() : 'ORD-2024-101';
    const foundOrder = orders.find(o => o.OrderID.toUpperCase() === targetId);
    const foundMonitor = monitors.find(m => m.orderId.toUpperCase() === targetId);

    if (foundOrder) {
      const latestWp = foundMonitor?.locations?.[foundMonitor.locations.length - 1];
      return {
        reply: `**Shipment Tracking Details for ${foundOrder.OrderID}**:\n• **Recipient**: ${foundOrder.DeliverToRecipientName}\n• **Pickup**: ${foundOrder.PickUpLocation}\n• **Drop-off**: ${foundOrder.DropOffLocation}\n• **Status**: ${foundOrder.isDelivered ? 'Delivered' : 'In Transit'}\n• **Courier Vehicle**: ${foundOrder.AllocatedBikeID || 'Unassigned'}\n• **Active Operator**: ${foundMonitor?.operator || 'LogiControl Fleet'}\n• **Latest Waypoint**: ${latestWp?.address || 'Departed depot'}${latestWp?.timestamp ? ` (at ${new Date(latestWp.timestamp).toLocaleTimeString()})` : ''}`,
        datasetReferenced: 'Monitors',
        dataPoints: { order: foundOrder, monitor: foundMonitor }
      };
    } else {
      return {
        reply: `Insufficient data available for order "${targetId}". Please verify the Order ID against the Orders table.`,
        datasetReferenced: 'Orders'
      };
    }
  }

  // Strict constraint rule: if information is unavailable, clearly state:
  return {
    reply: 'Insufficient data available. The AI Logistics Assistant only answers queries supported directly by our DataCo, Orders, and Monitors datasets (e.g. shipping mode delay rates, city delay counts, delivery performance KPIs, high-risk shipments, or order tracking IDs).',
    datasetReferenced: undefined
  };
}
