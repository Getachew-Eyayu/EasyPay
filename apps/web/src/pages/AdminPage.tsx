import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
  ShieldAlert,
  Building2,
  Users,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Activity,
  History,
  Search,
} from 'lucide-react';

export const AdminPage: React.FC = () => {
  const [merchants, setMerchants] = useState<any[]>([]);
  const [overview, setOverview] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'merchants' | 'providers' | 'audit'>('merchants');
  const [actionLoading, setActionLoading] = useState(false);

  const loadAdminData = async () => {
    try {
      setLoading(true);
      const [merchRes, ovRes, logsRes] = await Promise.all([
        api.admin.listMerchants(),
        api.admin.getOverview(),
        api.admin.getAuditLogs({ limit: 30 }),
      ]);
      setMerchants(merchRes);
      setOverview(ovRes);
      setAuditLogs(logsRes?.data || logsRes || []);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleToggleMerchantStatus = async (merchantId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    if (!confirm(`Are you sure you want to change merchant status to ${newStatus}?`)) return;

    try {
      setActionLoading(true);
      await api.admin.updateMerchantStatus(merchantId, newStatus);
      loadAdminData();
    } catch (err: any) {
      alert(`Error updating merchant: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="inline-flex items-center space-x-2 bg-red-100 text-red-800 text-xs font-semibold px-2.5 py-1 rounded-full mb-2">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Platform Administration</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">System Oversight & Governance</h1>
        <p className="text-sm text-gray-500 mt-1">
          Monitor all onboarded organizations, provider endpoints, and platform audit logs.
        </p>
      </div>

      {/* Metrics Row */}
      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
            <span className="text-xs text-gray-500 font-semibold uppercase">Total Merchants</span>
            <p className="text-2xl font-extrabold text-gray-900 mt-1">{overview.totalMerchants}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
            <span className="text-xs text-gray-500 font-semibold uppercase">Total Verifications</span>
            <p className="text-2xl font-extrabold text-[#5547E8] mt-1">{overview.totalVerifications}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
            <span className="text-xs text-gray-500 font-semibold uppercase">Verified Volume</span>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">
              {Number(overview.platformVerifiedVolume).toLocaleString()} ETB
            </p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
            <span className="text-xs text-gray-500 font-semibold uppercase">Success Rate</span>
            <p className="text-2xl font-extrabold text-gray-900 mt-1">
              {overview.totalVerifications > 0
                ? Math.round((overview.verifiedVerifications / overview.totalVerifications) * 100)
                : 100}
              %
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-gray-200 space-x-6 text-sm font-semibold">
        <button
          onClick={() => setActiveTab('merchants')}
          className={`pb-3 border-b-2 transition-colors ${
            activeTab === 'merchants'
              ? 'border-[#5547E8] text-[#5547E8]'
              : 'border-transparent text-gray-500 hover:text-gray-900'
          }`}
        >
          Registered Merchants ({merchants.length})
        </button>
        <button
          onClick={() => setActiveTab('providers')}
          className={`pb-3 border-b-2 transition-colors ${
            activeTab === 'providers'
              ? 'border-[#5547E8] text-[#5547E8]'
              : 'border-transparent text-gray-500 hover:text-gray-900'
          }`}
        >
          Provider Availability ({overview?.providers?.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`pb-3 border-b-2 transition-colors ${
            activeTab === 'audit'
              ? 'border-[#5547E8] text-[#5547E8]'
              : 'border-transparent text-gray-500 hover:text-gray-900'
          }`}
        >
          Platform Audit Logs
        </button>
      </div>

      {/* Merchants Tab */}
      {activeTab === 'merchants' && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/80 text-gray-500 font-semibold border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3.5">Organization</th>
                  <th className="px-6 py-3.5">Email & Phone</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Payment Requests</th>
                  <th className="px-6 py-3.5">Verifications</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700">
                {merchants.map((m) => (
                  <tr key={m.id} className="hover:bg-gray-50/50">
                    <td className="px-6 py-4 font-bold text-gray-900">{m.organizationName}</td>
                    <td className="px-6 py-4">
                      <div>{m.businessEmail}</div>
                      <div className="text-gray-400 font-mono mt-0.5">{m.businessPhone}</div>
                    </td>
                    <td className="px-6 py-4">{m.businessCategory}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          m.accountStatus === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {m.accountStatus}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-semibold">{m._count?.paymentRequests || 0}</td>
                    <td className="px-6 py-4 font-semibold">{m._count?.verifications || 0}</td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleToggleMerchantStatus(m.id, m.accountStatus)}
                        disabled={actionLoading}
                        className={`text-xs font-semibold px-3 py-1 rounded-lg border transition-colors ${
                          m.accountStatus === 'ACTIVE'
                            ? 'text-red-600 border-red-200 hover:bg-red-50'
                            : 'text-emerald-600 border-emerald-200 hover:bg-emerald-50'
                        }`}
                      >
                        {m.accountStatus === 'ACTIVE' ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Providers Tab */}
      {activeTab === 'providers' && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {overview?.providers?.map((prov: any) => (
              <div key={prov.code} className="p-4 rounded-xl border border-gray-200 bg-gray-50/60">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-gray-900">{prov.displayName}</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      prov.isConfigured
                        ? prov.isGeoRestricted
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {prov.isConfigured
                      ? prov.isGeoRestricted
                        ? 'GEO RESTRICTED'
                        : 'ONLINE'
                      : 'NOT CONFIGURED'}
                  </span>
                </div>
                <div className="mt-2 text-xs text-gray-500 font-mono truncate">
                  {prov.defaultEndpoint || 'No public endpoint configured'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Audit Logs Tab */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3.5">Action</th>
                  <th className="px-6 py-3.5">Resource</th>
                  <th className="px-6 py-3.5">User / Initiator</th>
                  <th className="px-6 py-3.5">Details</th>
                  <th className="px-6 py-3.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700 font-mono">
                {auditLogs.map((log: any) => (
                  <tr key={log.id} className="hover:bg-gray-50/50">
                    <td className="px-6 py-3 font-semibold text-gray-900">{log.action}</td>
                    <td className="px-6 py-3 text-gray-600">{log.resourceType}</td>
                    <td className="px-6 py-3">{log.user?.email || 'System'}</td>
                    <td className="px-6 py-3 text-gray-500 truncate max-w-xs">{log.details || '-'}</td>
                    <td className="px-6 py-3 text-gray-400">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
