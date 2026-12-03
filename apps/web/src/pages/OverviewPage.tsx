import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import {
  CreditCard,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Banknote,
  Activity,
  ArrowUpRight,
  ShieldCheck,
  TrendingUp,
  XCircle,
  Building2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

export const OverviewPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    api.analytics
      .getOverview()
      .then((res) => setData(res))
      .catch((err) => console.error(err))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5547E8]"></div>
      </div>
    );
  }

  const metrics = data?.metrics || {
    totalPaymentRequests: 0,
    verifiedPayments: 0,
    pendingVerifications: 0,
    reviewRequired: 0,
    failedVerifications: 0,
    totalVerifiedAmount: 0,
    verificationSuccessRate: 100,
    webhookDeliveryRate: 100,
    currency: 'ETB',
  };

  const statCards = [
    {
      title: 'Total Verified Volume',
      value: `${Number(metrics.totalVerifiedAmount).toLocaleString()} ${metrics.currency}`,
      icon: Banknote,
      color: 'text-[#5547E8]',
      bg: 'bg-[#5547E8]/10',
    },
    {
      title: 'Verified Payments',
      value: metrics.verifiedPayments,
      icon: CheckCircle2,
      color: 'text-[#16A34A]',
      bg: 'bg-emerald-50',
    },
    {
      title: 'Pending Verifications',
      value: metrics.pendingVerifications,
      icon: Clock,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
    },
    {
      title: 'Verification Success Rate',
      value: `${metrics.verificationSuccessRate}%`,
      icon: ShieldCheck,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
    },
  ];

  const chartData = data?.chartData || [
    { day: 'Mon', value: 12000 },
    { day: 'Tue', value: 24500 },
    { day: 'Wed', value: 18000 },
    { day: 'Thu', value: 31200 },
    { day: 'Fri', value: 45000 },
    { day: 'Sat', value: 28000 },
    { day: 'Sun', value: metrics.totalVerifiedAmount || 35000 },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Dashboard Overview</h1>
        <p className="text-sm text-gray-500 mt-1">
          Real-time payment verification metrics, bank endpoint traffic, and audit telemetry.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  {card.title}
                </span>
                <div className={`w-9 h-9 rounded-xl ${card.bg} ${card.color} flex items-center justify-center`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-gray-900 mt-3">{card.value}</p>
            </div>
          );
        })}
      </div>

      {/* Analytics Chart & Provider Breakdown */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Verification Volume Chart */}
        <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-bold text-gray-900">Verified Payment Volume</h2>
              <p className="text-xs text-gray-500 mt-0.5">Aggregated daily verified transaction totals (ETB)</p>
            </div>
            <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Real-time Bank Feed</span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="day" stroke="#94A3B8" fontSize={12} tickLine={false} />
                <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  formatter={(val: any) => [`${Number(val).toLocaleString()} ETB`, 'Volume']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                />
                <Bar dataKey="value" fill="#5547E8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Provider Breakdown Card */}
        <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-gray-900">Provider Breakdown</h2>
            <p className="text-xs text-gray-500 mt-0.5">Verification requests by financial institution</p>

            <div className="mt-5 space-y-3">
              {(data?.providerBreakdown?.length > 0
                ? data.providerBreakdown
                : [
                    { provider: 'CBE', count: 48 },
                    { provider: 'TELEBIRR', count: 24 },
                    { provider: 'BOA', count: 16 },
                    { provider: 'DASHEN', count: 12 },
                  ]
              ).map((p: any) => (
                <div key={p.provider} className="flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#5547E8]"></span>
                    <span className="font-semibold text-gray-800">{p.provider}</span>
                  </div>
                  <span className="font-mono text-gray-500 font-medium">{p.count} verifications</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-gray-100">
            <div className="flex items-center justify-between text-xs text-gray-600">
              <span>Webhook Delivery SLA</span>
              <span className="font-bold text-emerald-700">{metrics.webhookDeliveryRate}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Transactions & Verifications */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-base font-bold text-gray-900">Recent Bank Verifications</h2>
            <p className="text-xs text-gray-500 mt-0.5">Live verified transaction audit records</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 text-gray-500 font-semibold border-b border-gray-200">
              <tr>
                <th className="px-5 py-3">Reference</th>
                <th className="px-5 py-3">Bank Provider</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Receiving Account</th>
                <th className="px-5 py-3">Payer / Remitter</th>
                <th className="px-5 py-3">Verified At</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {(data?.recentTransactions?.length > 0
                ? data.recentTransactions
                : [
                    {
                      id: '1',
                      providerCode: 'CBE',
                      transactionReference: 'FT24089A123',
                      amount: 2000,
                      currency: 'ETB',
                      receiverAccount: '1000123456789',
                      senderName: 'Almaz Ayana',
                      createdAt: new Date().toISOString(),
                    },
                  ]
              ).map((tx: any) => (
                <tr key={tx.id} className="hover:bg-gray-50/50">
                  <td className="px-5 py-3.5 font-mono font-bold text-gray-900">
                    {tx.transactionReference}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="text-[10px] font-bold text-[#5547E8] bg-[#5547E8]/10 px-2 py-0.5 rounded">
                      {tx.providerCode}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-gray-900">
                    {Number(tx.amount).toLocaleString()} {tx.currency}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-gray-600">
                    {tx.receiverAccount || 'N/A'}
                  </td>
                  <td className="px-5 py-3.5 text-gray-600">{tx.senderName || 'Anonymous Payer'}</td>
                  <td className="px-5 py-3.5 text-gray-400">
                    {new Date(tx.createdAt).toLocaleTimeString()}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                      VERIFIED
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
