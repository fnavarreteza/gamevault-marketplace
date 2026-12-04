'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { updateMercadoPagoSettings } from '@/lib/services/store-config';
import { MercadoPagoSettings } from '@/types/marketplace';

interface MpStatusResponse {
  configured: boolean;
  tokenType: 'missing' | 'sandbox' | 'production';
  connectionOk?: boolean;
  connectionError?: string;
  account?: {
    id?: number;
    nickname?: string;
    email?: string;
    siteId?: string;
    countryId?: string;
  };
}

export function AdminPaymentsPanel() {
  const { user } = useAuth();
  const { paymentSettings } = useStoreConfig();

  const [form, setForm] = useState<MercadoPagoSettings>(paymentSettings);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [status, setStatus] = useState<MpStatusResponse | null>(null);
  const [testing, setTesting] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/payments/mercadopago/webhook`
      : '/api/payments/mercadopago/webhook';

  useEffect(() => {
    setForm(paymentSettings);
  }, [paymentSettings]);

  const checkConnection = async (runLiveTest = false) => {
    setTesting(true);
    try {
      const headers: Record<string, string> = {};
      if (user) {
        headers.Authorization = `Bearer ${await user.getIdToken()}`;
      }
      const res = await fetch(
        `/api/admin/mercadopago-status${runLiveTest ? '?test=1' : ''}`,
        { headers }
      );
      if (res.ok) {
        const data = (await res.json()) as MpStatusResponse;
        setStatus(data);
      }
    } finally {
      setTesting(false);
    }
  };

  useEffect(() => {
    checkConnection(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      await updateMercadoPagoSettings(form);
      setSaved(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(
        msg === 'FIREBASE_NOT_CONFIGURED'
          ? 'Configura Firebase en .env.local para guardar los ajustes de pago.'
          : `No se pudo guardar la configuración: ${msg}`
      );
    } finally {
      setSaving(false);
    }
  };

  const copyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      setTimeout(() => setCopiedWebhook(false), 2000);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <div className="space-y-6">
      {/* Connection Status Card */}
      <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#009ee3]/20 text-[#009ee3]">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                Integración MercadoPago Chile (Checkout Pro)
              </h2>
              <p className="text-xs text-slate-400">
                Pasarela de pago obligatoria en CLP con verificación automática vía Webhook.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={testing}
            onClick={() => checkConnection(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#009ee3] px-4 py-2 text-xs font-bold text-white hover:bg-[#0089c7] disabled:opacity-60"
          >
            {testing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Probar Conexión
          </button>
        </div>

        {/* Server Token Status */}
        {status && (
          <div
            className={`rounded-xl border p-4 text-xs space-y-1.5 ${
              status.configured
                ? status.connectionOk === false
                  ? 'border-red-500/40 bg-red-500/10 text-red-200'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              {status.configured && status.connectionOk !== false ? (
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-400" />
              )}
              {status.configured
                ? `Access Token configurado en el servidor (Tipo: ${
                    status.tokenType === 'sandbox'
                      ? 'TEST / Sandbox'
                      : 'APP_USR / Producción'
                  })`
                : 'Falta MERCADOPAGO_ACCESS_TOKEN en las variables de entorno del servidor'}
            </div>

            {status.account && (
              <p className="text-emerald-300">
                ✓ Cuenta conectada: <strong>{status.account.nickname}</strong> (
                {status.account.email}) — Sitio: {status.account.siteId}
              </p>
            )}

            {status.connectionError && (
              <p className="text-red-300">{status.connectionError}</p>
            )}

            {!status.configured && (
              <p className="font-mono text-[11px] text-amber-100 pt-1">
                En Cloud Shell ejecuta: ./deploy/06-set-api-keys.sh &quot;TU_GEMINI_KEY&quot; &quot;TU_MERCADOPAGO_ACCESS_TOKEN&quot;
              </p>
            )}
          </div>
        )}

        {/* Webhook URL Copy Box */}
        <div className="rounded-xl border border-vault-border bg-vault-bg p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">
              URL de Webhook para MercadoPago Developers
            </span>
            <a
              href="https://www.mercadopago.cl/developers/panel/app"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#009ee3] hover:underline"
            >
              Panel MercadoPago
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate rounded-lg bg-vault-surface px-3 py-2 font-mono text-xs text-slate-200 border border-vault-border">
              {webhookUrl}
            </code>
            <button
              type="button"
              onClick={copyWebhook}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-vault-border bg-vault-surface px-3 py-2 text-xs font-semibold text-white hover:border-red-500"
            >
              <Copy className="h-3.5 w-3.5" />
              {copiedWebhook ? '¡Copiada!' : 'Copiar'}
            </button>
          </div>
        </div>
      </div>

      {/* MercadoPago Preferences Configuration Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-5"
      >
        <h3 className="text-base font-bold text-white">
          Configuración del Proceso de Pago
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Ambiente de Operación
            </label>
            <select
              value={form.mode}
              onChange={(e) =>
                setForm({
                  ...form,
                  mode: e.target.value as 'sandbox' | 'production',
                })
              }
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm font-semibold text-white focus:border-red-500 focus:outline-none"
            >
              <option value="sandbox">Sandbox (Modo Pruebas)</option>
              <option value="production">Producción (Pagos Reales CLP)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Public Key de MercadoPago (Opcional)
            </label>
            <input
              type="text"
              value={form.publicKey}
              onChange={(e) => setForm({ ...form, publicKey: e.target.value })}
              placeholder="APP_USR-... o TEST-..."
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 font-mono text-xs text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Nombre en Estado de Cuenta (máx. 22 caracteres)
            </label>
            <input
              type="text"
              maxLength={22}
              value={form.statementDescriptor}
              onChange={(e) =>
                setForm({ ...form, statementDescriptor: e.target.value })
              }
              placeholder="MASO GAMES"
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Máximo de Cuotas Permitidas
            </label>
            <select
              value={form.maxInstallments}
              onChange={(e) =>
                setForm({ ...form, maxInstallments: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
            >
              <option value={1}>1 cuota (sin cuotas)</option>
              <option value={3}>Hasta 3 cuotas</option>
              <option value={6}>Hasta 6 cuotas</option>
              <option value={12}>Hasta 12 cuotas</option>
            </select>
          </div>
        </div>

        <div className="space-y-3 border-t border-vault-border pt-4">
          <label className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
              className="h-4 w-4 rounded accent-[#009ee3]"
            />
            Habilitar pagos obligatorios con MercadoPago en toda la tienda
          </label>

          <label className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.binaryMode}
              onChange={(e) =>
                setForm({ ...form, binaryMode: e.target.checked })
              }
              className="h-4 w-4 rounded accent-[#009ee3]"
            />
            Modo Binario (aprobar o rechazar de inmediato, sin estados &quot;En revisión&quot;)
          </label>

          <label className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.excludeCashPayments}
              onChange={(e) =>
                setForm({ ...form, excludeCashPayments: e.target.checked })
              }
              className="h-4 w-4 rounded accent-[#009ee3]"
            />
            Excluir pagos en efectivo / ticket (solo tarjetas y saldo MercadoPago)
          </label>
        </div>

        {error && (
          <p className="rounded-lg bg-red-500/20 px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        )}
        {saved && (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            Configuración de MercadoPago guardada y aplicada al checkout.
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Guardar Configuración de Pagos
        </button>
      </form>
    </div>
  );
}
