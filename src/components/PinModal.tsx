import { useState } from 'react';

import { getPin } from '@/storage/storage';

type Props = {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

export function PinModal({ open, onClose, onSuccess }: Props) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  if (!open) {
    return null;
  }

  const reset = () => {
    setPin('');
    setError(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const submit = async () => {
    if (pin.length !== 4) {
      setError('Ingresá 4 dígitos.');
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const expected = await getPin();
      if (pin === expected) {
        reset();
        onSuccess();
        return;
      }
      setError('PIN incorrecto.');
      setPin('');
    } catch {
      setError('No se pudo verificar el PIN. Revisá la conexión.');
      setPin('');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label="Cerrar"
        onClick={handleClose}
      />
      <div
        className="relative z-10 w-full max-w-sm rounded-2xl bg-white p-[22px] shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="pin-modal-title" className="text-xl font-bold text-neutral-900">
          Acceso administrador
        </h2>
        <p className="mb-3.5 text-sm text-neutral-500">PIN de 4 dígitos</p>
        <input
          className="w-full rounded-xl border border-neutral-300 px-4 py-3.5 text-center text-[22px] font-semibold tracking-[0.5em] text-neutral-900"
          value={pin}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={4}
          type="password"
          placeholder="••••"
          autoFocus
          disabled={checking}
          onChange={(e) => {
            setError(null);
            setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void submit();
          }}
        />
        {error ? (
          <p className="mt-2.5 text-sm font-semibold text-red-700">{error}</p>
        ) : null}
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            className="rounded-xl px-4 py-3 text-base font-semibold text-blue-800"
            onClick={handleClose}
            disabled={checking}
          >
            Cancelar
          </button>
          <button
            type="button"
            className={`flex min-w-[88px] items-center justify-center rounded-xl bg-[#22C55E] px-5 py-3 text-base font-bold text-white ${checking ? 'opacity-60' : ''}`}
            onClick={() => void submit()}
            disabled={checking}
          >
            {checking ? (
              <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              'Entrar'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
