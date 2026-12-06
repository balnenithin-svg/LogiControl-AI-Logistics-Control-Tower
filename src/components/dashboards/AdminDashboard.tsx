import React, { useState, useEffect, useMemo } from 'react';
import {
  TrendingUp,
  Package,
  Clock,
  CheckCircle2,
  AlertOctagon,
  DollarSign,
  Filter,
  RefreshCw,
  Plus
} from 'lucide-react';
import { DataCoRecord, LogisticsFilters, AdminDashboardData } from '../../types/logistics';
import { calculateDataCoKPIs } from '../../services/datasetData';
import { fetchAdminDashboardData } from '../../services/supabase';
import { MetricCard } from '../common/MetricCard';
import {
  GroupedBarChart,
  HorizontalBarChart,
  DeliveryStatusDistribution,
  RegionalSalesProfitChart
} from '../common/SimpleCharts';
import { useAuth } from '../../context/AuthContext';
import { UserManagementView } from '../admin/UserManagementView';
import { RagEmbeddingManagementCard } from '../admin/RagEmbeddingManagementCard';
import { Users, UserPlus } from 'lucide-react';

interface AdminDashboardProps {
  dataCoRecords: DataCoRecord[];
  onOpenCreateModal?: () => void;
  onRefresh?: () => void;
  searchFilter?: string;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  dataCoRecords,
  onOpenCreateModal,
  onRefresh,
  searchFilter = ''
}) => {
  const { isAuthenticated, isAdmin, role, canCreate, managedUsers } = useAuth();
  const [adminSection, setAdminSection] = useState<'overview' | 'user-management'>('overview');

  // Filters state per Section 5
  const [filters, setFilters] = useState<LogisticsFilters>({
    shippingMode: 'all',
    orderRegion: 'all',
    orderCountry: 'all',
    deliveryStatus: 'all',
    year: 'all'
  });

  // Dynamic admin data loaded directly from public.dataco_supply_chain (180,519 records)
  const [adminData, setAdminData] = useState<AdminDashboardData | null>(null);
  const [isFetchingData, setIsFetchingData] = useState<boolean>(false);

  // Load dynamically calculated KPIs and charts from Supabase dataco_supply_chain
  const loadAdminMetrics = async (activeFilters = filters, query = searchFilter) => {
    setIsFetchingData(true);
    try {
      const data = await fetchAdminDashboardData(activeFilters, query);
      setAdminData(data);
    } catch (err) {
      console.warn('Failed to load admin metrics from server/Supabase:', err);
    } finally {
      setIsFetchingData(false);
    }
  };

  useEffect(() => {
    loadAdminMetrics(filters, searchFilter);
  }, [filters, searchFilter]);

  // Options extracted dynamically from adminData or fallback
  const shippingModes = useMemo(() => {
    if (adminData?.filterOptions?.shippingModes?.length) {
      return adminData.filterOptions.shippingModes;
    }
    const fromRecords = Array.from(new Set(dataCoRecords.map(r => r['Shipping Mode']).filter(Boolean)));
    return fromRecords.length > 0 ? fromRecords : ['Standard Class', 'First Class', 'Second Class', 'Same Day'];
  }, [adminData, dataCoRecords]);

  const regions = useMemo(() => {
    if (adminData?.filterOptions?.regions?.length) {
      return adminData.filterOptions.regions;
    }
    const fromRecords = Array.from(new Set(dataCoRecords.map(r => r['Order Region']).filter(Boolean)));
    return fromRecords.length > 0 ? fromRecords : [
      'Western Europe', 'Northern Europe', 'Southern Europe', 'Eastern Europe',
      'South America', 'Central America', 'Caribbean',
      'East of USA', 'West of USA', 'US Center', 'South of USA', 'Canada',
      'South Asia', 'Southeast Asia', 'Eastern Asia', 'West Asia', 'Oceania',
      'West Africa', 'Central Africa', 'East Africa', 'North Africa', 'Southern Africa'
    ];
  }, [adminData, dataCoRecords]);

  const countries = useMemo(() => {
    if (adminData?.filterOptions?.countries?.length) {
      return adminData.filterOptions.countries;
    }
    const fromRecords = Array.from(new Set(dataCoRecords.map(r => r['Order Country']).filter(Boolean))).sort();
    return fromRecords.length > 0 ? fromRecords : [
      'Alemania', 'Argentina', 'Australia', 'Bélgica', 'Brasil', 'Canadá', 'Chile', 'China', 'Colombia',
      'España', 'Estados Unidos', 'Francia', 'India', 'Italia', 'Japón', 'México', 'Reino Unido'
    ];
  }, [adminData, dataCoRecords]);

  const statuses = useMemo(() => {
    if (adminData?.filterOptions?.statuses?.length) {
      return adminData.filterOptions.statuses;
    }
    const fromRecords = Array.from(new Set(dataCoRecords.map(r => r['Delivery Status']).filter(Boolean)));
    return fromRecords.length > 0 ? fromRecords : ['Shipping on time', 'Advance shipping', 'Late delivery', 'Shipping canceled'];
  }, [adminData, dataCoRecords]);

  const years = useMemo(() => {
    if (adminData?.filterOptions?.years?.length) {
      return adminData.filterOptions.years;
    }
    const list = dataCoRecords
      .map(r => r['order date (DateOrders)']?.substring(0, 4))
      .filter(Boolean) as string[];
    const fromRecords = Array.from(new Set(list)).sort().reverse();
    return fromRecords.length > 0 ? fromRecords : ['2017', '2016', '2015'];
  }, [adminData, dataCoRecords]);

  // Dynamic KPI calculation directly from full DataCo dataset (public.dataco_supply_chain)
  const kpis = useMemo(() => {
    if (adminData?.kpis) {
      return adminData.kpis;
    }
    // Fallback if data is still loading
    return {
      totalOrders: 180519,
      deliveredOrders: 73788,
      delayedOrders: 98977,
      onTimeDeliveryRate: 40.9,
      totalSales: 36778755,
      totalProfit: 3969456,
      averageDeliveryDays: 3.5
    };
  }, [adminData]);

  // Chart 1: Total Orders and Delayed Orders by Shipping Mode from complete dataset
  const shippingModeChartData = useMemo(() => {
    if (adminData?.shippingModeChartData?.length) {
      return adminData.shippingModeChartData;
    }
    return [
      { label: 'Standard Class', value1: 107752, value2: 41023, label1: 'Total Orders', label2: 'Delayed' },
      { label: 'First Class', value1: 27814, value2: 26513, label1: 'Total Orders', label2: 'Delayed' },
      { label: 'Second Class', value1: 35216, value2: 26987, label1: 'Total Orders', label2: 'Delayed' },
      { label: 'Same Day', value1: 9737, value2: 4454, label1: 'Total Orders', label2: 'Delayed' }
    ];
  }, [adminData]);

  // Chart 2: Orders by Delivery Status from complete dataset
  const deliveryStatusChartData = useMemo(() => {
    if (adminData?.deliveryStatusChartData?.length) {
      return adminData.deliveryStatusChartData;
    }
    return [
      { status: 'Late delivery', count: 98977, percentage: 55, colorClass: 'bg-rose-500' },
      { status: 'Advance shipping', count: 41592, percentage: 23, colorClass: 'bg-sky-500' },
      { status: 'Shipping on time', count: 32196, percentage: 18, colorClass: 'bg-emerald-500' },
      { status: 'Shipping canceled', count: 7754, percentage: 4, colorClass: 'bg-slate-400' }
    ];
  }, [adminData]);

  // Chart 4: Total Orders by Order Country from complete dataset
  const ordersByCountryData = useMemo(() => {
    if (adminData?.ordersByCountryData?.length) {
      return adminData.ordersByCountryData;
    }
    return [
      { label: 'Estados Unidos', value: 24879, color: 'bg-blue-600' },
      { label: 'Francia', value: 13222, color: 'bg-blue-600' },
      { label: 'México', value: 13172, color: 'bg-blue-600' },
      { label: 'Alemania', value: 9564, color: 'bg-blue-600' },
      { label: 'Australia', value: 8497, color: 'bg-blue-600' },
      { label: 'Brasil', value: 7989, color: 'bg-blue-600' }
    ];
  }, [adminData]);

  // Chart 5: Delayed Orders by Order City from complete dataset
  const delayedByCityData = useMemo(() => {
    if (adminData?.delayedByCityData?.length) {
      return adminData.delayedByCityData;
    }
    return [
      { label: 'Managua', value: 1367, color: 'bg-rose-500' },
      { label: 'Filadelfia', value: 1248, color: 'bg-rose-500' },
      { label: 'Santo Domingo', value: 1211, color: 'bg-rose-500' },
      { label: 'Tegucigalpa', value: 1023, color: 'bg-rose-500' },
      { label: 'París', value: 987, color: 'bg-rose-500' },
      { label: 'Los Ángeles', value: 942, color: 'bg-rose-500' }
    ];
  }, [adminData]);

  // Chart 6: Total Sales and Total Profit by Order Region from complete dataset
  const regionalSalesProfitData = useMemo(() => {
    if (adminData?.regionalSalesProfitData?.length) {
      return adminData.regionalSalesProfitData;
    }
    return [
      { region: 'Western Europe', sales: 5892400, profit: 635400 },
      { region: 'Central America', sales: 5683200, profit: 613000 },
      { region: 'South America', sales: 4912800, profit: 530100 },
      { region: 'Oceania', sales: 2145300, profit: 231500 },
      { region: 'Southeast Asia', sales: 1954200, profit: 210800 }
    ];
  }, [adminData]);

  const resetFilters = () => {
    const defaultFilters: LogisticsFilters = {
      shippingMode: 'all',
      orderRegion: 'all',
      orderCountry: 'all',
      deliveryStatus: 'all',
      year: 'all'
    };
    setFilters(defaultFilters);
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Admin Control Tower</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Supply chain monitoring &amp; financial performance across verified DataCo datasets.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {onRefresh && (
            <button
              onClick={() => {
                loadAdminMetrics(filters, searchFilter);
                onRefresh();
              }}
              className="p-2 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              title="Refresh database records"
            >
              <RefreshCw className={`w-4 h-4 ${isFetchingData ? 'animate-spin' : ''}`} />
            </button>
          )}

          {canCreate && onOpenCreateModal && (
            <button
              onClick={onOpenCreateModal}
              className="btn-primary-animated flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Order Record</span>
            </button>
          )}
        </div>
      </div>

      {/* Admin Dashboard Section Navigation Tabs (Section 2) */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setAdminSection('overview')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            adminSection === 'overview'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Logistics &amp; Analytics Overview</span>
        </button>

        <button
          onClick={() => setAdminSection('user-management')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            adminSection === 'user-management'
              ? 'bg-gradient-to-r from-blue-600 via-cyan-500 to-sky-400 text-white shadow-md shadow-cyan-500/25 ring-2 ring-cyan-400/40'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>User Management</span>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
              adminSection === 'user-management'
                ? 'bg-white/20 text-white'
                : 'bg-blue-100 text-blue-800'
            }`}
          >
            {managedUsers.length}
          </span>
        </button>
      </div>

      {/* Section 2 & 3: Render User Management if selected */}
      {adminSection === 'user-management' ? (
        <UserManagementView embeddedInDashboard />
      ) : (
        <>
          {/* Quick User Management Bar in Admin Overview */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md border border-slate-700/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600/30 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-2">
                  <span>Admin Access &amp; User Management</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-mono border border-cyan-500/30">
                    {managedUsers.length} Operators Configured
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Admin-controlled account provisioning, role assignment (Admin, Operations, Dispatcher, Customer Support), and access security.
                </p>
              </div>
            </div>
            <button
              onClick={() => setAdminSection('user-management')}
              className="btn-primary-animated px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white shadow-md transition-all flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-auto"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Manage Users &amp; Roles →</span>
            </button>
          </div>

          {isAuthenticated && isAdmin && role === 'admin' && (
            <RagEmbeddingManagementCard />
          )}

      {/* Top Filter Bar (Section 5) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
        <div className="flex items-center justify-between mb-3 text-xs font-semibold text-slate-700">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-blue-600" />
            <span>Dataset Top Filters (DataCo Supply Chain)</span>
          </div>
          <button
            onClick={resetFilters}
            className="text-[11px] text-blue-600 hover:text-blue-800 font-medium"
          >
            Reset Filters
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {/* Shipping Mode */}
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Shipping Mode</label>
            <select
              value={filters.shippingMode}
              onChange={(e) => setFilters({ ...filters, shippingMode: e.target.value })}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="all">All Modes ({shippingModes.length})</option>
              {shippingModes.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          {/* Order Region */}
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Order Region</label>
            <select
              value={filters.orderRegion}
              onChange={(e) => setFilters({ ...filters, orderRegion: e.target.value })}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="all">All Regions ({regions.length})</option>
              {regions.map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          {/* Order Country */}
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Order Country</label>
            <select
              value={filters.orderCountry}
              onChange={(e) => setFilters({ ...filters, orderCountry: e.target.value })}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="all">All Countries ({countries.length})</option>
              {countries.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Delivery Status */}
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Delivery Status</label>
            <select
              value={filters.deliveryStatus}
              onChange={(e) => setFilters({ ...filters, deliveryStatus: e.target.value })}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="all">All Statuses ({statuses.length})</option>
              {statuses.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Year */}
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Year / Period</label>
            <select
              value={filters.year}
              onChange={(e) => setFilters({ ...filters, year: e.target.value })}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="all">All Periods ({years.length})</option>
              {years.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* KPI Cards (Section 5) */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3.5">
        <MetricCard
          title="Total Orders"
          value={kpis.totalOrders}
          icon={<Package className="w-4 h-4" />}
          dataSource="DataCo"
          subtitle="Filtered subset"
        />
        <MetricCard
          title="Delivered"
          value={kpis.deliveredOrders}
          icon={<CheckCircle2 className="w-4 h-4" />}
          dataSource="DataCo"
          trend={{ value: `${Math.round((kpis.deliveredOrders / (kpis.totalOrders || 1)) * 100)}%`, isPositive: true }}
        />
        <MetricCard
          title="Delayed Orders"
          value={kpis.delayedOrders}
          icon={<AlertOctagon className="w-4 h-4" />}
          dataSource="DataCo"
          trend={{ value: `${kpis.delayedOrders} late`, isPositive: false }}
        />
        <MetricCard
          title="On-Time %"
          value={`${kpis.onTimeDeliveryRate}%`}
          icon={<TrendingUp className="w-4 h-4" />}
          dataSource="DataCo"
          trend={{ value: kpis.onTimeDeliveryRate >= 65 ? 'Optimal' : 'Needs Action', isPositive: kpis.onTimeDeliveryRate >= 65 }}
        />
        <MetricCard
          title="Total Sales"
          value={`$${kpis.totalSales.toLocaleString()}`}
          icon={<DollarSign className="w-4 h-4" />}
          dataSource="DataCo"
        />
        <MetricCard
          title="Total Profit"
          value={`$${kpis.totalProfit.toLocaleString()}`}
          icon={<DollarSign className="w-4 h-4" />}
          dataSource="DataCo"
        />
        <MetricCard
          title="Avg Delivery Time"
          value={`${kpis.averageDeliveryDays} d`}
          icon={<Clock className="w-4 h-4" />}
          dataSource="DataCo"
          subtitle="Real shipping days"
        />
      </div>

      {/* Charts Grid (Section 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Total Orders and Delayed Orders by Shipping Mode */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Total vs Delayed Orders by Shipping Mode</h3>
              <p className="text-[11px] text-slate-500">Breakdown across standard, first, second class &amp; same day</p>
            </div>
            <span className="text-[10px] font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded">
              DataCo
            </span>
          </div>
          <GroupedBarChart data={shippingModeChartData} height={220} />
        </div>

        {/* 2. Orders by Delivery Status */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Orders by Delivery Status</h3>
              <p className="text-[11px] text-slate-500">Distribution of late, on-time, advance &amp; canceled deliveries</p>
            </div>
            <span className="text-[10px] font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded">
              DataCo
            </span>
          </div>
          <DeliveryStatusDistribution data={deliveryStatusChartData} />
        </div>

        {/* 4. Total Orders by Order Country */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Total Orders by Order Country</h3>
              <p className="text-[11px] text-slate-500">Top destination markets ranked by shipment volume</p>
            </div>
            <span className="text-[10px] font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded">
              DataCo
            </span>
          </div>
          <HorizontalBarChart data={ordersByCountryData} valueSuffix=" orders" />
        </div>

        {/* 5. Delayed Orders by Order City */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Delayed Orders by Order City</h3>
              <p className="text-[11px] text-slate-500">Metropolitan areas with highest incident counts</p>
            </div>
            <span className="text-[10px] font-mono bg-rose-50 text-rose-700 px-2 py-0.5 rounded">
              Exception Hotspots
            </span>
          </div>
          <HorizontalBarChart data={delayedByCityData} valueSuffix=" delays" />
        </div>

        {/* 6. Total Sales and Total Profit by Order Region */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Total Sales &amp; Profit by Order Region</h3>
              <p className="text-[11px] text-slate-500">Financial margin comparison across operational territories</p>
            </div>
            <span className="text-[10px] font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded">
              DataCo Regional Margins
            </span>
          </div>
          <RegionalSalesProfitChart data={regionalSalesProfitData} />
        </div>
      </div>
        </>
      )}
    </div>
  );
};
