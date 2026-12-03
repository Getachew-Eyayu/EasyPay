import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Eye,
  CreditCard,
  Building2,
  X,
} from 'lucide-react';
import { SUPPORTED_PROVIDERS } from '@easypay/shared';

export const TransactionsPage: React.FC = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTx, setSelectedTx] = useState<any | null>(null);
  const [providerFilter, setProviderFilter] = useState('');
  const [search, setSearch] = useState('');

  const fetchTransactions = async () => {
    try {
      setIsLoading(true);
      const params: any = {};
      if (providerFilter) params.provider = providerFilter;
      if (search) params.search = search;
      const res: any = await api.analytics.getTransactions(params);
      setTransactions(res.data || res || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [providerFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTransactions();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Verified Transactions</h1>
        <p className="text-sm text-gray-500 mt-1">
          Complete ledger of verified transactions independently queried against Ethiopian bank endpoints.
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-sm flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-gray-400 mr-1 flex items-center">
            <Filter className="w-3.5 h-3.5 mr-1" /> Provider:
          </span>
          <button
            onClick={() => setProviderFilter('')}
            className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
              providerFilter === ''
                ? 'bg-[#5547E8] text-white shadow-sm'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            All Banks
          </button>
          {SUPPORTED_PROVIDERS.slice(0, 6).map((p) => (
            <button
              key={p.code}
              onClick={() => setProviderFilter(p.code)}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                providerFilter === p.code
                  ? 'bg-[#5547E8] text-white shadow-sm'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {p.code}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="relative min-w-[240px]">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, account..."
            className="w-full text-xs rounded-lg border border-gray-200 pl-8 pr-3 py-2 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
          />
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
        </form>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 text-gray-500 font-semibold border-b border-gray-200">
              <tr>
                <th className="px-6 py-3.5">Reference Number</th>
                <th className="px-6 py-3.5">Provider</th>
                <th className="px-6 py-3.5">Amount</th>
                <th className="px-6 py-3.5">Receiving Account</th>
                <th className="px-6 py-3.5">Payer / Remitter</th>
                <th className="px-6 py-3.5">Transaction Date</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-gray-400">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#5547E8] mx-auto"></div>
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-gray-400">
                    No verified transactions found matching criteria.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-gray-50/50">
                    <td className="px-6 py-4 font-mono font-bold text-gray-900">
                      {tx.transactionReference}
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-[10px] font-bold text-[#5547E8] bg-[#5547E8]/10 px-2 py-0.5 rounded">
                        {tx.providerCode}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-bold text-gray-900">
                      {Number(tx.amount).toLocaleString()} {tx.currency}
                    </td>
                    <td className="px-6 py-4 font-mono text-gray-600">
                      {tx.receiverAccount || 'N/A'}
                    </td>
                    <td className="px-6 py-4 text-gray-600">{tx.senderName || 'Anonymous Payer'}</td>
                    <td className="px-6 py-4 text-gray-400">
                      {tx.transactionDate
                        ? new Date(tx.transactionDate).toLocaleString()
                        : new Date(tx.createdAt).toLocaleString()}
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                        {tx.transactionStatus || 'COMPLETED'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => setSelectedTx(tx)}
                        className="text-xs font-semibold text-[#5547E8] hover:text-[#4335cf] inline-flex items-center"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Details Drawer / Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <h3 className="text-base font-bold text-gray-900">Transaction Details</h3>
              <button
                onClick={() => setSelectedTx(null)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-gray-50">
                <span className="text-gray-500">Transaction Reference:</span>
                <span className="font-mono font-bold text-gray-900">{selectedTx.transactionReference}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gray-50">
                <span className="text-gray-500">Bank / Provider:</span>
                <span className="font-bold text-[#5547E8]">{selectedTx.providerCode}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gray-50">
                <span className="text-gray-500">Amount & Currency:</span>
                <span className="font-bold text-gray-900">
                  {selectedTx.amount} {selectedTx.currency}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gray-50">
                <span className="text-gray-500">Credited Receiving Account:</span>
                <span className="font-mono text-gray-900">{selectedTx.receiverAccount || 'N/A'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gray-50">
                <span className="text-gray-500">Receiver Name:</span>
                <span className="text-gray-900">{selectedTx.receiverName || 'N/A'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gray-50">
                <span className="text-gray-500">Payer / Remitter:</span>
                <span className="text-gray-900">{selectedTx.senderName || 'Anonymous'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gray-50">
                <span className="text-gray-500">Transaction Uniqueness:</span>
                <span className="font-semibold text-emerald-700">Enforced (Deduplicated)</span>
              </div>

              {selectedTx.rawResponse && (
                <div className="mt-4 pt-3 border-t border-gray-100">
                  <span className="font-semibold text-gray-700 block mb-1">Raw Bank Response Payload:</span>
                  <pre className="p-3 bg-gray-50 border border-gray-200 rounded-lg text-[11px] font-mono text-gray-700 overflow-x-auto max-h-40">
                    {selectedTx.rawResponse}
                  </pre>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setSelectedTx(null)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
