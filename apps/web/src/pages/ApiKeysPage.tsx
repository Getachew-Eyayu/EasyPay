import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
  Key,
  Plus,
  Copy,
  Check,
  Trash2,
  CheckCircle2,
  ShieldAlert,
  Clock,
} from 'lucide-react';

export const ApiKeysPage: React.FC = () => {
  const [keys, setKeys] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyEnv, setNewKeyEnv] = useState<'SANDBOX' | 'PRODUCTION'>('SANDBOX');
  const [createdKeyData, setCreatedKeyData] = useState<any | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchKeys = async () => {
    try {
      setIsLoading(true);
      const res = await api.apiKeys.list();
      setKeys(res || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchKeys();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res: any = await api.apiKeys.create({
        name: newKeyName,
        environment: newKeyEnv,
      });
      setCreatedKeyData(res);
      setNewKeyName('');
      fetchKeys();
    } catch (err: any) {
      alert(err.message || 'Failed to create API key');
    }
  };

  const handleRevoke = async (id: string) => {
    if (!confirm('Are you sure you want to revoke this API key? External systems using it will immediately fail authentication.')) return;
    try {
      await api.apiKeys.revoke(id);
      fetchKeys();
    } catch (err: any) {
      alert(err.message || 'Failed to revoke API key');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-typography-dark tracking-tight">API Credentials</h1>
          <p className="text-sm text-typography-muted">
            Manage test and production API keys for integrating EasyPay into your web portal or billing system.
          </p>
        </div>
        <button
          onClick={() => {
            setCreatedKeyData(null);
            setShowCreateModal(true);
          }}
          className="inline-flex items-center px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white font-medium text-sm transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4 mr-2" />
          Generate API Key
        </button>
      </div>

      {/* Security Tip */}
      <div className="p-4 bg-slate-50 border border-surface-border rounded-xl flex items-start space-x-3 text-xs text-typography-dark">
        <ShieldAlert className="w-5 h-5 text-brand-500 flex-shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Security Best Practice:</span> Never expose your API keys in frontend client code or public repositories. Pass them via the <code className="bg-slate-200 px-1 py-0.5 rounded font-mono">x-api-key</code> or <code className="bg-slate-200 px-1 py-0.5 rounded font-mono">Authorization: Bearer</code> header from your backend server.
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-surface-border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-typography-muted border-b border-surface-border uppercase font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-4">Key Name</th>
                <th className="py-3 px-4">Environment</th>
                <th className="py-3 px-4">Key Prefix</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Last Used</th>
                <th className="py-3 px-4">Created Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-typography-muted">
                    Loading API keys...
                  </td>
                </tr>
              ) : keys.length > 0 ? (
                keys.map((k) => (
                  <tr key={k.id} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 font-semibold text-typography-dark flex items-center space-x-2">
                      <Key className="w-3.5 h-3.5 text-brand-500" />
                      <span>{k.name}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          k.environment === 'PRODUCTION'
                            ? 'bg-purple-50 text-purple-700 border border-purple-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {k.environment}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {k.keyPrefix}••••••••••••
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          !k.isRevoked
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {!k.isRevoked ? 'ACTIVE' : 'REVOKED'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-typography-muted font-mono text-[11px]">
                      {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleString() : 'Never'}
                    </td>
                    <td className="py-3 px-4 text-typography-muted font-mono text-[11px]">
                      {new Date(k.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {!k.isRevoked && (
                        <button
                          onClick={() => handleRevoke(k.id)}
                          className="text-accent-danger hover:underline font-semibold text-[11px]"
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-typography-muted">
                    No API keys created yet. Generate a test key to begin integration.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Key Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-surface-border">
            {!createdKeyData ? (
              <>
                <h2 className="text-lg font-bold text-typography-dark">Generate API Key</h2>
                <p className="text-xs text-typography-muted mt-1">
                  Create a new secret credential for server-to-server integration.
                </p>

                <form onSubmit={handleCreate} className="mt-4 space-y-4 text-xs">
                  <div>
                    <label className="block font-semibold text-typography-dark mb-1">
                      Key Name / Identifier <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. AAU Student Portal Server"
                      value={newKeyName}
                      onChange={(e) => setNewKeyName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-surface-border focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-typography-dark mb-1">
                      Environment <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={newKeyEnv}
                      onChange={(e) => setNewKeyEnv(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-lg border border-surface-border focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 font-medium"
                    >
                      <option value="SANDBOX">Sandbox (Test Mode - ep_test_...)</option>
                      <option value="PRODUCTION">Production (Live Mode - ep_live_...)</option>
                    </select>
                  </div>

                  <div className="flex justify-end space-x-3 pt-3 border-t border-surface-border">
                    <button
                      type="button"
                      onClick={() => setShowCreateModal(false)}
                      className="px-4 py-2 rounded-lg border border-surface-border text-typography-muted hover:bg-slate-50 font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white font-medium shadow-sm"
                    >
                      Generate Key
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center space-x-2 text-emerald-600 font-bold">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>API Key Generated</span>
                </div>

                <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs">
                  <strong>Important Security Notice:</strong> Please copy your secret API key now. For security purposes, it will never be displayed again.
                </div>

                <div>
                  <label className="text-typography-muted font-semibold block mb-1 text-xs">Secret API Key:</label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      readOnly
                      value={createdKeyData.secretKey}
                      className="w-full p-2 font-mono text-xs bg-slate-50 border border-surface-border rounded-lg"
                    />
                    <button
                      onClick={() => copyToClipboard(createdKeyData.secretKey)}
                      className="p-2 bg-brand-50 hover:bg-brand-100 text-brand-600 rounded-lg"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end pt-3 border-t border-surface-border">
                  <button
                    onClick={() => {
                      setShowCreateModal(false);
                      setCreatedKeyData(null);
                    }}
                    className="px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white font-medium text-xs shadow-sm"
                  >
                    Done & Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
