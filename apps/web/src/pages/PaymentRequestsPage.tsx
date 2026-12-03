import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import {
  Plus,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Zap,
} from 'lucide-react';

export const PaymentRequestsPage: React.FC = () => {
  const [requests, setRequests] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    externalId: '',
    amount: '',
    customerReference: '',
    description: '',
    expiresInHours: '48',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [createLoading, setCreateLoading] = useState(false);

  const fetchRequests = async () => {
    try {
      setIsLoading(true);
      const params: any = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const res: any = await api.paymentRequests.list(params);
      setRequests(res.items || res || []);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchRequests();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setCreateLoading(true);
    try {
      if (!formData.externalId || !formData.amount) {
        setFormError('External ID / Reference and Amount are required.');
        setCreateLoading(false);
        return;
      }
      await api.paymentRequests.create({
        externalId: formData.externalId,
        amount: parseFloat(formData.amount),
        customerReference: formData.customerReference || undefined,
        description: formData.description || undefined,
        expiresInHours: parseInt(formData.expiresInHours, 10),
      });

      setShowCreateModal(false);
      setFormData({
        externalId: '',
        amount: '',
        customerReference: '',
        description: '',
        expiresInHours: '48',
      });
      fetchRequests();
    } catch (err: any) {
      setFormError(err.message || 'Failed to create payment request.');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleCancel = async (id: string) => {
    if (!confirm('Are you sure you want to cancel this payment request?')) return;
    try {
      await api.paymentRequests.cancel(id);
      fetchRequests();
    } catch (err: any) {
      alert(err.message || 'Failed to cancel');
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Payment Requests</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage payment requests initiated by your website, university portal, or billing system.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center px-4 py-2.5 rounded-lg bg-[#5547E8] hover:bg-[#4335cf] text-white font-semibold text-sm transition-all shadow-sm shadow-[#5547E8]/20"
        >
          <Plus className="w-4 h-4 mr-2" />
          Create Payment Request
        </button>
      </div>

      {/* Filters and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-center">
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search reference, customer ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
          />
        </form>

        <div className="flex items-center space-x-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          {['', 'PENDING', 'VERIFIED', 'REVIEW_REQUIRED', 'FAILED', 'CANCELLED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-[#5547E8] text-white shadow-sm'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {st || 'All Statuses'}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 text-gray-500 font-semibold border-b border-gray-200 text-[11px]">
              <tr>
                <th className="py-3.5 px-6">External ID / Reference</th>
                <th className="py-3.5 px-6">Customer Ref</th>
                <th className="py-3.5 px-6">Amount</th>
                <th className="py-3.5 px-6">Status</th>
                <th className="py-3.5 px-6">Expires At</th>
                <th className="py-3.5 px-6">Created At</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#5547E8] mx-auto"></div>
                  </td>
                </tr>
              ) : requests.length > 0 ? (
                requests.map((req) => (
                  <tr key={req.id} className="hover:bg-gray-50/50">
                    <td className="py-4 px-6">
                      <div className="flex items-center space-x-2">
                        <span className="font-mono font-bold text-gray-900">{req.reference}</span>
                        <button
                          onClick={() => copyToClipboard(req.reference, req.id)}
                          className="text-gray-400 hover:text-gray-600"
                        >
                          {copiedId === req.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      {req.description && (
                        <p className="text-[11px] text-gray-400 mt-0.5">{req.description}</p>
                      )}
                    </td>
                    <td className="py-4 px-6 font-mono text-gray-600">
                      {req.customerReference || '—'}
                    </td>
                    <td className="py-4 px-6 font-bold text-gray-900">
                      {Number(req.amount).toLocaleString()} {req.currency}
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          req.status === 'VERIFIED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : req.status === 'PENDING'
                            ? 'bg-amber-100 text-amber-800'
                            : req.status === 'REVIEW_REQUIRED'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {req.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-gray-400">
                      {new Date(req.expiresAt).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6 text-gray-400">
                      {new Date(req.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6 text-right space-x-3">
                      {req.status === 'PENDING' && (
                        <>
                          <Link
                            to="/verify-payment"
                            className="text-xs font-semibold text-[#5547E8] hover:text-[#4335cf] inline-flex items-center"
                          >
                            <Zap className="w-3.5 h-3.5 mr-1" />
                            Verify
                          </Link>
                          <button
                            onClick={() => handleCancel(req.id)}
                            className="text-xs font-semibold text-red-500 hover:text-red-700"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    No payment requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-bold text-gray-900">Create Payment Request</h3>
            <p className="text-xs text-gray-500 mt-1">
              Initialize a payable amount with a unique external reference.
            </p>

            {formError && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 text-red-800 text-xs font-medium border border-red-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreate} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  External ID / Reference
                </label>
                <input
                  type="text"
                  placeholder="e.g. STUDENT-1001 or ORDER-9921"
                  value={formData.externalId}
                  onChange={(e) => setFormData({ ...formData, externalId: e.target.value })}
                  className="w-full text-sm font-mono rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Required Amount (ETB)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  placeholder="2000.00"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className="w-full text-sm rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Customer Reference / Student ID (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. AAU-2026-99"
                  value={formData.customerReference}
                  onChange={(e) => setFormData({ ...formData, customerReference: e.target.value })}
                  className="w-full text-sm rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 2nd Semester Course Registration"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full text-sm rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Expires In (Hours)
                </label>
                <input
                  type="number"
                  min="1"
                  max="720"
                  value={formData.expiresInHours}
                  onChange={(e) => setFormData({ ...formData, expiresInHours: e.target.value })}
                  className="w-full text-sm rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                />
              </div>

              <div className="mt-6 flex justify-end space-x-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-gray-600 hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createLoading}
                  className="px-5 py-2 rounded-lg text-sm font-semibold text-white bg-[#5547E8] hover:bg-[#4335cf] disabled:opacity-60 shadow-sm"
                >
                  {createLoading ? 'Creating...' : 'Create Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
