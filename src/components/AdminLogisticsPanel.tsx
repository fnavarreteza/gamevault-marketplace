'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Clock,
  ExternalLink,
  Gavel,
  Loader2,
  Mail,
  Package,
  Plus,
  Printer,
  Save,
  Search,
  Send,
  Settings2,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { getDictionary } from '@/i18n/dictionaries';
import { getLocalizedText } from '@/i18n/get-localized';
import { formatDateTime } from '@/lib/format';
import {
  cancelExpiredPendingOrderAtomic,
  ORDER_PAYMENT_TIMEOUT_MS,
  updateOrderLogistics,
} from '@/lib/services/orders';
import { updateLogisticsSettings } from '@/lib/services/store-config';
import { CountdownTimer } from './CountdownTimer';
import {
  Locale,
  LogisticsSettings,
  Order,
  OrderStatus,
  ShippingMethod,
} from '@/types/marketplace';

interface AdminLogisticsPanelProps {
  orders: Order[];
  locale: Locale;
}

const ORDER_STATUSES: OrderStatus[] = [
  'PENDING_PAYMENT',
  'PAID',
  'PREPARING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function AdminLogisticsPanel({ orders, locale }: AdminLogisticsPanelProps) {
  const dict = getDictionary(locale);
  const { user } = useAuth();
  const { logisticsSettings, formatPrice } = useStoreConfig();

  const [subTab, setSubTab] = useState<'orders' | 'shipping_config' | 'notifications'>('orders');
  const [sweeping, setSweeping] = useState(false);
  const [sweepMsg, setSweepMsg] = useState<string | null>(null);

  // Multi-email notifications state
  const [newEmail, setNewEmail] = useState('');
  const [savingEmails, setSavingEmails] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [notifError, setNotifError] = useState<string | null>(null);

  // Orders filter & search
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');

  // Fulfillment modal state
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [orderStatus, setOrderStatus] = useState<OrderStatus>('SHIPPED');
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [dispatchNotes, setDispatchNotes] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  // Logistics & shipping rates state
  const [config, setConfig] = useState<LogisticsSettings>(logisticsSettings);
  const [couriersText, setCouriersText] = useState(
    logisticsSettings.couriers.join(', ')
  );
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSaved, setConfigSaved] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);

  useEffect(() => {
    setConfig(logisticsSettings);
    setCouriersText(logisticsSettings.couriers.join(', '));
  }, [logisticsSettings]);

  // Automatically cancel any PENDING_PAYMENT orders older than 15 minutes and restore stock
  const sweepExpiredOrders = async (showFeedback = false) => {
    const now = Date.now();
    const expired = orders.filter((o) => {
      if (o.status !== 'PENDING_PAYMENT') return false;
      const exp = o.expiresAt ?? o.createdAt + ORDER_PAYMENT_TIMEOUT_MS;
      return now >= exp;
    });

    if (expired.length === 0) {
      if (showFeedback) {
        setSweepMsg('No hay órdenes pendientes vencidas (+15 min).');
      }
      return;
    }

    setSweeping(true);
    let cancelledCount = 0;
    try {
      for (const order of expired) {
        const ok = await cancelExpiredPendingOrderAtomic(order.id);
        if (ok) cancelledCount++;
      }
      if (cancelledCount > 0 || showFeedback) {
        setSweepMsg(
          `Se cancelaron ${cancelledCount} orden(es) vencidas (+15 min) y se restauró el stock.`
        );
      }
    } finally {
      setSweeping(false);
    }
  };

  useEffect(() => {
    sweepExpiredOrders(false);
    const interval = setInterval(() => {
      sweepExpiredOrders(false);
    }, 30_000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders]);

  const notificationEmails = config.notificationEmails ?? [];

  const handleAddNotificationEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) return;
    if (notificationEmails.includes(clean)) {
      setNotifError('Ese correo ya está en la lista.');
      return;
    }

    setSavingEmails(true);
    setNotifError(null);
    setNotifFeedback(null);
    try {
      const updatedList = [...notificationEmails, clean];
      await updateLogisticsSettings({ ...config, notificationEmails: updatedList });
      setNewEmail('');
      setNotifFeedback(`Correo "${clean}" agregado a las notificaciones.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setNotifError(
        msg === 'FIREBASE_NOT_CONFIGURED'
          ? 'Configura Firebase en .env.local para guardar correos.'
          : `Error al guardar correo: ${msg}`
      );
    } finally {
      setSavingEmails(false);
    }
  };

  const handleRemoveNotificationEmail = async (emailToRemove: string) => {
    setSavingEmails(true);
    setNotifError(null);
    setNotifFeedback(null);
    try {
      const updatedList = notificationEmails.filter((e) => e !== emailToRemove);
      await updateLogisticsSettings({ ...config, notificationEmails: updatedList });
      setNotifFeedback(`Correo "${emailToRemove}" eliminado.`);
    } catch {
      setNotifError('No se pudo eliminar el correo.');
    } finally {
      setSavingEmails(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (notificationEmails.length === 0) return;
    setSendingTest(true);
    setNotifError(null);
    setNotifFeedback(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user) {
        headers.Authorization = `Bearer ${await user.getIdToken()}`;
      }
      const res = await fetch('/api/admin/test-notification', {
        method: 'POST',
        headers,
        body: JSON.stringify({ emails: notificationEmails }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        recipientsCount?: number;
      };
      if (!res.ok) {
        setNotifError(data.message || data.error || 'No se pudo enviar la prueba.');
      } else {
        setNotifFeedback(
          `✓ Correo de prueba enviado a ${data.recipientsCount} destinatario(s).`
        );
      }
    } catch {
      setNotifError('Error al enviar correo de prueba.');
    } finally {
      setSendingTest(false);
    }
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = {
      PAID: 0,
      PREPARING: 0,
      SHIPPED: 0,
      DELIVERED: 0,
      PENDING_PAYMENT: 0,
    };
    for (const o of orders) {
      c[o.status] = (c[o.status] || 0) + 1;
    }
    return c;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.buyerName.toLowerCase().includes(q) ||
        o.buyerEmail.toLowerCase().includes(q) ||
        getLocalizedText(o.listingTitle, locale).toLowerCase().includes(q) ||
        (o.trackingNumber || '').toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, search, locale]);

  const openFulfillmentModal = (order: Order) => {
    setEditingOrder(order);
    setOrderStatus(order.status === 'PAID' ? 'SHIPPED' : order.status);
    setCarrier(order.carrier || config.couriers[0] || 'Chilexpress');
    setTrackingNumber(order.trackingNumber || '');
    setTrackingUrl(order.trackingUrl || '');
    setDispatchNotes(order.dispatchNotes || '');
  };

  const handleSaveOrderFulfillment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setSavingOrder(true);
    try {
      await updateOrderLogistics(editingOrder.id, {
        status: orderStatus,
        carrier,
        trackingNumber,
        trackingUrl,
        dispatchNotes,
      });
      setEditingOrder(null);
    } finally {
      setSavingOrder(false);
    }
  };

  const handlePrintLabel = (order: Order) => {
    const title = getLocalizedText(order.listingTitle, locale);
    const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Etiqueta #${escapeHtml(order.id)}</title>
<style>
  body { font-family: Arial, sans-serif; padding: 24px; color: #111; max-width: 520px; margin: 0 auto; }
  .box { border: 2px solid #111; border-radius: 8px; padding: 18px; }
  h1 { margin: 0 0 4px; font-size: 20px; }
  .meta { font-size: 12px; color: #555; margin-bottom: 14px; }
  .section { border-top: 1px dashed #888; padding-top: 10px; margin-top: 10px; font-size: 14px; }
  .label { font-size: 11px; text-transform: uppercase; color: #555; font-weight: bold; }
</style></head><body>
<div class="box">
  <h1>MASO GAMES — Etiqueta de Despacho</h1>
  <div class="meta">Orden #${escapeHtml(order.id)} • ${escapeHtml(formatDateTime(order.createdAt, locale))}</div>
  <div class="section">
    <div class="label">Destinatario</div>
    <strong>${escapeHtml(order.buyerName)}</strong><br/>
    ${escapeHtml(order.shippingAddress.street)}<br/>
    ${escapeHtml(order.shippingAddress.city)}, ${escapeHtml(order.shippingAddress.state)} ${escapeHtml(order.shippingAddress.postalCode)}<br/>
    ${escapeHtml(order.shippingAddress.country || 'Chile')}<br/>
    Email: ${escapeHtml(order.buyerEmail)}
  </div>
  <div class="section">
    <div class="label">Contenido</div>
    ${escapeHtml(title)} × ${order.quantity}
  </div>
  <div class="section">
    <div class="label">Despacho / Tracking</div>
    Método: ${escapeHtml(order.shippingMethodName || 'Envío Estándar')}<br/>
    Courier: ${escapeHtml(order.carrier || 'Por asignar')}<br/>
    Tracking: <strong>${escapeHtml(order.trackingNumber || 'Pendiente')}</strong>
  </div>
</div>
<script>window.onload = () => window.print();</script>
</body></html>`;
    const win = window.open('', '_blank', 'width=620,height=640');
    if (win) {
      win.document.write(html);
      win.document.close();
    }
  };

  const updateMethod = (index: number, patch: Partial<ShippingMethod>) => {
    setConfig((prev) => ({
      ...prev,
      methods: prev.methods.map((m, i) => (i === index ? { ...m, ...patch } : m)),
    }));
  };

  const addShippingMethod = () => {
    setConfig((prev) => ({
      ...prev,
      methods: [
        ...prev.methods,
        {
          id: `envio-${Date.now()}`,
          name: 'Nuevo Método de Envío',
          description: '',
          costClp: 4990,
          estimatedDays: '2-3 días hábiles',
          isPickup: false,
          active: true,
        },
      ],
    }));
  };

  const removeShippingMethod = (index: number) => {
    setConfig((prev) => ({
      ...prev,
      methods: prev.methods.filter((_, i) => i !== index),
    }));
  };

  const handleSaveLogisticsConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigSaved(false);
    setConfigError(null);
    try {
      const couriers = couriersText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      await updateLogisticsSettings({ ...config, couriers });
      setConfigSaved(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setConfigError(
        msg === 'FIREBASE_NOT_CONFIGURED'
          ? 'Configura Firebase en .env.local para guardar tarifas de envío.'
          : `Error al guardar configuración logística: ${msg}`
      );
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('orders')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            subTab === 'orders'
              ? 'bg-red-600 text-white'
              : 'border border-vault-border bg-vault-card text-slate-300 hover:text-white'
          }`}
        >
          <Package className="h-4 w-4" />
          Gestión de Pedidos y Despachos ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('shipping_config')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            subTab === 'shipping_config'
              ? 'bg-red-600 text-white'
              : 'border border-vault-border bg-vault-card text-slate-300 hover:text-white'
          }`}
        >
          <Settings2 className="h-4 w-4" />
          Métodos, Tarifas y Couriers
        </button>
        <button
          type="button"
          onClick={() => setSubTab('notifications')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            subTab === 'notifications'
              ? 'bg-red-600 text-white'
              : 'border border-vault-border bg-vault-card text-slate-300 hover:text-white'
          }`}
        >
          <Bell className="h-4 w-4" />
          Notificaciones ({notificationEmails.length})
        </button>
      </div>

      {subTab === 'orders' ? (
        <div className="space-y-5">
          {/* Pipeline KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-vault-border bg-vault-card p-4">
              <p className="text-[11px] uppercase text-slate-400">Por Preparar</p>
              <p className="mt-1 text-2xl font-extrabold text-amber-400">
                {counts.PAID}
              </p>
            </div>
            <div className="rounded-xl border border-vault-border bg-vault-card p-4">
              <p className="text-[11px] uppercase text-slate-400">Preparando</p>
              <p className="mt-1 text-2xl font-extrabold text-sky-400">
                {counts.PREPARING}
              </p>
            </div>
            <div className="rounded-xl border border-vault-border bg-vault-card p-4">
              <p className="text-[11px] uppercase text-slate-400">Enviados</p>
              <p className="mt-1 text-2xl font-extrabold text-indigo-400">
                {counts.SHIPPED}
              </p>
            </div>
            <div className="rounded-xl border border-vault-border bg-vault-card p-4">
              <p className="text-[11px] uppercase text-slate-400">Entregados</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-400">
                {counts.DELIVERED}
              </p>
            </div>
          </div>

          {/* Search & Status Filter */}
          <div className="flex flex-col gap-3 rounded-2xl border border-vault-border bg-vault-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por orden, cliente, juego o tracking..."
                className="w-full rounded-xl border border-vault-border bg-vault-bg py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as OrderStatus | 'ALL')
              }
              className="rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
            >
              <option value="ALL">Todos los estados ({orders.length})</option>
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {dict.orderStatuses[st]}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={sweeping}
              onClick={() => sweepExpiredOrders(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
            >
              {sweeping ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
              Liberar Vencidas (+15m)
            </button>
          </div>

          {sweepMsg && (
            <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300">
              {sweepMsg}
            </p>
          )}

          {/* Orders List */}
          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-vault-border bg-vault-surface p-10 text-center text-sm text-slate-400">
              No hay pedidos que coincidan con los filtros actuales.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-vault-border bg-vault-card p-5 lg:flex-row lg:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-300">
                        #{order.id.slice(0, 12)}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          order.status === 'DELIVERED' || order.status === 'SHIPPED'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : order.status === 'PREPARING'
                            ? 'bg-sky-500/20 text-sky-300'
                            : order.status === 'CANCELLED'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {dict.orderStatuses[order.status]}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        {order.orderType === 'AUCTION_WIN' ? (
                          <Gavel className="h-3 w-3 text-amber-400" />
                        ) : (
                          <Package className="h-3 w-3 text-emerald-400" />
                        )}
                        {formatDateTime(order.createdAt, locale)}
                      </span>
                    </div>

                    <p className="text-sm font-bold text-white">
                      {getLocalizedText(order.listingTitle, locale)} (×{order.quantity})
                    </p>

                    <p className="text-xs text-slate-300">
                      <strong>{order.buyerName}</strong> ({order.buyerEmail}) —{' '}
                      {order.shippingAddress.street}, {order.shippingAddress.city},{' '}
                      {order.shippingAddress.state} {order.shippingAddress.postalCode}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      <span>
                        Envío:{' '}
                        <strong className="text-slate-200">
                          {order.shippingMethodName || 'Estándar'}
                        </strong>
                        {typeof order.shippingCost === 'number' && (
                          <> ({formatPrice(order.shippingCost, locale)})</>
                        )}
                      </span>
                      {order.mpPaymentId && (
                        <span className="font-mono text-[11px] text-sky-300">
                          MP #{order.mpPaymentId}
                        </span>
                      )}
                    </div>

                    {order.trackingNumber && (
                      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-300">
                        <Truck className="h-3.5 w-3.5" />
                        <span>
                          {order.carrier}:{' '}
                          <span className="font-mono">{order.trackingNumber}</span>
                        </span>
                        {order.trackingUrl &&
                          /^https?:\/\//i.test(order.trackingUrl) && (
                            <a
                              href={order.trackingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 underline"
                            >
                              Rastrear <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                      </div>
                    )}
                    {order.status === 'PENDING_PAYMENT' && (
                      <div className="pt-0.5">
                        <CountdownTimer
                          targetTimeMs={
                            order.expiresAt ??
                            order.createdAt + ORDER_PAYMENT_TIMEOUT_MS
                          }
                          endedLabel="Vencida (+15 min) — liberando stock..."
                          prefixLabel="Reserva expira en"
                          onExpire={() => sweepExpiredOrders(false)}
                        />
                      </div>
                    )}
                    {order.cancelReason && (
                      <p className="text-xs font-medium text-rose-300">
                        Motivo: {order.cancelReason}
                      </p>
                    )}
                    {order.dispatchNotes && (
                      <p className="text-xs italic text-slate-400">
                        Nota: {order.dispatchNotes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="mr-2 text-lg font-extrabold text-emerald-400">
                      {formatPrice(order.totalAmount, locale)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePrintLabel(order)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-vault-border bg-vault-surface px-3 py-2 text-xs font-semibold text-slate-200 hover:border-red-500"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Etiqueta
                    </button>
                    <button
                      type="button"
                      onClick={() => openFulfillmentModal(order)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500"
                    >
                      <Truck className="h-4 w-4" />
                      Gestionar Despacho
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : subTab === 'notifications' ? (
        /* Multi-Email Purchase Completion Notifications */
        <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600/20 text-red-400">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Notificaciones por Correo de Compras Completadas
                </h3>
                <p className="text-xs text-slate-400">
                  Agrega uno o múltiples correos electrónicos para recibir aviso automático cada vez que se apruebe una compra en MercadoPago.
                </p>
              </div>
            </div>

            {notificationEmails.length > 0 && (
              <button
                type="button"
                disabled={sendingTest}
                onClick={handleSendTestEmail}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
              >
                {sendingTest ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Enviar Correo de Prueba
              </button>
            )}
          </div>

          <form
            onSubmit={handleAddNotificationEmail}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              required
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="ventas@masogames.cl"
              className="flex-1 rounded-xl border border-vault-border bg-vault-bg px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingEmails}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-60"
            >
              {savingEmails ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Agregar Correo
            </button>
          </form>

          {notifFeedback && (
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              {notifFeedback}
            </p>
          )}
          {notifError && (
            <p className="rounded-lg bg-amber-500/15 border border-amber-500/30 px-3 py-2 text-xs text-amber-200">
              {notifError}
            </p>
          )}

          <div className="space-y-2 border-t border-vault-border pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Correos Destinatarios ({notificationEmails.length})
            </p>
            {notificationEmails.length === 0 ? (
              <p className="text-sm text-slate-400 py-2">
                Aún no hay correos configurados. Agrega uno arriba para recibir alertas de ventas.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {notificationEmails.map((email) => (
                  <span
                    key={email}
                    className="inline-flex items-center gap-2 rounded-full border border-vault-border bg-vault-surface px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <Mail className="h-3.5 w-3.5 text-red-400" />
                    {email}
                    <button
                      type="button"
                      disabled={savingEmails}
                      onClick={() => handleRemoveNotificationEmail(email)}
                      className="rounded-full p-0.5 text-slate-400 hover:bg-red-500/20 hover:text-red-400"
                      aria-label={`Eliminar ${email}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Shipping Methods, Rates & Couriers Config */
        <form onSubmit={handleSaveLogisticsConfig} className="space-y-6">
          <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-4">
            <h3 className="text-base font-bold text-white">
              Reglas Generales de Despacho y Retiro
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.freeShippingEnabled}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        freeShippingEnabled: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded accent-red-600"
                  />
                  Habilitar envío gratis sobre monto mínimo
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  disabled={!config.freeShippingEnabled}
                  value={config.freeShippingThresholdClp}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      freeShippingThresholdClp: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 font-mono text-sm text-white disabled:opacity-50"
                />
                <p className="text-[11px] text-slate-400">
                  Monto mínimo en CLP (ej. 150000 = $150.000 CLP)
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Couriers Habilitados (separados por coma)
                </label>
                <input
                  type="text"
                  value={couriersText}
                  onChange={(e) => setCouriersText(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Dirección / Instrucciones para Retiro en Tienda
              </label>
              <input
                type="text"
                value={config.pickupAddress}
                onChange={(e) =>
                  setConfig({ ...config, pickupAddress: e.target.value })
                }
                className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                Métodos y Tarifas de Envío (CLP)
              </h3>
              <button
                type="button"
                onClick={addShippingMethod}
                className="inline-flex items-center gap-1 rounded-xl border border-vault-border bg-vault-surface px-3 py-1.5 text-xs font-bold text-white hover:border-red-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar Método
              </button>
            </div>

            <div className="space-y-3">
              {config.methods.map((method, idx) => (
                <div
                  key={method.id}
                  className="rounded-xl border border-vault-border bg-vault-surface p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-4">
                      <label className="mb-1 block text-[11px] text-slate-400">
                        Nombre
                      </label>
                      <input
                        required
                        type="text"
                        value={method.name}
                        onChange={(e) =>
                          updateMethod(idx, { name: e.target.value })
                        }
                        className="w-full rounded-lg border border-vault-border bg-vault-bg px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] text-slate-400">
                        Costo ($ CLP)
                      </label>
                      <input
                        required
                        type="number"
                        min="0"
                        step="100"
                        value={method.costClp}
                        onChange={(e) =>
                          updateMethod(idx, {
                            costClp: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded-lg border border-vault-border bg-vault-bg px-2.5 py-2 font-mono text-xs text-white"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] text-slate-400">
                        Plazo Estimado
                      </label>
                      <input
                        type="text"
                        value={method.estimatedDays}
                        onChange={(e) =>
                          updateMethod(idx, { estimatedDays: e.target.value })
                        }
                        className="w-full rounded-lg border border-vault-border bg-vault-bg px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="flex items-end justify-end gap-2 sm:col-span-2">
                      <label className="flex items-center gap-1.5 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={method.active}
                          onChange={(e) =>
                            updateMethod(idx, { active: e.target.checked })
                          }
                          className="h-4 w-4 accent-red-600"
                        />
                        Activo
                      </label>
                      {config.methods.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeShippingMethod(idx)}
                          className="rounded-lg p-1.5 text-red-400 hover:bg-red-500/15"
                          aria-label="Eliminar método"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={method.description}
                    onChange={(e) =>
                      updateMethod(idx, { description: e.target.value })
                    }
                    placeholder="Descripción visible en el checkout..."
                    className="w-full rounded-lg border border-vault-border bg-vault-bg px-2.5 py-1.5 text-xs text-slate-300"
                  />
                </div>
              ))}
            </div>

            {configError && (
              <p className="rounded-lg bg-red-500/20 px-3 py-2 text-xs text-red-200">
                {configError}
              </p>
            )}
            {configSaved && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Configuración de envíos y tarifas guardada.
              </p>
            )}

            <button
              type="submit"
              disabled={savingConfig}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              {savingConfig ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Guardar Tarifas y Envíos
            </button>
          </div>
        </form>
      )}

      {/* Order Fulfillment Modal */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-vault-border bg-vault-surface p-6">
            <div className="flex items-center justify-between border-b border-vault-border pb-3">
              <h3 className="text-base font-bold text-white">
                Gestionar Despacho #{editingOrder.id.slice(0, 10)}
              </h3>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveOrderFulfillment} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Estado del Pedido
                </label>
                <select
                  value={orderStatus}
                  onChange={(e) => setOrderStatus(e.target.value as OrderStatus)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {dict.orderStatuses[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Courier / Transporte
                </label>
                <select
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 text-sm text-white"
                >
                  {config.couriers.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Número de Seguimiento (Tracking)
                </label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="ej. 990123456789"
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2.5 font-mono text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  URL de Seguimiento (Opcional)
                </label>
                <input
                  type="url"
                  value={trackingUrl}
                  onChange={(e) => setTrackingUrl(e.target.value)}
                  placeholder="https://www.chilexpress.cl/..."
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Notas de Despacho
                </label>
                <textarea
                  rows={2}
                  value={dispatchNotes}
                  onChange={(e) => setDispatchNotes(e.target.value)}
                  placeholder="Ej. Entregado en sucursal Chilexpress Providencia..."
                  className="w-full rounded-xl border border-vault-border bg-vault-bg px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="rounded-xl border border-vault-border px-4 py-2 text-sm text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingOrder}
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                >
                  {savingOrder ? 'Guardando...' : 'Guardar Despacho'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
