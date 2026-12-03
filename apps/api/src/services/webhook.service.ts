import { v4 as uuidv4 } from 'uuid';
import { prisma } from '../utils/prisma';
import { calculateWebhookSignature } from '../utils/crypto';
import { validateSafeWebhookTarget } from '../integrations/utils/ssrf';
import { WebhookEventType, WebhookEventPayload } from '@easypay/shared';

export class WebhookService {
  /**
   * Dispatches an event to all active endpoints registered by the merchant for that event type
   */
  public async dispatchWebhookEvent(
    merchantId: string,
    eventPayload: WebhookEventPayload
  ): Promise<void> {
    const eventId = `evt_${uuidv4().replace(/-/g, '')}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const payloadString = JSON.stringify({
      ...eventPayload,
      event_id: eventId,
      timestamp,
    });

    // Find all active endpoints for this merchant
    const endpoints = await prisma.webhookEndpoint.findMany({
      where: {
        merchantId,
        isActive: true,
      },
    });

    for (const endpoint of endpoints) {
      const subscribedEvents = endpoint.events.split(',').map((e) => e.trim());
      if (
        subscribedEvents.includes(eventPayload.event) ||
        subscribedEvents.includes('*') ||
        subscribedEvents.length === 0
      ) {
        await this.deliverWebhook(
          merchantId,
          endpoint.id,
          endpoint.url,
          endpoint.secret,
          eventPayload.event,
          eventId,
          payloadString,
          timestamp
        );
      }
    }
  }

  /**
   * Executes webhook delivery with HMAC-SHA256 signature and records delivery log
   */
  public async deliverWebhook(
    merchantId: string,
    endpointId: string,
    url: string,
    secret: string,
    eventType: string,
    eventId: string,
    payloadString: string,
    timestamp: number
  ): Promise<boolean> {
    const signature = calculateWebhookSignature(payloadString, secret, timestamp);

    const delivery = await prisma.webhookDelivery.create({
      data: {
        merchantId,
        webhookEndpointId: endpointId,
        eventType,
        eventId,
        payload: payloadString,
        status: 'PENDING',
        attemptCount: 1,
      },
    });

    try {
      await validateSafeWebhookTarget(url);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 second timeout

      const response = await fetch(url, {
        method: 'POST',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          'X-EasyPay-Signature': signature,
          'X-EasyPay-Timestamp': timestamp.toString(),
          'X-EasyPay-Event-Id': eventId,
          'User-Agent': 'EasyPay-PVaaS-Webhook-Dispatcher/1.0',
        },
        body: payloadString,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const statusCode = response.status;
      const responseText = await response.text().catch(() => '');

      const isSuccess = statusCode >= 200 && statusCode < 300;

      await prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          status: isSuccess ? 'SUCCESS' : 'FAILED',
          statusCode,
          responseBody: responseText.slice(0, 1000), // Cap response size
        },
      });

      return isSuccess;
    } catch (err: any) {
      await prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          status: 'FAILED',
          error: err.message || 'Webhook delivery connection failed',
        },
      });
      return false;
    }
  }

  /**
   * Retries a previously failed webhook delivery
   */
  public async retryDelivery(merchantId: string, deliveryId: string) {
    const delivery = await prisma.webhookDelivery.findFirst({
      where: { id: deliveryId, merchantId },
      include: { webhookEndpoint: true },
    });

    if (!delivery) {
      throw new Error('Webhook delivery record not found');
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const signature = calculateWebhookSignature(
      delivery.payload,
      delivery.webhookEndpoint.secret,
      timestamp
    );

    try {
      await validateSafeWebhookTarget(delivery.webhookEndpoint.url);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const response = await fetch(delivery.webhookEndpoint.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-EasyPay-Signature': signature,
          'X-EasyPay-Timestamp': timestamp.toString(),
          'X-EasyPay-Event-Id': delivery.eventId,
          'User-Agent': 'EasyPay-PVaaS-Webhook-Dispatcher/1.0',
        },
        body: delivery.payload,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const isSuccess = response.status >= 200 && response.status < 300;
      const responseText = await response.text().catch(() => '');

      return prisma.webhookDelivery.update({
        where: { id: deliveryId },
        data: {
          status: isSuccess ? 'SUCCESS' : 'FAILED',
          statusCode: response.status,
          responseBody: responseText.slice(0, 1000),
          attemptCount: { increment: 1 },
          error: isSuccess ? null : `HTTP status ${response.status}`,
        },
      });
    } catch (err: any) {
      return prisma.webhookDelivery.update({
        where: { id: deliveryId },
        data: {
          status: 'FAILED',
          attemptCount: { increment: 1 },
          error: err.message || 'Retry delivery connection failed',
        },
      });
    }
  }

  /**
   * Manually test an endpoint by sending a ping event
   */
  public async testEndpoint(
    endpointId: string,
    merchantId: string
  ): Promise<{ success: boolean; statusCode?: number; error?: string }> {
    const endpoint = await prisma.webhookEndpoint.findFirst({
      where: { id: endpointId, merchantId },
    });

    if (!endpoint) {
      throw new Error('Webhook endpoint not found');
    }

    const eventId = `evt_test_${uuidv4().substring(0, 8)}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const testPayload = JSON.stringify({
      event: 'ping',
      event_id: eventId,
      created_at: new Date().toISOString(),
      data: {
        message: 'This is a test notification from EasyPay webhook subsystem.',
        endpoint_id: endpoint.id,
      },
    });

    const signature = calculateWebhookSignature(testPayload, endpoint.secret, timestamp);

    try {
      await validateSafeWebhookTarget(endpoint.url);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch(endpoint.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-EasyPay-Signature': signature,
          'X-EasyPay-Timestamp': timestamp.toString(),
          'X-EasyPay-Event-Id': eventId,
          'User-Agent': 'EasyPay-PVaaS-Webhook-Dispatcher/1.0',
        },
        body: testPayload,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      return {
        success: response.status >= 200 && response.status < 300,
        statusCode: response.status,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'Connection failed',
      };
    }
  }
}

export const webhookService = new WebhookService();
