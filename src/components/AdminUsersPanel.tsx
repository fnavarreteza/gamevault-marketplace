'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Search,
  ShieldCheck,
  ShieldOff,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { formatDateTime } from '@/lib/format';
import {
  promoteUserByEmail,
  subscribeToAllUsers,
  updateUserRole,
} from '@/lib/services/users';
import { Locale, UserProfile } from '@/types/marketplace';

export function AdminUsersPanel({ locale }: { locale: Locale }) {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [submittingEmail, setSubmittingEmail] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeToAllUsers(setUsers);
    return () => unsub();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, search]);

  const adminCount = users.filter((u) => u.role === 'admin').length;

  const handlePromoteByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setSubmittingEmail(true);
    setError(null);
    setFeedback(null);

    try {
      await promoteUserByEmail(emailInput.trim());
      setFeedback(`¡${emailInput.trim()} ahora es administrador!`);
      setEmailInput('');
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'USER_NOT_FOUND') {
        setError(
          'Usuario no encontrado. Esa persona debe iniciar sesión en la tienda al menos una vez primero.'
        );
      } else if (code === 'FIREBASE_NOT_CONFIGURED') {
        setError('Configura Firebase en .env.local para administrar roles.');
      } else {
        setError('No se pudo promover al usuario.');
      }
    } finally {
      setSubmittingEmail(false);
    }
  };

  const handleToggleRole = async (target: UserProfile) => {
    if (target.uid === currentUser?.uid) return;
    const nextRole = target.role === 'admin' ? 'buyer' : 'admin';
    setBusyUid(target.uid);
    setError(null);
    setFeedback(null);
    try {
      await updateUserRole(target.uid, nextRole);
      setFeedback(
        nextRole === 'admin'
          ? `${target.email} promovido a Administrador.`
          : `${target.email} cambiado a Comprador.`
      );
    } catch {
      setError('Error al actualizar el rol.');
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Promote by Email Card */}
      <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-red-400" />
          <h2 className="text-lg font-bold text-white">
            Agregar Nuevo Administrador
          </h2>
        </div>
        <p className="text-xs text-slate-400">
          Ingresa el correo electrónico de un usuario registrado en la tienda para otorgarle permisos completos de administrador.
        </p>

        <form onSubmit={handlePromoteByEmail} className="flex flex-col gap-3 sm:flex-row">
          <input
            required
            type="email"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="admin@ejemplo.com"
            className="flex-1 rounded-xl border border-vault-border bg-vault-bg px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submittingEmail}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-60"
          >
            {submittingEmail ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            Hacer Administrador
          </button>
        </form>

        {feedback && (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            {feedback}
          </p>
        )}
        {error && (
          <p className="rounded-lg bg-red-500/20 px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        )}
      </div>

      {/* Registered Users List */}
      <div className="rounded-2xl border border-vault-border bg-vault-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Usuarios Registrados ({users.length})
            </h2>
            <p className="text-xs text-slate-400">
              {adminCount} administrador(es) activos
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar usuario..."
              className="w-full rounded-xl border border-vault-border bg-vault-bg py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
            />
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            No se encontraron usuarios registrados.
          </p>
        ) : (
          <div className="space-y-2">
            {filteredUsers.map((u) => {
              const isSelf = u.uid === currentUser?.uid;
              const isUserAdmin = u.role === 'admin';
              return (
                <div
                  key={u.uid}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-vault-border bg-vault-surface px-4 py-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">
                        {u.displayName}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          isUserAdmin
                            ? 'bg-red-600 text-white'
                            : 'bg-slate-700 text-slate-200'
                        }`}
                      >
                        {isUserAdmin ? 'Admin' : 'Comprador'}
                      </span>
                      {isSelf && (
                        <span className="text-[11px] font-semibold text-emerald-400">
                          (Tú)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">
                      {u.email} • {formatDateTime(u.createdAt, locale)}
                    </p>
                  </div>

                  {!isSelf && (
                    <button
                      type="button"
                      disabled={busyUid === u.uid}
                      onClick={() => handleToggleRole(u)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                        isUserAdmin
                          ? 'border border-red-500/40 text-red-400 hover:bg-red-500/15'
                          : 'bg-emerald-600 text-white hover:bg-emerald-500'
                      }`}
                    >
                      {busyUid === u.uid ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isUserAdmin ? (
                        <ShieldOff className="h-3.5 w-3.5" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      {isUserAdmin ? 'Quitar Admin' : 'Hacer Admin'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
