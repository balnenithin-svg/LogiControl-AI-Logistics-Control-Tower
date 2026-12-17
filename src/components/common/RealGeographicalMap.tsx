import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import {
  Layers,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Building2,
  Activity,
  MapPin,
  Clock,
  Compass,
  AlertCircle
} from 'lucide-react';
import { LocationWaypoint } from '../../types/logistics';
import { DepotLocation, DEPOT_LOCATIONS } from '../../services/datasetData';

export type MapTileLayer = 'standard' | 'satellite' | 'dark';

export interface RealGeographicalMapProps {
  orderId: string;
  waypoints: LocationWaypoint[];
  hasTelemetry: boolean;
  selectedWaypointIdx: number | null;
  onSelectWaypoint?: (idx: number) => void;
  showDepots?: boolean;
  onToggleDepots?: () => void;
  showTraffic?: boolean;
  onToggleTraffic?: () => void;
  pickupAddress?: string;
  dropoffAddress?: string;
  className?: string;
}

// Tile Layer configurations with authentic providers and proper attribution
const TILE_LAYERS: Record<MapTileLayer, { url: string; maxZoom: number; attribution: string; subdomains?: string[] }> = {
  standard: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    subdomains: ['a', 'b', 'c']
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maxZoom: 18,
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
  },
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>',
    subdomains: ['a', 'b', 'c', 'd']
  }
};

// Helper: speed-based traffic color
const getVelocityColor = (speed_kmh?: number, event?: string): string => {
  if (event === 'traffic_slowdown' || (speed_kmh !== undefined && speed_kmh < 8)) {
    return '#ef4444'; // Red: heavy traffic / slowdown (<8 km/h)
  }
  if (speed_kmh !== undefined && speed_kmh < 15) {
    return '#f59e0b'; // Amber: moderate velocity (8 - 14 km/h)
  }
  if (speed_kmh !== undefined && speed_kmh >= 15) {
    return '#10b981'; // Green: clear flow (>=15 km/h)
  }
  return '#3b82f6'; // Default royal blue
};

