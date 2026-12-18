import React, { useState } from 'react';
import { Lock, Unlock } from 'lucide-react';

interface PasscodeModalProps {
  expectedPin: string;
  onUnlock: () => void;
}

export const PasscodeModal: React.FC<PasscodeModalProps> = ({ expectedPin, onUnlock }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin === expectedPin) {
      onUnlock();
    } else {
      setError(true);
      setPin('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--bg-app)' }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xs rounded-2xl border p-6 text-center shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          <Lock className="h-6 w-6" />
        </div>
        <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
          Workspace Locked
        </h2>
        <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
          Enter your optional iPad privacy PIN to unlock chats and API keys.
        </p>

        <input
          type="password"
          value={pin}
          onChange={(e) => {
            setError(false);
            setPin(e.target.value);
          }}
          placeholder="Enter PIN"
          autoFocus
          className="mt-4 w-full rounded-xl border px-3 py-2.5 text-center text-base tracking-widest outline-none"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: error ? '#ef4444' : 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />
        {error && <div className="mt-1.5 text-xs text-red-400">Incorrect PIN</div>}

        <button
          type="submit"
          className="mt-4 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-white"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Unlock className="h-4 w-4" />
          <span>Unlock</span>
        </button>
      </form>
    </div>
  );
};
