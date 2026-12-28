import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function RouteProtegee({ children }) {
  const [chargement, setChargement] = useState(true);
  const [session, setSession] = useState(null);
  const location = useLocation();

  useEffect(() => {
    let actif = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!actif) return;
      setSession(data.session ?? null);
      setChargement(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nouvelleSession) => {
      if (!actif) return;
      setSession(nouvelleSession ?? null);
      setChargement(false);
    });

    return () => {
      actif = false;
      subscription.unsubscribe();
    };
  }, []);

  if (chargement) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-slate-600 text-sm">
        Vérification de votre session...
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}