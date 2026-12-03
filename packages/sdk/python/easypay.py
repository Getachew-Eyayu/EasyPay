"""
EasyPay Python SDK
Official integration helper for Ethiopian merchants, universities, and businesses.
"""

import hmac
import hashlib
import json
import urllib.request
import urllib.error

class EasyPay:
    def __init__(self, api_key: str, base_url: str = "http://localhost:4000/api/v1", webhook_secret: str = None):
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.webhook_secret = webhook_secret

    def _request(self, path: str, method: str = "GET", data: dict = None) -> dict:
        url = f"{self.base_url}{path if path.startswith('/') else '/' + path}"
        headers = {
            "Content-Type": "application/json",
            "x-api-key": self.api_key,
        }
        body = json.dumps(data).encode("utf-8") if data else None
        req = urllib.request.Request(url, data=body, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=15) as res:
                return json.loads(res.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8")
            try:
                err_json = json.loads(err_body)
                raise Exception(err_json.get("error", {}).get("message", f"HTTP {e.code}"))
            except json.JSONDecodeError:
                raise Exception(f"HTTP {e.code}: {err_body}")

    def create_checkout_session(self, amount: float, reference: str, description: str, return_url: str = None, cancel_url: str = None, customer: dict = None) -> dict:
        """
        Creates a payment request and hosted checkout session in 1 step.
        Returns the checkoutUrl to redirect your customer.
        """
        # Step 1: Create payment request
        pr = self._request("/payment-requests", method="POST", data={
            "externalId": reference,
            "reference": reference,
            "amount": amount,
            "currency": "ETB",
            "description": description,
            "customerReference": f"{customer.get('name', '')} - {customer.get('phone', '')}" if customer else None,
            "metadata": {"customer": customer} if customer else {},
        })
        payment_request_id = pr.get("paymentRequestId") or pr.get("data", {}).get("id")

        # Step 2: Create hosted checkout session
        session = self._request("/checkout/sessions", method="POST", data={
            "paymentRequestId": payment_request_id,
            "returnUrl": return_url,
            "cancelUrl": cancel_url,
        })

        return {
            "success": True,
            "checkout_session_id": session.get("checkoutSessionId"),
            "checkout_url": session.get("checkoutUrl"),
            "payment_request_id": payment_request_id,
            "status": session.get("status"),
        }

    def verify_webhook(self, payload_dict_or_string, signature: str, timestamp: str = None, secret: str = None) -> bool:
        """
        HMAC-SHA256 signature verification for webhook notifications.
        """
        sec = secret or self.webhook_secret
        if not sec:
            raise ValueError("Webhook secret is required to verify signatures.")
        
        payload_str = payload_dict_or_string if isinstance(payload_dict_or_string, str) else json.dumps(payload_dict_or_string, separators=(',', ':'))
        
        # Try timestamped
        if timestamp:
            expected = hmac.new(sec.encode("utf-8"), f"{timestamp}.{payload_str}".encode("utf-8"), hashlib.sha256).hexdigest()
            if hmac.compare_digest(expected, signature):
                return True
                
        # Try raw
        expected_raw = hmac.new(sec.encode("utf-8"), payload_str.encode("utf-8"), hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected_raw, signature)
