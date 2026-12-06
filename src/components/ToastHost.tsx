import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function ToastHost() {
  const { toasts, dismissToast } = useStore();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-24 right-4 z-[60] flex max-w-sm flex-col gap-2 sm:right-6"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const icon =
            toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
            ) : toast.type === 'error' ? (
              <AlertCircle className="h-4 w-4 text-[#EF4444]" />
            ) : (
              <Info className="h-4 w-4 text-[#0066FF]" />
            );

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-[#DCE7F7] bg-white/95 px-4 py-3 text-xs font-semibold text-[#0F172A] shadow-xl shadow-[#0066FF]/10 backdrop-blur-md"
            >
              {icon}
              <span className="flex-1">{toast.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(toast.id)}
                className="text-[#94A3B8] hover:text-[#0F172A]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
