import React from 'react';
import { CheckoutProviderPublicConfig } from '@easypay/shared';
import {
  Building2,
  Smartphone,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';

interface ProviderSelectorProps {
  providers: CheckoutProviderPublicConfig[];
  selectedProviderCode?: string;
  brandColor: string;
  onSelect: (provider: CheckoutProviderPublicConfig) => void;
}

export const ProviderSelector: React.FC<ProviderSelectorProps> = ({
  providers,
  selectedProviderCode,
  brandColor,
  onSelect,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-gray-800 uppercase tracking-wide">
          Select Payment Provider
        </label>
        <span className="text-[11px] text-gray-500 font-medium">
          {providers.length} Available
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {providers.map((provider) => {
          const isSelected = selectedProviderCode === provider.code;
          const isMobileMoney = provider.category === 'MOBILE_MONEY';

          return (
            <button
              key={provider.code}
              type="button"
              onClick={() => onSelect(provider)}
              className={`p-3.5 rounded-xl border text-left transition-all flex items-center justify-between group cursor-pointer ${
                isSelected
                  ? 'border-[#5547E8] bg-[#5547E8]/5 ring-1 ring-[#5547E8]'
                  : 'border-gray-200/90 bg-white hover:border-gray-300 hover:shadow-xs'
              }`}
            >
              <div className="flex items-center space-x-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
                    isMobileMoney
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  {isMobileMoney ? (
                    <Smartphone className="w-5 h-5" />
                  ) : (
                    <Building2 className="w-5 h-5" />
                  )}
                </div>

                <div className="min-w-0 pr-1">
                  <p className="text-xs font-bold text-gray-900 truncate group-hover:text-gray-950">
                    {provider.name}
                  </p>
                  <div className="flex items-center space-x-1.5 mt-0.5">
                    <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
                      {provider.category === 'MOBILE_MONEY' ? 'Mobile Wallet' : 'Bank Transfer'}
                    </span>
                    {provider.receivingAccount && (
                      <>
                        <span className="text-gray-300">•</span>
                        <span className="text-[10px] text-gray-500 truncate font-mono">
                          {provider.receivingAccount.accountNumber}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <ChevronRight
                className={`w-4 h-4 text-gray-400 group-hover:text-gray-600 flex-shrink-0 transition-transform ${
                  isSelected ? 'translate-x-0.5 text-[#5547E8]' : ''
                }`}
              />
            </button>
          );
        })}
      </div>

      <div className="pt-2 flex items-center justify-center space-x-1.5 text-[11px] text-gray-400">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
        <span>Bank ledger verified in real-time by EasyPay</span>
      </div>
    </div>
  );
};
