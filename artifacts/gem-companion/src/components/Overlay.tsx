import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80]">
          <motion.div className="absolute inset-0 bg-[#2A1A0C]/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside role="dialog" aria-label={title} className="absolute right-0 top-0 h-full w-full max-w-[440px] bg-white shadow-2xl overflow-y-auto"
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 30, stiffness: 260 }}>
            <div className="sticky top-0 bg-white/95 backdrop-blur border-b border-sandline px-6 py-4 flex items-center justify-between z-10">
              <h3 className="font-display text-xl">{title}</h3>
              <button onClick={onClose} className="w-9 h-9 grid place-items-center rounded-full hover:bg-sand2" aria-label="Close" data-testid="button-close-drawer"><X size={18} /></button>
            </div>
            <div className="p-6">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Modal({ open, onClose, children, wide = false }: { open: boolean; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90] grid place-items-center p-4">
          <motion.div className="absolute inset-0 bg-[#2A1A0C]/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div role="dialog" className={`relative w-full ${wide ? 'max-w-2xl max-h-[88dvh] overflow-y-auto' : 'max-w-md'} bg-white rounded-[22px] p-7 shadow-2xl`}
            initial={{ opacity: 0, scale: 0.96, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}>
            <button onClick={onClose} className="absolute right-4 top-4 w-9 h-9 grid place-items-center rounded-full hover:bg-sand2" aria-label="Close" data-testid="button-close-modal"><X size={18} /></button>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
