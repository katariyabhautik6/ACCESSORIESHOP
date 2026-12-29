import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from 'lucide-react';
import { useERP } from '../../context/ERPContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useERP();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none">
      {toasts.map((toast) => {
        const tone =
          toast.variant === 'success'
            ? 'border-[#2FB463]/45 bg-[#161D18]'
            : toast.variant === 'error'
              ? 'border-[#E0181B]/50 bg-[#1F1516]'
              : toast.variant === 'warning'
                ? 'border-[#E59D2C]/45 bg-[#1E1A13]'
                : 'border-[#343A42] bg-[#181B1F]';

        const icon =
          toast.variant === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-[#2FB463] shrink-0 mt-0.5" />
          ) : toast.variant === 'error' ? (
            <AlertCircle className="h-4 w-4 text-[#FF4D50] shrink-0 mt-0.5" />
          ) : toast.variant === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-[#E59D2C] shrink-0 mt-0.5" />
          ) : (
            <Info className="h-4 w-4 text-[#7EAAD4] shrink-0 mt-0.5" />
          );

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-lg border px-3.5 py-3 shadow-2xl animate-slide-in-right ${tone}`}
          >
            {icon}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#F2F4F6]">{toast.title}</p>
              {toast.description && (
                <p className="text-[11px] text-[#A2ACB8] mt-0.5 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              className="text-[#6E7781] hover:text-[#F2F4F6] transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
