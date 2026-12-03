import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
  Webhook,
  Plus,
  Send,
  RotateCw,
  Trash2,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  ShieldCheck,
  RefreshCw,
  Clock,
} from 'lucide-react';

export const WebhooksPage: React.FC = () => {
  const [endpoints, setEndpoints] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [createdEndpointData, setCreatedEndpointData] = useState<any | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [testingEndpointId, setTestingEndpointId] = useState<string | null>(null);
  const [retryingDeliveryId, setRetryingDeliveryId] = useState<string | null>(null);

  // Form State
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<string[]>([
    'payment.verified',
    'payment.failed',
    'payment.review_required',
  ]);

  const allEvents = [
    { id: 'payment.verified', label: 'Payment Verified (payment.verified)' },
    { id: 'payment.failed', label: 'Payment Failed (payment.failed)' },
    { id: 'payment.review_required', label: 'Review Required (payment.review_required)' },
    { id: 'payment.expired', label: 'Payment Expired (payment.expired)' },
  ];

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [eps, dels] = await Promise.all([
        api.webhooks.listEndpoints(),
        api.webhooks.listDeliveries(),
      ]);
      setEndpoints(eps || []);
      setDeliveries(dels.data || dels || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateEndpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await api.webhooks.createEndpoint({
        url,
        description,
        events: selectedEvents,
      });
      setCreatedEndpointData(created);
      setShowAddModal(false);
      setUrl('');
      setDescription('');
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to create webhook endpoint');
    }
  };

  const handleDeleteEndpoint = async (id: string) => {
    if (!confirm('Are you sure you want to delete this webhook endpoint?')) return;
    try {
      await api.webhooks.deleteEndpoint(id);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete');
    }
  };

  const handleTestEndpoint = async (id: string) => {
    try {
      setTestingEndpointId(id);
      const res: any = await api.webhooks.testEndpoint(id);
      alert(res.success ? `Webhook ping delivered! HTTP ${res.statusCode}` : `Delivery failed: ${res.error}`);
      fetchData();
    } catch (err: any) {
      alert(`Ping failed: ${err.message}`);
    } finally {
      setTestingEndpointId(null);
    }
  };

  const handleRetryDelivery = async (id: string) => {
    try {
      setRetryingDeliveryId(id);
      await api.webhooks.retryDelivery(id);
      fetchData();
    } catch (err: any) {
      alert(`Retry failed: ${err.message}`);
    } finally {
      setRetryingDeliveryId(null);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Webhooks & Subscriptions</h1>
          <p className="text-sm text-gray-500 mt-1">
            Receive authenticated HMAC-SHA256 signed event notifications whenever payments are verified.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center px-4 py-2.5 rounded-lg bg-[#5547E8] hover:bg-[#4335cf] text-white font-semibold text-sm transition-all shadow-sm shadow-[#5547E8]/20"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Webhook Endpoint
        </button>
      </div>

      {/* Secret Shown Once Alert */}
      {createdEndpointData && (
        <div className="p-5 rounded-2xl bg-[#5547E8]/5 border border-[#5547E8]/20 space-y-3">
          <div className="flex items-center space-x-2 text-[#5547E8] font-bold text-sm">
            <ShieldCheck className="w-5 h-5" />
            <span>Webhook Signing Secret Generated</span>
          </div>
          <p className="text-xs text-gray-600">
            Please copy your webhook secret now. It is used to verify HMAC-SHA256 signatures and will never be shown again.
          </p>
          <div className="flex items-center space-x-2">
            <input
              type="text"
              readOnly
              value={createdEndpointData.secret}
              className="flex-1 font-mono text-xs px-3.5 py-2 rounded-lg bg-white border border-gray-200 text-gray-800"
            />
            <button
              onClick={() => copyToClipboard(createdEndpointData.secret, 'new-secret')}
              className="px-3.5 py-2 rounded-lg bg-[#5547E8] text-white text-xs font-semibold hover:bg-[#4335cf] transition-colors flex items-center"
            >
              {copiedKey === 'new-secret' ? <Check className="w-3.5 h-3.5 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
              Copy Secret
            </button>
          </div>
        </div>
      )}

      {/* Endpoints Table */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6">
        <h2 className="text-base font-bold text-gray-900 mb-4">Registered Webhook Endpoints</h2>

        {endpoints.length === 0 ? (
          <div className="text-center py-10 bg-gray-50 rounded-xl border border-dashed border-gray-200">
            <Webhook className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-gray-700">No webhook endpoints registered</p>
            <p className="text-xs text-gray-500 mt-1">Register your backend URL to receive live fulfillment events.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {endpoints.map((ep) => (
              <div
                key={ep.id}
                className="p-5 rounded-xl border border-gray-200 bg-gray-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-mono text-xs font-bold text-gray-900">{ep.url}</span>
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full uppercase">
                      Active
                    </span>
                  </div>
                  {ep.description && <p className="text-xs text-gray-500 mt-1">{ep.description}</p>}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {ep.events?.map((ev: string) => (
                      <span key={ev} className="text-[10px] font-mono text-gray-600 bg-white border border-gray-200 px-2 py-0.5 rounded">
                        {ev}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleTestEndpoint(ep.id)}
                    disabled={testingEndpointId === ep.id}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 inline-flex items-center"
                  >
                    <Send className="w-3 h-3 mr-1 text-[#5547E8]" />
                    {testingEndpointId === ep.id ? 'Sending...' : 'Send Test Ping'}
                  </button>
                  <button
                    onClick={() => handleDeleteEndpoint(ep.id)}
                    className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Deliveries History */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6">
        <h2 className="text-base font-bold text-gray-900 mb-4">Webhook Delivery History</h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 text-gray-500 font-semibold border-b border-gray-200">
              <tr>
                <th className="px-5 py-3">Event Type</th>
                <th className="px-5 py-3">Target URL</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">HTTP Code</th>
                <th className="px-5 py-3">Attempts</th>
                <th className="px-5 py-3">Delivered At</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {deliveries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-400">
                    No webhook deliveries logged yet.
                  </td>
                </tr>
              ) : (
                deliveries.map((del) => (
                  <tr key={del.id} className="hover:bg-gray-50/50">
                    <td className="px-5 py-3.5 font-mono font-semibold text-gray-900">{del.eventType}</td>
                    <td className="px-5 py-3.5 font-mono text-gray-500 truncate max-w-xs">{del.webhookEndpoint?.url || '—'}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                          del.status === 'SUCCESS' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {del.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono font-bold text-gray-900">{del.statusCode || '—'}</td>
                    <td className="px-5 py-3.5 font-mono text-gray-600">{del.attemptCount}</td>
                    <td className="px-5 py-3.5 text-gray-400">{new Date(del.createdAt).toLocaleTimeString()}</td>
                    <td className="px-5 py-3.5 text-right">
                      {del.status !== 'SUCCESS' && (
                        <button
                          onClick={() => handleRetryDelivery(del.id)}
                          disabled={retryingDeliveryId === del.id}
                          className="text-xs font-semibold text-[#5547E8] hover:text-[#4335cf] inline-flex items-center"
                        >
                          <RotateCw className={`w-3 h-3 mr-1 ${retryingDeliveryId === del.id ? 'animate-spin' : ''}`} />
                          Retry
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100">
            <h3 className="text-lg font-bold text-gray-900">Add Webhook Endpoint</h3>
            <p className="text-xs text-gray-500 mt-1">Configure your destination endpoint for event delivery.</p>

            <form onSubmit={handleCreateEndpoint} className="mt-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Webhook Target URL</label>
                <input
                  type="url"
                  placeholder="https://your-domain.com/api/webhooks/easypay"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="w-full text-xs font-mono rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Description (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Production Billing Notification Service"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-xs rounded-lg border border-gray-200 px-3.5 py-2.5 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#5547E8]/20 focus:border-[#5547E8]"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-2">Subscribed Events</label>
                <div className="space-y-2">
                  {allEvents.map((ev) => (
                    <label key={ev.id} className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedEvents.includes(ev.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedEvents([...selectedEvents, ev.id]);
                          } else {
                            setSelectedEvents(selectedEvents.filter((id) => id !== ev.id));
                          }
                        }}
                        className="rounded border-gray-300 text-[#5547E8] focus:ring-[#5547E8]"
                      />
                      <span className="text-gray-700">{ev.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex justify-end space-x-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg font-semibold text-gray-600 hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg font-semibold text-white bg-[#5547E8] hover:bg-[#4335cf]"
                >
                  Create Endpoint
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
