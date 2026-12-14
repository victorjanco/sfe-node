import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Moon, ReceiptText, Sun, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiPost, apiGet } from '../api/client';
import { BranchOffice, PointSale } from '../types';
import { Alert, Button } from './ui';

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 shadow-theme-xs transition focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/15 disabled:cursor-not-allowed disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:disabled:bg-gray-800';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

export function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [branchOfficeId, setBranchOfficeId] = useState<number | ''>('');
  const [pointSaleId, setPointSaleId] = useState<number | ''>('');
  const [branches, setBranches] = useState<BranchOffice[]>([]);
  const [pointSales, setPointSales] = useState<PointSale[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'login' | 'pointSale'>('login');

  useEffect(() => {
    const loadBranches = async () => {
      try {
        const data = await apiGet<BranchOffice[]>('/branch_office/get_list_enabled');
        setBranches(data);
        if (data.length > 0 && !branchOfficeId) {
          setBranchOfficeId(data[0].id);
        }
      } catch (err) {
        console.error('Error loading branches:', err);
      }
    };
    loadBranches();
  }, []);

  useEffect(() => {
    if (branchOfficeId && step === 'pointSale') {
      const loadPointSales = async () => {
        try {
          const data = await apiGet<PointSale[]>(`/siat/punto_venta/sucursal/${branchOfficeId}`);
          setPointSales(data);
          if (data.length > 0 && !pointSaleId) {
            setPointSaleId(data[0].id);
          }
        } catch (err) {
          console.error('Error loading point sales:', err);
        }
      };
      loadPointSales();
    }
  }, [branchOfficeId, step]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiPost<{ accessToken: string; user: any }>('/auth/login', {
        username,
        password,
        branchOfficeId: branchOfficeId ? Number(branchOfficeId) : undefined,
        pointSaleId: step === 'pointSale' && pointSaleId ? Number(pointSaleId) : undefined,
      });

      if (step === 'login') {
        // Step 1: Login successful, save token and show point of sale selection
        localStorage.setItem('token', res.accessToken);
        setStep('pointSale');
        setLoading(false);
      } else {
        // Step 2: Point of sale selected, complete login
        login(res.accessToken, res.user, res.user.branchOfficeId || branchOfficeId, Number(pointSaleId));
        navigate('/');
      }
    } catch (err: any) {
      setError(
        err?.payload?.message ||
          err?.response?.data?.message ||
          err?.message ||
          'Error al iniciar sesión',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBranchChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value === '' ? '' : Number(e.target.value);
    setBranchOfficeId(value);
    setPointSaleId('');
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-gray-50 px-4 py-10 dark:bg-gray-950">
      <button
        type="button"
        onClick={toggleTheme}
        title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        aria-label="Cambiar tema"
        className="fixed right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 shadow-theme-xs transition hover:bg-gray-100 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800"
      >
        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-7 shadow-theme-md dark:border-gray-800 dark:bg-gray-900 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500 text-white shadow-theme-sm">
            <ReceiptText className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            SFE Facturación
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {step === 'pointSale'
              ? 'Seleccione el punto de venta para iniciar'
              : 'Ingrese sus credenciales para continuar'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <Alert variant="error" message={error} />}

          {step === 'pointSale' ? (
            <>
              <div>
                <label htmlFor="branchOffice" className={labelClass}>
                  Sucursal
                </label>
                <select
                  id="branchOffice"
                  value={branchOfficeId}
                  onChange={handleBranchChange}
                  disabled
                  required
                  className={inputClass}
                >
                  <option value="">Seleccionar sucursal</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name} ({branch.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pointSale" className={labelClass}>
                  Punto de Venta
                </label>
                <select
                  id="pointSale"
                  value={pointSaleId}
                  onChange={(e) =>
                    setPointSaleId(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  required
                  className={inputClass}
                >
                  <option value="">Seleccionar punto de venta</option>
                  {pointSales.map((ps) => (
                    <option key={ps.id} value={ps.id}>
                      {ps.pointSaleName} ({ps.pointSaleCode})
                    </option>
                  ))}
                </select>
              </div>

              <Button type="submit" disabled={loading} className="w-full py-2.5">
                {loading ? 'Iniciando...' : 'Continuar'}
              </Button>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="username" className={labelClass}>
                  Usuario
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    autoFocus
                    placeholder="Nombre de usuario"
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className={labelClass}>
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="branchOffice" className={labelClass}>
                  Sucursal
                </label>
                <select
                  id="branchOffice"
                  value={branchOfficeId}
                  onChange={(e) =>
                    setBranchOfficeId(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  required
                  className={inputClass}
                >
                  <option value="">Seleccionar sucursal</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name} ({branch.code})
                    </option>
                  ))}
                </select>
              </div>

              <Button type="submit" disabled={loading} className="w-full py-2.5">
                {loading ? 'Iniciando...' : 'Ingresar'}
              </Button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
