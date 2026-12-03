import { ApiResponse } from '@easypay/shared';

const API_BASE = '/api/v1';

class ApiClient {
  private getHeaders(isFormData: boolean = false): Record<string, string> {
    const headers: Record<string, string> = {};
    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }
    const token = localStorage.getItem('easypay_access_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  public async request<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

    const response = await fetch(url, {
      ...options,
      headers: {
        ...this.getHeaders(isFormData),
        ...(options.headers as Record<string, string>),
      },
    });

    const data: ApiResponse<T> = await response.json().catch(() => ({
      success: false,
      error: { code: 'PARSE_ERROR', message: 'Failed to parse server response.' },
    }));

    if (!response.ok || !data.success) {
      let formattedMessage = data.error?.message || 'API request failed';
      if (Array.isArray(data.error?.details) && data.error.details.length > 0) {
        const detailsStr = data.error.details.map((d: any) => d.message || `${d.field}: invalid`).join('. ');
        if (detailsStr) {
          formattedMessage = detailsStr;
        }
      }

      const error: any = new Error(formattedMessage);
      error.code = data.error?.code || 'API_ERROR';
      error.details = data.error?.details;
      error.status = response.status;
      throw error;
    }

    return (data.data !== undefined ? data.data : data) as T;
  }

  // Auth Endpoints
  public auth = {
    register: (body: any) =>
      this.request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
    login: (body: any) =>
      this.request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
    getMe: () => this.request('/auth/me'),
  };

  // Payment Requests
  public paymentRequests = {
    create: (body: any) =>
      this.request('/payment-requests', { method: 'POST', body: JSON.stringify(body) }),
    list: (params?: Record<string, any>) => {
      const q = params ? `?${new URLSearchParams(params).toString()}` : '';
      return this.request(`/payment-requests${q}`);
    },
    getById: (id: string) => this.request(`/payment-requests/${id}`),
    cancel: (id: string) =>
      this.request(`/payment-requests/${id}/cancel`, { method: 'POST' }),
  };

  // Payment Verification API
  public verifications = {
    submit: (body: FormData | Record<string, any>) => {
      const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
      return this.request('/payment-verifications', {
        method: 'POST',
        body: isForm ? body : JSON.stringify(body),
      });
    },
    list: (params?: Record<string, any>) => {
      const q = params ? `?${new URLSearchParams(params).toString()}` : '';
      return this.request(`/payment-verifications${q}`);
    },
    getById: (id: string) => this.request(`/payment-verifications/${id}`),
    approve: (id: string, body?: { notes?: string; transactionReference?: string; amount?: number }) =>
      this.request(`/payment-verifications/${id}/approve`, {
        method: 'POST',
        body: JSON.stringify(body || {}),
      }),
    reject: (id: string, body?: { notes?: string }) =>
      this.request(`/payment-verifications/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify(body || {}),
      }),
  };

  // Providers & Receiving Accounts
  public providers = {
    list: () => this.request('/providers'),
    getByCode: (code: string) => this.request(`/providers/${code}`),
    updateConfig: (code: string, body: any) =>
      this.request(`/providers/${code}/config`, { method: 'PUT', body: JSON.stringify(body) }),
    listReceivingAccounts: (provider?: string) => {
      const q = provider ? `?provider=${encodeURIComponent(provider)}` : '';
      return this.request(`/providers/receiving-accounts${q}`);
    },
    addReceivingAccount: (body: any) =>
      this.request('/providers/receiving-accounts', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    deleteReceivingAccount: (id: string) =>
      this.request(`/providers/receiving-accounts/${id}`, { method: 'DELETE' }),
  };

  // Webhooks
  public webhooks = {
    createEndpoint: (body: any) =>
      this.request('/webhooks/endpoints', { method: 'POST', body: JSON.stringify(body) }),
    listEndpoints: () => this.request('/webhooks/endpoints'),
    deleteEndpoint: (id: string) =>
      this.request(`/webhooks/endpoints/${id}`, { method: 'DELETE' }),
    testEndpoint: (id: string) =>
      this.request(`/webhooks/endpoints/${id}/test`, { method: 'POST' }),
    rotateSecret: (id: string) =>
      this.request(`/webhooks/endpoints/${id}/rotate-secret`, { method: 'POST' }),
    listDeliveries: (params?: Record<string, any>) => {
      const q = params ? `?${new URLSearchParams(params).toString()}` : '';
      return this.request(`/webhooks/deliveries${q}`);
    },
    retryDelivery: (id: string) =>
      this.request(`/webhooks/deliveries/${id}/retry`, { method: 'POST' }),
  };

  // API Keys
  public apiKeys = {
    create: (body: any) =>
      this.request('/api-keys', { method: 'POST', body: JSON.stringify(body) }),
    list: () => this.request('/api-keys'),
    revoke: (id: string) => this.request(`/api-keys/${id}`, { method: 'DELETE' }),
  };

  // Analytics & Transactions
  public analytics = {
    getOverview: () => this.request('/dashboard/overview'),
    getTransactions: (params?: Record<string, any>) => {
      const q = params ? `?${new URLSearchParams(params).toString()}` : '';
      return this.request(`/dashboard/transactions${q}`);
    },
  };

  // Sandbox Simulator
  public sandbox = {
    testVerify: (body: any) =>
      this.request('/sandbox/test-verify', { method: 'POST', body: JSON.stringify(body) }),
  };

  // Hosted Checkout
  public checkout = {
    createSession: (body: { paymentRequestId: string; returnUrl?: string; cancelUrl?: string }) =>
      this.request<{ success: boolean; checkoutSessionId: string; checkoutUrl: string; status: string }>(
        '/checkout/sessions',
        { method: 'POST', body: JSON.stringify(body) }
      ),
    listSessions: (params?: Record<string, any>) => {
      const q = params ? `?${new URLSearchParams(params).toString()}` : '';
      return this.request<{ data: any[]; meta: any }>(`/checkout/sessions${q}`);
    },
    getSession: (id: string) => this.request(`/checkout/sessions/${id}`),
    submitEvidence: (id: string, body: FormData | Record<string, any>) => {
      const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
      return this.request(`/checkout/sessions/${id}/evidence`, {
        method: 'POST',
        body: isForm ? body : JSON.stringify(body),
      });
    },
    getStatus: (id: string) => this.request(`/checkout/sessions/${id}/status`),
    cancelSession: (id: string) =>
      this.request(`/checkout/sessions/${id}/cancel`, { method: 'POST' }),
    getConfig: () => this.request('/checkout/config'),
    updateConfig: (body: any) =>
      this.request('/checkout/config', { method: 'PUT', body: JSON.stringify(body) }),
  };

  // Platform Administration
  public admin = {
    getOverview: () => this.request('/admin/overview'),
    listMerchants: () => this.request('/admin/merchants'),
    updateMerchantStatus: (id: string, status: string) =>
      this.request(`/admin/merchants/${id}/status`, {
        method: 'POST',
        body: JSON.stringify({ accountStatus: status }),
      }),
    getAuditLogs: (params?: Record<string, any>) => {
      const q = params ? `?${new URLSearchParams(params).toString()}` : '';
      return this.request(`/admin/audit-logs${q}`);
    },
  };
}

export const api = new ApiClient();
