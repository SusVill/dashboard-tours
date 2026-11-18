import React, { useState } from 'react';
import { Eye, EyeOff, LoaderCircle, Lock, User } from 'lucide-react';
import { api, setToken } from '@/lib/api';

export default function Login({ onLoginSuccess }) {
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [verPassword, setVerPassword] = useState(false);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      const data = await api('/api/auth/login', { method: 'POST', body: { usuario, password } });
      setToken(data.token);
      onLoginSuccess(data.usuario);
    } catch (err) {
      setError(err.message);
      setPassword('');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-marino-950 text-white flex items-center justify-center p-4 relative overflow-hidden">
      {/* Fondo decorativo */}
      <div className="pointer-events-none absolute -top-40 -left-40 h-[28rem] w-[28rem] rounded-full bg-verde-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[28rem] w-[28rem] rounded-full bg-celeste-500/10 blur-3xl" />

      <div className="relative w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          {/* Logo completo oficial: ícono de los Arcos + fonograma */}
          <h1 className="sr-only">Mismaloya Xtreme</h1>
          <img src="/marca/logo-completo.svg" alt="" className="w-56 h-auto mb-5" />
          <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-marino-300">Dashboard analítico de ventas</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-marino-900/80 backdrop-blur border border-marino-800 rounded-2xl p-6 shadow-2xl space-y-4">
          <div>
            <label htmlFor="usuario" className="block text-xs font-medium text-marino-400 mb-1.5">Usuario</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-marino-500" />
              <input
                id="usuario"
                autoComplete="username"
                autoFocus
                required
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-marino-950 border border-marino-800 rounded-xl text-sm placeholder:text-marino-600 focus:outline-none focus:ring-2 focus:ring-verde-500/40 focus:border-verde-500"
                placeholder="tu.usuario"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-medium text-marino-400 mb-1.5">Contraseña</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-marino-500" />
              <input
                id="password"
                type={verPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-10 py-2.5 bg-marino-950 border border-marino-800 rounded-xl text-sm placeholder:text-marino-600 focus:outline-none focus:ring-2 focus:ring-verde-500/40 focus:border-verde-500"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setVerPassword((v) => !v)}
                aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-marino-500 hover:text-white"
              >
                {verPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-300 bg-red-950/50 border border-red-900/60 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={cargando}
            className="w-full py-2.5 bg-verde-500 hover:bg-verde-400 text-marino-950 disabled:opacity-60 disabled:cursor-not-allowed font-semibold rounded-xl text-sm transition-colors flex items-center justify-center gap-2"
          >
            {cargando && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {cargando ? 'Verificando…' : 'Iniciar sesión'}
          </button>
        </form>

        <p className="text-center text-xs text-marino-600 mt-6">Acceso exclusivo para personal autorizado</p>
      </div>
    </div>
  );
}
