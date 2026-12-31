import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const destination = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [erreur, setErreur] = useState('');
  const [infoReset, setInfoReset] = useState('');

  const handleConnexion = async (e) => {
    e.preventDefault();
    setErreur('');
    setInfoReset('');
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setLoading(false);
    if (error) {
      setErreur('Identifiants invalides ou compte non confirmé.');
      return;
    }

    navigate(destination, { replace: true });
  };

  const handleMotDePasseOublie = async () => {
    setErreur('');
    setInfoReset('');

    if (!email.trim()) {
      setErreur('Saisissez votre adresse e-mail puis cliquez sur "Mot de passe oublié ?".');
      return;
    }

    setResetLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setResetLoading(false);

    if (error) {
      setErreur("Impossible d'envoyer l'e-mail de réinitialisation : " + error.message);
      return;
    }

    setInfoReset(
      'Si un compte existe avec cet e-mail, un lien de réinitialisation vient d’être envoyé.'
    );
  };

  return (
    <div className="min-h-screen bg-slate-50/80 text-slate-900 flex flex-col justify-between p-4 sm:p-6">
      <header className="max-w-7xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-sm shadow-sm">
            SC
          </div>
          <div>
            <span className="text-sm font-bold tracking-tight text-slate-900 block">
              Suivi Courtage
            </span>
            <span className="text-[11px] text-slate-500 block">
              Portail professionnel des courtiers
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <span className="inline-flex items-center rounded-lg bg-blue-50 border border-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
              Espace Courtier
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Connexion</h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Accédez à votre espace de pilotage des dossiers de financement et au suivi client.
            </p>
          </div>

          {erreur && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {erreur}
            </div>
          )}

          {infoReset && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700">
              {infoReset}
            </div>
          )}

          <form onSubmit={handleConnexion} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Adresse e-mail
              </label>
              <input
                type="email"
                required
                placeholder="courtier@cabinet.fr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-slate-200 bg-slate-50 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600 transition"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Mot de passe
                </label>
                <button
                  type="button"
                  onClick={handleMotDePasseOublie}
                  disabled={resetLoading}
                  className="text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline disabled:opacity-50"
                >
                  {resetLoading ? 'Envoi...' : 'Mot de passe oublié ?'}
                </button>
              </div>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-slate-200 bg-slate-50 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600 transition"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-700 text-white rounded-xl py-2.5 text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 shadow-sm transition"
            >
              {loading ? 'Connexion en cours...' : 'Se connecter'}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 text-center">
            <p className="text-[11px] text-slate-400">
              Accès réservé aux courtiers et mandataires enregistrés.
            </p>
          </div>
        </div>
      </main>

      <footer className="max-w-7xl w-full mx-auto text-center text-[11px] text-slate-400">
        Suivi Courtage — Espace sécurisé
      </footer>
    </div>
  );
}