export const RealGeographicalMap: React.FC<RealGeographicalMapProps> = ({
  orderId,
  waypoints = [],
  hasTelemetry,
  selectedWaypointIdx,
  onSelectWaypoint,
  showDepots = true,
  onToggleDepots,
  showTraffic = false,
  onToggleTraffic,
  pickupAddress,
  dropoffAddress,
  className = ''
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const routeLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const depotsLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const waypointMarkersRef = useRef<L.Marker[]>([]);

  const [activeLayer, setActiveLayer] = useState<MapTileLayer>('standard');
  const [currentZoom, setCurrentZoom] = useState<number>(14);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({ lat: 44.647, lng: 10.925 });

  // 1. Initialize Map Instance on container mount
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    // Default center in Modena/Emilia-Romagna logistics corridor
    const initialCenter: [number, number] = [44.6471, 10.9252];

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 13,
      zoomControl: false, // We render custom LogiControl zoom buttons
      attributionControl: true
    });

    // Custom attribution positioning
    map.attributionControl.setPosition('bottomright');

    // Add initial base tile layer
    const config = TILE_LAYERS[activeLayer];
    const initialTileLayer = L.tileLayer(config.url, {
      maxZoom: config.maxZoom,
      attribution: config.attribution,
      subdomains: config.subdomains || 'abc'
    }).addTo(map);

    tileLayerRef.current = initialTileLayer;

    // Create LayerGroups for routes and depots
    routeLayerGroupRef.current = L.layerGroup().addTo(map);
    depotsLayerGroupRef.current = L.layerGroup().addTo(map);

    map.on('zoomend', () => {
      setCurrentZoom(map.getZoom());
    });

    map.on('moveend', () => {
      const c = map.getCenter();
      setMapCenter({ lat: c.lat, lng: c.lng });
    });

    mapInstanceRef.current = map;

    // Trigger map invalidation once DOM size stabilizes
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(mapContainerRef.current);

    return () => {
      clearTimeout(timer);
      resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // 2. Handle Base Tile Layer Switch (Standard OSM, Satellite, Dark)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const config = TILE_LAYERS[activeLayer];
    const newTileLayer = L.tileLayer(config.url, {
      maxZoom: config.maxZoom,
      attribution: config.attribution,
      subdomains: config.subdomains || 'abc'
    }).addTo(map);

    tileLayerRef.current = newTileLayer;
  }, [activeLayer]);

  // 3. Render Route Polylines & Waypoint Markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    const routeGroup = routeLayerGroupRef.current;
    if (!map || !routeGroup) return;

    routeGroup.clearLayers();
    waypointMarkersRef.current = [];

    if (!hasTelemetry || waypoints.length === 0) {
      // If no telemetry, center map to Northern Italy / regional depots
      if (showDepots && DEPOT_LOCATIONS.length > 0) {
        const depotBounds = L.latLngBounds(DEPOT_LOCATIONS.map(d => [d.lat, d.lng]));
        map.fitBounds(depotBounds, { padding: [50, 50], maxZoom: 10 });
      } else {
        map.setView([44.6471, 10.9252], 12);
      }
      return;
    }

    const latLngs: L.LatLngExpression[] = waypoints.map(w => [w.lat, w.lng]);

    // A. Render Route Polyline
    if (showTraffic && waypoints.length > 1) {
      // Traffic segments colored by velocity
      for (let i = 0; i < waypoints.length - 1; i++) {
        const p1 = waypoints[i];
        const p2 = waypoints[i + 1];
        const segmentColor = getVelocityColor(p2.speed_kmh ?? p1.speed_kmh, p2.event ?? p1.event);

        // Segment glow
        L.polyline([[p1.lat, p1.lng], [p2.lat, p2.lng]], {
          color: segmentColor,
          weight: 7,
          opacity: 0.35,
          lineCap: 'round',
          lineJoin: 'round'
        }).addTo(routeGroup);

        // Segment core
        L.polyline([[p1.lat, p1.lng], [p2.lat, p2.lng]], {
          color: segmentColor,
          weight: 4,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round'
        }).addTo(routeGroup);
      }
    } else if (waypoints.length > 1) {
      // Standard LogiControl blue route polyline with subtle casing
      L.polyline(latLngs, {
        color: '#1e40af',
        weight: 7,
        opacity: 0.3,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(routeGroup);

      L.polyline(latLngs, {
        color: '#2563eb',
        weight: 4,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(routeGroup);
    }

    // B. Render Markers for Waypoints
    waypoints.forEach((wp, idx) => {
      const isStart = idx === 0;
      const isEnd = idx === waypoints.length - 1;
      const isSelected = selectedWaypointIdx === idx;

      let iconHtml = '';
      let iconSize: [number, number] = [20, 20];
      let iconAnchor: [number, number] = [10, 10];

      if (isStart) {
        // Departure / Origin Marker
        iconSize = [32, 32];
        iconAnchor = [16, 32];
        iconHtml = `
          <div class="relative flex flex-col items-center group cursor-pointer">
            <div class="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg ${isSelected ? 'ring-4 ring-amber-400' : 'ring-4 ring-emerald-400/40'} border-2 border-white transition-transform hover:scale-110">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
            </div>
            <span class="mt-0.5 text-[9px] font-bold font-mono px-1.5 py-0.2 rounded ${isSelected ? 'bg-amber-500' : 'bg-emerald-700'} text-white shadow whitespace-nowrap uppercase tracking-wider">${isSelected ? 'SELECTED · ' : ''}START #1</span>
          </div>
        `;
      } else if (isEnd) {
        // Latest / Current Waypoint Marker with pulsing beacon
        iconSize = [36, 36];
        iconAnchor = [18, 36];
        iconHtml = `
          <div class="relative flex flex-col items-center group cursor-pointer">
            <div class="relative flex items-center justify-center">
              <div class="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xl ${isSelected ? 'ring-4 ring-amber-400' : 'ring-4 ring-blue-400/50'} border-2 border-white z-10 transition-transform hover:scale-110">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"></polygon></svg>
              </div>
              <div class="absolute w-12 h-12 rounded-full bg-blue-400 animate-ping opacity-40 z-0"></div>
            </div>
            <span class="mt-0.5 text-[9px] font-bold font-mono px-1.5 py-0.2 rounded ${isSelected ? 'bg-amber-500' : 'bg-blue-700'} text-white shadow whitespace-nowrap uppercase tracking-wider">${isSelected ? 'SELECTED · ' : ''}LATEST #${idx + 1}</span>
          </div>
        `;
      } else {
        // Intermediate Waypoint: small circle marker
        const isDenseRoute = waypoints.length > 50;
        const nodeColor = showTraffic ? getVelocityColor(wp.speed_kmh, wp.event) : '#3b82f6';

        if (isDenseRoute && !isSelected) {
          // Render as compact dot for dense waypoint logs (e.g. 142 points)
          iconSize = [10, 10];
          iconAnchor = [5, 5];
          iconHtml = `
            <div class="w-2.5 h-2.5 rounded-full border border-white shadow-xs" style="background-color: ${nodeColor}"></div>
          `;
        } else {
          iconSize = [20, 20];
          iconAnchor = [10, 10];
          iconHtml = `
            <div class="w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-mono font-bold text-white shadow-sm border-1.5 border-white ${
              isSelected ? 'ring-3 ring-amber-400 scale-125 bg-amber-500' : ''
            }" style="background-color: ${isSelected ? '#f59e0b' : nodeColor}">
              ${idx + 1}
            </div>
          `;
        }
      }

      const customIcon = L.divIcon({
        html: iconHtml,
        className: 'custom-waypoint-icon',
        iconSize,
        iconAnchor
      });

      const marker = L.marker([wp.lat, wp.lng], { icon: customIcon }).addTo(routeGroup);

      // Interactive Popup
      const dateStr = wp.timestamp ? new Date(wp.timestamp).toLocaleString() : 'Timestamp not recorded';
      const eventLabel = wp.event ? wp.event.replace(/_/g, ' ').toUpperCase() : 'TELEMETRY PING';
      const speedStr = wp.speed_kmh !== undefined ? `${wp.speed_kmh} km/h` : 'Recorded';

      const popupHtml = `
        <div class="p-3 font-sans text-xs text-slate-800 space-y-1.5 min-w-[210px]">
          <div class="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <span class="font-bold text-slate-900 flex items-center gap-1">
              <span class="w-2 h-2 rounded-full ${isStart ? 'bg-emerald-500' : isEnd ? 'bg-blue-500' : 'bg-slate-400'}"></span>
              Waypoint #${idx + 1} ${isSelected ? '(Selected)' : isStart ? '(Origin)' : isEnd ? '(Latest)' : ''}
            </span>
            <span class="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
              ${eventLabel}
            </span>
          </div>
          <div class="text-[11px] font-medium text-slate-700 pt-0.5">
            ${wp.address || 'Street Checkpoint / Courier Telemetry'}
          </div>
          <div class="grid grid-cols-2 gap-2 text-[10px] font-mono bg-slate-50 p-2 rounded border border-slate-100">
            <div>
              <span class="text-slate-400 block text-[9px] uppercase">Latitude</span>
              <span class="font-semibold text-slate-900">${wp.lat.toFixed(5)}</span>
            </div>
            <div>
              <span class="text-slate-400 block text-[9px] uppercase">Longitude</span>
              <span class="font-semibold text-slate-900">${wp.lng.toFixed(5)}</span>
            </div>
            <div>
              <span class="text-slate-400 block text-[9px] uppercase">Velocity</span>
              <span class="font-semibold text-slate-900">${speedStr}</span>
            </div>
            <div>
              <span class="text-slate-400 block text-[9px] uppercase">Order Ref</span>
              <span class="font-semibold text-blue-600">${orderId}</span>
            </div>
          </div>
          <div class="text-[10px] text-slate-400 flex items-center gap-1 pt-0.5 font-mono">
            <span>Logged: ${dateStr}</span>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml, {
        offset: [0, -10],
        closeButton: true
      });

      marker.on('click', () => {
        if (onSelectWaypoint) onSelectWaypoint(idx);
      });

      waypointMarkersRef.current.push(marker);
    });

    // Auto-fit on initial route/data changes, but preserve the user's map view
    // when selection changes and the marker layer is refreshed.
    if (selectedWaypointIdx === null) {
      const bounds = L.latLngBounds(latLngs);
      map.fitBounds(bounds, {
        padding: [45, 45],
        maxZoom: 16
      });
    }
  }, [waypoints, hasTelemetry, showTraffic, orderId, selectedWaypointIdx]);

  // 4. Render Logistics Hub / Depot Markers Layer
  useEffect(() => {
    const map = mapInstanceRef.current;
    const depotsGroup = depotsLayerGroupRef.current;
    if (!map || !depotsGroup) return;

    depotsGroup.clearLayers();

    if (!showDepots) return;

    DEPOT_LOCATIONS.forEach(depot => {
      const depotHtml = `
        <div class="relative group cursor-pointer flex flex-col items-center">
          <div class="w-6 h-6 rounded bg-indigo-600 text-white flex items-center justify-center shadow-md rotate-45 border-2 border-white transition-transform hover:scale-110">
            <svg class="-rotate-45" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect><line x1="9" y1="22" x2="9" y2="22.01"></line><line x1="15" y1="22" x2="15" y2="22.01"></line><line x1="9" y1="18" x2="9" y2="18.01"></line><line x1="15" y1="18" x2="15" y2="18.01"></line><line x1="9" y1="14" x2="9" y2="14.01"></line><line x1="15" y1="14" x2="15" y2="14.01"></line></svg>
          </div>
          <span class="mt-1 text-[8px] font-bold font-sans px-1.5 py-0.2 rounded bg-indigo-900 text-indigo-100 shadow whitespace-nowrap uppercase tracking-wider">
            ${depot.city.toUpperCase()}
          </span>
        </div>
      `;

      const depotIcon = L.divIcon({
        html: depotHtml,
        className: 'custom-depot-icon',
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      const marker = L.marker([depot.lat, depot.lng], { icon: depotIcon }).addTo(depotsGroup);

      const depotPopupHtml = `
        <div class="p-3 font-sans text-xs text-slate-800 space-y-1.5 min-w-[200px]">
          <div class="flex items-center gap-1.5 text-indigo-600 font-bold border-b border-slate-100 pb-1">
            <span>${depot.name}</span>
          </div>
          <div class="text-[11px] text-slate-600">${depot.address}</div>
          <div class="text-[10px] font-mono text-slate-500 pt-1 flex justify-between border-t border-slate-100">
            <span>Fleet Capacity: <strong>${depot.capacityBikes} bikes</strong></span>
            <span>${depot.lat.toFixed(4)}, ${depot.lng.toFixed(4)}</span>
          </div>
        </div>
      `;

      marker.bindPopup(depotPopupHtml);
    });
  }, [showDepots]);

  // 5. Pan & highlight when a waypoint is selected from the history table
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || selectedWaypointIdx === null || !waypoints[selectedWaypointIdx]) return;

    const wp = waypoints[selectedWaypointIdx];
    map.panTo([wp.lat, wp.lng], { animate: true, duration: 0.5 });

    const marker = waypointMarkersRef.current[selectedWaypointIdx];
    if (marker) {
      marker.openPopup();
    }
  }, [selectedWaypointIdx, waypoints]);

  // Map Control Actions
  const handleZoomIn = useCallback(() => {
    mapInstanceRef.current?.zoomIn();
  }, []);

  const handleZoomOut = useCallback(() => {
    mapInstanceRef.current?.zoomOut();
  }, []);

  const handleFitRoute = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (hasTelemetry && waypoints.length > 0) {
      const bounds = L.latLngBounds(waypoints.map(w => [w.lat, w.lng]));
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 16 });
    } else if (showDepots && DEPOT_LOCATIONS.length > 0) {
      const depotBounds = L.latLngBounds(DEPOT_LOCATIONS.map(d => [d.lat, d.lng]));
      map.fitBounds(depotBounds, { padding: [50, 50], maxZoom: 10 });
    } else {
      map.setView([44.6471, 10.9252], 13);
    }
  }, [hasTelemetry, waypoints, showDepots]);

  return (
    <div className={`relative w-full rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-slate-900 ${className}`}>
      
      {/* 1. TOP TOOLBAR: LAYER SWITCHER & OVERLAY CONTROLS */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        
        {/* Layer Switcher: Standard, Satellite, Dark */}
        <div className="flex items-center gap-1 bg-white/95 backdrop-blur-md p-1 rounded-xl shadow-md border border-slate-200/80 pointer-events-auto">
          <button
            onClick={() => setActiveLayer('standard')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeLayer === 'standard'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
            title="OpenStreetMap Standard Street Layer"
          >
            Standard
          </button>
          <button
            onClick={() => setActiveLayer('satellite')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeLayer === 'satellite'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
            title="Esri World Imagery Satellite Photography Layer"
          >
            Satellite
          </button>
          <button
            onClick={() => setActiveLayer('dark')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeLayer === 'dark'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
            title="CartoDB Dark Matter Night Cartography"
          >
            Dark Map
          </button>
        </div>

        {/* Feature Toggles: Depots & Traffic */}
        <div className="flex items-center gap-1.5 bg-white/95 backdrop-blur-md p-1 rounded-xl shadow-md border border-slate-200/80 pointer-events-auto">
          {onToggleDepots && (
            <button
              onClick={onToggleDepots}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer border ${
                showDepots
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200 font-semibold'
                  : 'text-slate-600 border-transparent hover:bg-slate-100'
              }`}
              title="Show or hide the 5 logistics network depots"
            >
              <Building2 className="w-3.5 h-3.5 text-indigo-600" />
              <span>Depots</span>
              <span className={`w-1.5 h-1.5 rounded-full ${showDepots ? 'bg-indigo-600' : 'bg-slate-400'}`} />
            </button>
          )}

          {onToggleTraffic && (
            <button
              onClick={onToggleTraffic}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer border ${
                showTraffic
                  ? 'bg-amber-50 text-amber-700 border-amber-200 font-semibold'
                  : 'text-slate-600 border-transparent hover:bg-slate-100'
              }`}
              title="Toggle recorded courier speed and flow velocity overlay"
            >
              <Activity className="w-3.5 h-3.5 text-amber-600" />
              <span>Traffic</span>
              <span className={`w-1.5 h-1.5 rounded-full ${showTraffic ? 'bg-amber-500' : 'bg-slate-400'}`} />
            </button>
          )}

          <button
            onClick={handleFitRoute}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors"
            title="Fit view to route bounds"
          >
            <Maximize2 className="w-3.5 h-3.5 text-slate-600" />
            <span className="hidden sm:inline">Fit Route</span>
          </button>
        </div>
      </div>

      {/* 2. LEAFLET MAP CANVAS CONTAINER */}
      <div
        ref={mapContainerRef}
        className="w-full h-[460px] sm:h-[500px] lg:h-[540px] z-0 focus:outline-none"
        style={{ minHeight: '440px' }}
      />

      {/* 3. FLOATING MAP NAVIGATION CONTROLS (Right Side) */}
      <div className="absolute bottom-6 right-4 z-20 flex flex-col gap-1.5 shadow-md rounded-xl overflow-hidden bg-white/95 backdrop-blur-md border border-slate-200/80 p-1">
        <button
          onClick={handleZoomIn}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100 active:bg-slate-200 cursor-pointer transition-colors"
          title="Zoom in"
          aria-label="Zoom in"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <div className="h-px bg-slate-200 mx-1" />
        <button
          onClick={handleZoomOut}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100 active:bg-slate-200 cursor-pointer transition-colors"
          title="Zoom out"
          aria-label="Zoom out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
      </div>

      {/* 4. DATA PROVENANCE & COORDINATE OVERLAY (Bottom Left) */}
      <div className="absolute bottom-4 left-4 z-20 max-w-sm pointer-events-none">
        <div className="bg-slate-900/90 backdrop-blur-md border border-slate-700/70 rounded-xl p-2.5 shadow-lg text-slate-200 text-xs space-y-1 pointer-events-auto">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-bold text-[11px] text-white uppercase tracking-wider">
              {hasTelemetry ? 'Recorded Historical GPS Data' : 'Logistics Geographical View'}
            </span>
            <span className="text-[10px] font-mono text-blue-400 bg-slate-800 px-1.5 py-0.2 rounded border border-slate-700">
              {orderId}
            </span>
          </div>

          {hasTelemetry && waypoints.length > 0 ? (
            <div className="text-[11px] text-slate-400 font-mono flex items-center gap-3 pt-0.5">
              <span>{waypoints.length} Total Waypoints</span>
              <span>•</span>
              <span>
                Latest: {waypoints[waypoints.length - 1].lat.toFixed(4)}, {waypoints[waypoints.length - 1].lng.toFixed(4)}
              </span>
            </div>
          ) : (
            <div className="text-[11px] text-slate-400 pt-0.5">
              No GPS telemetry stream stored for this order in monitors_logistics.
            </div>
          )}
        </div>
      </div>

      {/* 5. EMPTY STATE OVERLAY (When order has NO telemetry stream) */}
      {!hasTelemetry && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/40 backdrop-blur-[2px] p-4 pointer-events-none">
          <div className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl p-6 max-w-md text-center shadow-2xl space-y-3 pointer-events-auto">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <Compass className="w-6 h-6 text-slate-500" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                No GPS Telemetry Recorded
              </h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Shipment <span className="font-mono font-bold text-slate-800">{orderId}</span> is confirmed in <span className="font-mono text-slate-700 font-medium">orders_logistics</span>, but no location waypoints exist in <span className="font-mono text-slate-700 font-medium">monitors_logistics</span>.
              </p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl text-[11px] text-slate-600 text-left space-y-1 font-mono">
              <div className="flex justify-between">
                <span>Database Order ID:</span>
                <span className="font-bold text-slate-800">{orderId}</span>
              </div>
              <div className="flex justify-between">
                <span>GPS Route Status:</span>
                <span className="text-amber-700 font-semibold">Unrecorded / Pending Dispatch</span>
              </div>
              <div className="flex justify-between">
                <span>Simulated Coordinates:</span>
                <span className="text-slate-500 italic">Strictly Not Fabricated</span>
              </div>
            </div>
            <p className="text-[10px] text-slate-400">
              The real map displays the Emilia-Romagna / Northern Italy service area and active depot hubs.
            </p>
          </div>
        </div>
      )}

      {/* 6. TRAFFIC FLOW LEGEND (When Traffic overlay is active) */}
      {showTraffic && hasTelemetry && (
        <div className="absolute top-16 right-4 z-20 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-xl p-3 text-xs text-slate-200 shadow-xl space-y-1.5 max-w-[210px]">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
            <Activity className="w-3.5 h-3.5" />
            <span>Velocity Flow Overlay</span>
          </div>
          <div className="space-y-1 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="w-3 h-1.5 rounded bg-emerald-500 shrink-0" />
              <span>&gt;15 km/h (Clear Flow)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-1.5 rounded bg-amber-500 shrink-0" />
              <span>8–15 km/h (Moderate)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-1.5 rounded bg-rose-500 shrink-0" />
              <span>&lt;8 km/h (Slowdown)</span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
