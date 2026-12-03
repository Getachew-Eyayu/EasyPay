import { PaymentProviderAdapter } from './interfaces/provider-adapter.interface';
import { CbePaymentAdapter } from './cbe/cbe.adapter';
import { CbeBirrPaymentAdapter } from './cbebirr/cbebirr.adapter';
import { BoaPaymentAdapter } from './boa/boa.adapter';
import { DashenPaymentAdapter } from './dashen/dashen.adapter';
import { AwashPaymentAdapter } from './awash/awash.adapter';
import { TelebirrPaymentAdapter } from './telebirr/telebirr.adapter';
import { MpesaPaymentAdapter } from './mpesa/mpesa.adapter';
import { EbirrPaymentAdapter } from './ebirr/ebirr.adapter';
import { ZemenPaymentAdapter } from './zemen/zemen.adapter';
import { ZamZamPaymentAdapter } from './zamzam/zamzam.adapter';
import { WegagenPaymentAdapter } from './wegagen/wegagen.adapter';
import { SiinqeePaymentAdapter } from './siinqee/siinqee.adapter';
import { BunnaPaymentAdapter } from './bunna/bunna.adapter';

export class ProviderRegistry {
  private static instance: ProviderRegistry;
  private adapters = new Map<string, PaymentProviderAdapter>();

  private constructor() {
    this.register(new CbePaymentAdapter());
    this.register(new CbeBirrPaymentAdapter());
    this.register(new BoaPaymentAdapter());
    this.register(new DashenPaymentAdapter());
    this.register(new AwashPaymentAdapter());
    this.register(new TelebirrPaymentAdapter());
    this.register(new MpesaPaymentAdapter());
    this.register(new EbirrPaymentAdapter());
    this.register(new ZemenPaymentAdapter());
    this.register(new ZamZamPaymentAdapter());
    this.register(new WegagenPaymentAdapter());
    this.register(new SiinqeePaymentAdapter());
    this.register(new BunnaPaymentAdapter());
  }

  public static getInstance(): ProviderRegistry {
    if (!ProviderRegistry.instance) {
      ProviderRegistry.instance = new ProviderRegistry();
    }
    return ProviderRegistry.instance;
  }

  public register(adapter: PaymentProviderAdapter): void {
    this.adapters.set(adapter.providerCode.toUpperCase(), adapter);
  }

  public getAdapter(providerCode: string): PaymentProviderAdapter | undefined {
    return this.adapters.get(providerCode.toUpperCase());
  }

  public hasAdapter(providerCode: string): boolean {
    return this.adapters.has(providerCode.toUpperCase());
  }

  public listAdapters(): PaymentProviderAdapter[] {
    return Array.from(this.adapters.values());
  }

  public getSupportedProviders(): Array<{
    code: string;
    displayName: string;
    category: 'BANK' | 'MOBILE_MONEY';
    isConfigured: boolean;
    isGeoRestricted: boolean;
    supportedMethods: string[];
    defaultEndpoint?: string;
  }> {
    return this.listAdapters().map((adapter) => ({
      code: adapter.providerCode,
      displayName: adapter.displayName,
      category: adapter.category,
      isConfigured: adapter.isConfigured,
      isGeoRestricted: !!adapter.isGeoRestricted,
      supportedMethods: adapter.supportedMethods,
      defaultEndpoint: adapter.defaultEndpoint,
    }));
  }
}

export const providerRegistry = ProviderRegistry.getInstance();
