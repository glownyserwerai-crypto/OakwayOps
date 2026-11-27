import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eraser, PenTool, RotateCcw } from 'lucide-react';
import { ClientSignOff } from '../../types';
import { formatUkDateTime } from '../../utils/analytics';

interface SignaturePadProps {
  existingSignOff?: ClientSignOff;
  defaultContactName?: string;
  onSaveSignOff: (signOff: {
    signerName: string;
    signerRole?: string;
    signatureDataUrl: string;
  }) => void;
  onClearSignOff: () => void;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({
  existingSignOff,
  defaultContactName = '',
  onSaveSignOff,
  onClearSignOff,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const [signerName, setSignerName] = useState(defaultContactName);
  const [signerRole, setSignerRole] = useState('');
  const [hasStroke, setHasStroke] = useState(false);
  const [error, setError] = useState('');

  const initCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(260, Math.floor(rect.width || 320));
    const height = 148;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  useEffect(() => {
    if (!existingSignOff) {
      initCanvas();
      setHasStroke(false);
      setError('');
    }
  }, [existingSignOff, initCanvas]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.setPointerCapture(e.pointerId);
    const pt = getPoint(e);
    isDrawingRef.current = true;
    lastPointRef.current = pt;

    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.01, pt.y + 0.01);
    ctx.stroke();

    setHasStroke(true);
    setError('');
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture release errors
    }
  };

  const handleClearCanvas = () => {
    initCanvas();
    setHasStroke(false);
    setError('');
  };

  const handleSave = () => {
    if (!signerName.trim()) {
      setError('Enter the Client Representative Name before saving sign-off.');
      return;
    }
    if (!hasStroke) {
      setError('Please capture a signature on the pad before saving.');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dataUrl = canvas.toDataURL('image/png');
    onSaveSignOff({
      signerName: signerName.trim(),
      signerRole: signerRole.trim() || undefined,
      signatureDataUrl: dataUrl,
    });
    setError('');
  };

  if (existingSignOff) {
    return (
      <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>On-Site Digital Sign-Off Captured</span>
          </div>
          <button
            type="button"
            onClick={onClearSignOff}
            className="flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Clear / Re-capture</span>
          </button>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white p-2">
          <img
            src={existingSignOff.signatureDataUrl}
            alt={`Signature of ${existingSignOff.signerName}`}
            className="mx-auto max-h-28 w-auto object-contain"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
          <div>
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {existingSignOff.signerName}
            </strong>
            {existingSignOff.signerRole && (
              <span className="text-slate-500 dark:text-slate-400">
                {' '}· {existingSignOff.signerRole}
              </span>
            )}
          </div>
          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            Signed {formatUkDateTime(existingSignOff.signedAt)}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
          <PenTool className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
          <span>On-Site Digital Sign-Off</span>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Sign with finger or cursor
        </span>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="sig-signer-name"
            className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
          >
            Client Representative Name *
          </label>
          <input
            id="sig-signer-name"
            type="text"
            value={signerName}
            onChange={(e) => setSignerName(e.target.value)}
            placeholder="e.g. Site Manager Name"
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <div>
          <label
            htmlFor="sig-signer-role"
            className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
          >
            Role / Title (Optional)
          </label>
          <input
            id="sig-signer-role"
            type="text"
            value={signerRole}
            onChange={(e) => setSignerRole(e.target.value)}
            placeholder="e.g. Warehouse Operations Manager"
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Touch-Safe Canvas Surface */}
      <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-white dark:border-slate-700">
        <canvas
          ref={canvasRef}
          aria-label="Client signature canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className="block h-[148px] w-full cursor-crosshair touch-none"
        />
        {!hasStroke && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-medium text-slate-400">
            Sign here — page scroll locked during signature capture
          </div>
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-4 bottom-5 left-4 border-b border-dashed border-slate-300"
        />
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleClearCanvas}
          className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
        >
          <Eraser className="h-3.5 w-3.5" />
          <span>Clear</span>
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="flex min-h-[42px] flex-[1.6] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500 active:scale-[0.99]"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Save Sign-Off</span>
        </button>
      </div>
    </div>
  );
};
