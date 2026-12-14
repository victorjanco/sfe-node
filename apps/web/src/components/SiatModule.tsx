import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, Plus, RefreshCw, Trash2, Upload, Wifi } from 'lucide-react';
import { apiGet, apiPost, apiPut, apiDelete } from '../api/client';
import { SignificantEventList } from './SignificantEventList';
import { ContingencyList } from './ContingencyList';
import { formatDateBO } from '../utils/format';
import { Alert, Badge, Button, ComponentCard, Modal } from './ui';
import { cn } from '../utils/cn';

interface SyncResponse {
  transaccion: boolean;
  mensaje?: string;
  codigos?: any[];
  actividades?: any[];
  productos?: any[];
  leyendas?: any[];
  mensajes?: { codigo?: string; descripcion?: string }[];
}

interface Cuis {
  id: number;
  code: string;
  startDate: string;
  effectiveDate: string;
  transaction: boolean;
  state: number;
  pointSaleId: number;
  branchOfficeId: number;
  pointSale?: { pointSaleName: string };
  branchOffice?: { name: string };
}

interface Cufd {
  id: number;
  code: string;
  controlCode: string;
  address: string;
  startDate: string;
  effectiveDate: string;
  effectiveDate2: string;
  effectiveDate3: string;
  transaction: boolean;
  state: number;
  state2: number;
  state3: number;
  cuisId: number;
  pointSaleId: number;
  branchOfficeId: number;
  cuis?: Cuis;
  pointSale?: { pointSaleName: string };
  branchOffice?: { name: string };
}

interface PointSale {
  id: number;
  pointSaleCode: number;
  pointSaleName: string;
  description?: string;
  pointSaleTypeName: string;
  state: number;
  pointSaleTypeId?: number;
  branchOfficeId: number;
  branchOffice?: { name: string };
}

interface BranchOffice {
  id: number;
  name: string;
  code: number;
}

interface PointSaleType {
  id: number;
  classifierCode: string;
  description: string;
}

interface Company {
  id: number;
  name: string;
  nameCompany: string;
  nit: string;
  environmentCode: number;
  modalityCode: number;
  systemCode: string;
}

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-theme-xs transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:disabled:bg-gray-800';

const labelClass =
  'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400';

const sectionTitleClass = 'text-sm font-semibold text-gray-800 dark:text-white/90';

const thClass =
  'px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400';

const tdClass = 'px-4 py-3 text-gray-700 dark:text-gray-300';

const codeClass =
  'rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-700 dark:bg-white/10 dark:text-gray-300';

const tableWrapClass = 'overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800';

function Field({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <span className={labelClass}>{label}</span>
      {children}
    </div>
  );
}

export function SiatModule() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'cuis' | 'cufd' | 'puntos-venta' | 'catalogos' | 'token' | 'certificados' | 'significant-events' | 'contingencia'>('cuis');
  const [cuisList, setCuisList] = useState<Cuis[]>([]);
  const [cufdList, setCufdList] = useState<Cufd[]>([]);
  const [pointsSale, setPointsSale] = useState<PointSale[]>([]);
  const [branches, setBranches] = useState<BranchOffice[]>([]);
  const [pointSaleTypes, setPointSaleTypes] = useState<PointSaleType[]>([]);
  const [tokens, setTokens] = useState<any[]>([]);
  const [certificados, setCertificados] = useState<{ directorio: string; certificados: any[]; empresa?: any } | null>(null);
  const [certificadoFile, setCertificadoFile] = useState<File | null>(null);
  const [clavePrivadaFile, setClavePrivadaFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingItem, setEditingItem] = useState<any>(null);
  const [company, setCompany] = useState<Company | null>(null);
const [formData, setFormData] = useState<{
    // CUIS
    code: string;
    startDate: string;
    effectiveDate: string;
    pointSaleId: string;
    branchOfficeId: string;
    // CUFD
    cuisId: string;
    controlCode: string;
    address: string;
    effectiveDate2: string;
    effectiveDate3: string;
    // Point Sale
    pointSaleCode: string;
    pointSaleName: string;
    pointSaleTypeId: string;
    description: string;
    // Token
    tokenValue: string;
    version: string;
    tokenEndDate: string;
  }>({
    // CUIS
    code: '',
    startDate: '',
    effectiveDate: '',
    pointSaleId: '',
    branchOfficeId: '',
    // CUFD
    cuisId: '',
    controlCode: '',
    address: '',
    effectiveDate2: '',
    effectiveDate3: '',
    // Point Sale
    pointSaleCode: '0',
    pointSaleName: '',
    pointSaleTypeId: '',
    description: '',
    // Token
    tokenValue: '',
    version: '2',
    tokenEndDate: '',
  });

  const [catalogTab, setCatalogTab] = useState('activity');
  const [catalogData, setCatalogData] = useState<any[]>([]);
  const [catalogCounts, setCatalogCounts] = useState<Record<string, number>>({});

  const CATALOGS = [
    { key: 'activity', label: 'Actividades', url: '/catalog/activity/get_list_enabled', cols: ['caebCode', 'description', 'activityType'] },
    { key: 'point_sale_type', label: 'Tipos Punto Venta', url: '/catalog/point_sale_type/get_list_enabled', cols: ['classifierCode', 'description'] },
    { key: 'sector_document', label: 'Documentos Sector', url: '/catalog/sector_document/get_list_enabled', cols: ['classifierCode', 'description'] },
    { key: 'products_services', label: 'Productos/Servicios', url: '/catalog/products_services/get_list_enabled', cols: ['activityCode', 'productCode', 'productDescription'] },
    { key: 'legend', label: 'Leyendas Factura', url: '/catalog/legend/get_list_enabled', cols: ['activityCode', 'legendDescription'] },
    { key: 'sector_document_activity', label: 'Actividades Doc. Sector', url: '/catalog/sector_document_activity/get_list_enabled', cols: ['activityCode', 'sectorDocumentCode', 'sectorDocumentType'] },
    { key: 'unit_measure', label: 'Unidades Medida', url: '/catalog/unit_measure/get_list_enabled', cols: ['classifierCode', 'description'] },
    { key: 'identity_document_type', label: 'Tipos Doc. Identidad', url: '/catalog/identity_document_type/get_list_enabled', cols: ['classifierCode', 'description'] },
    { key: 'payment_method_type', label: 'MÃ©todos Pago', url: '/catalog/payment_method_type/get_list_enabled', cols: ['classifierCode', 'description'] },
    { key: 'currency', label: 'Monedas', url: '/catalog/currency/get_list_enabled', cols: ['classifierCode', 'description'] },
    { key: 'reason_cancellation', label: 'Motivos AnulaciÃ³n', url: '/catalog/reason_cancellation/get_list_enabled', cols: ['classifierCode', 'description'] },
    { key: 'type_invoice_document', label: 'Tipos Factura', url: '/catalog/type_invoice_document/get_list_enabled', cols: ['classifierCode', 'description'] },
    { key: 'reason_event', label: 'Motivos Evento', url: '/catalog/reason_event/get_list_enabled', cols: ['classifierCode', 'description'] },
  ];

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (tab === 'cuis') loadCuis();
    else if (tab === 'cufd') { loadCufd(); loadCuis(); loadPointsSale(); }
    else if (tab === 'puntos-venta') loadPointsSale();
    else if (tab === 'token') loadTokens();
    else if (tab === 'certificados') loadCertificados();
    else if (tab === 'catalogos') {
      loadAllCatalogCounts();
      loadCatalog(catalogTab);
    }
  }, [tab, catalogTab]);

  useEffect(() => {
    const loadCompany = async () => {
      try {
        const data = await apiGet<Company>('/company/get_company');
        setCompany(data);
      } catch (err: any) {
        console.error('Error loading company:', err);
      }
    };
    loadCompany();
  }, []);

  const loadInitialData = async () => {
    try {
      const [branchesData, typesData] = await Promise.all([
        apiGet<BranchOffice[]>('/branch_office/get_list_enabled'),
        apiGet<PointSaleType[]>('/catalog/point_sale_type/get_list_enabled'),
      ]);
      setBranches(branchesData);
      setPointSaleTypes(typesData);
    } catch (err: any) {
      setError('Error al cargar datos iniciales');
    }
  };

  const loadCuis = async () => {
    setLoading(true);
    try {
      const data = await apiGet<Cuis[]>('/catalog/cuis/get_list_enabled');
      setCuisList(data);
    } catch (err: any) {
      setError(err.message || 'Error al cargar CUIS');
    } finally {
      setLoading(false);
    }
  };

  const loadCufd = async () => {
    setLoading(true);
    try {
      const data = await apiGet<Cufd[]>('/catalog/cufd/get_list_enabled');
      setCufdList(data);
    } catch (err: any) {
      setError(err.message || 'Error al cargar CUFD');
    } finally {
      setLoading(false);
    }
  };

  const loadPointsSale = async () => {
    setLoading(true);
    try {
      const data = await apiGet<PointSale[]>('/catalog/point_sale/get_list_enabled');
      setPointsSale(data);
    } catch (err: any) {
      setError(err.message || 'Error al cargar Puntos de Venta');
    } finally {
      setLoading(false);
    }
  };

  const loadTokens = async () => {
    setLoading(true);
    try {
      const data = await apiGet<any[]>('/token');
      setTokens(data);
    } catch (err: any) {
      setError(err.message || 'Error al cargar Tokens');
    } finally {
      setLoading(false);
    }
  };

  const loadCertificados = async () => {
    setLoading(true);
    try {
      const data = await apiGet<any>('/siat/certificados');
      setCertificados(data);
    } catch (err: any) {
      setError(err.message || 'Error al verificar certificados');
    } finally {
      setLoading(false);
    }
  };

  const handleSubirCertificados = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certificadoFile && !clavePrivadaFile) {
      setError('Seleccione al menos un archivo');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const fd = new FormData();
      if (certificadoFile) fd.append('certificado', certificadoFile);
      if (clavePrivadaFile) fd.append('clavePrivada', clavePrivadaFile);
      const token = localStorage.getItem('token');
      const res = await fetch('/api/siat/certificados', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || `Error ${res.status}`);
      alert(data.mensaje || 'Certificados registrados');
      setCertificadoFile(null);
      setClavePrivadaFile(null);
      loadCertificados();
    } catch (err: any) {
      setError(err.message || 'Error al registrar certificados');
    } finally {
      setLoading(false);
    }
  };

  const loadCatalog = async (key: string) => {
    const cat = CATALOGS.find(c => c.key === key);
    if (!cat) return;
    setLoading(true);
    try {
      const data = await apiGet<any[]>(cat.url);
      setCatalogData(data);
    } catch (err: any) {
      setError(err.message || `Error al cargar ${cat.label}`);
    } finally {
      setLoading(false);
    }
  };

  const loadAllCatalogCounts = async () => {
    try {
      const counts: Record<string, number> = {};
      for (const cat of CATALOGS) {
        try {
          const data = await apiGet<any[]>(cat.url);
          counts[cat.key] = data.length;
        } catch {
          counts[cat.key] = 0;
        }
      }
      setCatalogCounts(counts);
    } catch (err: any) {
      console.error('Error cargando conteos', err);
    }
  };

  const openCreateModal = (type: string) => {
    setModalMode('create');
    setEditingItem(null);
    setFormData({
      code: '',
      startDate: new Date().toISOString().split('T')[0],
      effectiveDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      pointSaleId: '',
      branchOfficeId: String(branches[0]?.id || ''),
      cuisId: '',
      controlCode: '',
      address: (branches[0] as any)?.address || '',
      effectiveDate2: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      effectiveDate3: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString().split('T')[0],
      pointSaleCode: '0',
      pointSaleName: '',
      pointSaleTypeId: String(pointSaleTypes[0]?.id || ''),
      description: '',
      tokenValue: '',
      version: '2',
      tokenEndDate: '',
    });
    setShowModal(true);
  };

  const openEditModal = (item: any) => {
    setModalMode('edit');
    setEditingItem(item);
    if (tab === 'cuis') {
      setFormData({
        code: item.code,
        startDate: item.startDate?.split('T')[0] || '',
        effectiveDate: item.effectiveDate?.split('T')[0] || '',
        pointSaleId: item.pointSaleId || '',
        branchOfficeId: item.branchOfficeId || '',
        cuisId: '',
        controlCode: '',
        address: '',
        effectiveDate2: '',
        effectiveDate3: '',
        pointSaleCode: '0',
        pointSaleName: '',
        pointSaleTypeId: '',
        description: '',
        tokenValue: '',
        version: '2',
        tokenEndDate: '',
      });
    } else if (tab === 'cufd') {
      setFormData({
        code: item.code,
        startDate: item.startDate?.split('T')[0] || '',
        effectiveDate: item.effectiveDate?.split('T')[0] || '',
        effectiveDate2: item.effectiveDate2?.split('T')[0] || '',
        effectiveDate3: item.effectiveDate3?.split('T')[0] || '',
        controlCode: item.controlCode,
        address: item.address,
        cuisId: item.cuisId || '',
        pointSaleId: item.pointSaleId || '',
        branchOfficeId: item.branchOfficeId || '',
        pointSaleCode: '0',
        pointSaleName: '',
        pointSaleTypeId: '',
        description: '',
        tokenValue: '',
        version: '2',
        tokenEndDate: '',
      });
    } else if (tab === 'puntos-venta') {
      setFormData({
        pointSaleCode: item.pointSaleCode,
        pointSaleName: item.pointSaleName,
        pointSaleTypeId: item.pointSaleTypeId || '',
        description: item.description || '',
        branchOfficeId: item.branchOfficeId || '',
        pointSaleId: '', // Add required field
        code: '',
        startDate: '',
        effectiveDate: '',
        effectiveDate2: '',
        effectiveDate3: '',
        controlCode: '',
        address: '',
        cuisId: '',
        tokenValue: '',
        version: '2',
        tokenEndDate: '',
      });
    } else if (tab === 'token') {
      setFormData({
        tokenValue: item.value,
        version: String(item.version ?? 2),
        tokenEndDate: item.endDate?.split('T')[0] || '',
        code: '',
        startDate: '',
        effectiveDate: '',
        effectiveDate2: '',
        effectiveDate3: '',
        controlCode: '',
        address: '',
        cuisId: '',
        pointSaleId: '',
        branchOfficeId: '',
        pointSaleCode: '0',
        pointSaleName: '',
        pointSaleTypeId: '',
        description: '',
      });
    }
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (tab === 'cuis') {
        if (modalMode === 'create') {
          await apiPost('/siat/cuis', {
            point_sale_id: Number(formData.pointSaleId),
            branch_office_id: Number(formData.branchOfficeId),
          });
        } else {
          await apiPut(`/siat/cuis/${editingItem.id}`, {
            point_sale_id: Number(formData.pointSaleId),
            branch_office_id: Number(formData.branchOfficeId),
          });
        }
        loadCuis();
      } else if (tab === 'cufd') {
        if (modalMode === 'create') {
          await apiPost('/siat/cufd', {
            cuis_id: Number(formData.cuisId),
            point_sale_id: Number(formData.pointSaleId),
            branch_office_id: Number(formData.branchOfficeId),
          });
        } else {
          await apiPut(`/siat/cufd/${editingItem.id}`, {
            cuis_id: Number(formData.cuisId),
            point_sale_id: Number(formData.pointSaleId),
            branch_office_id: Number(formData.branchOfficeId),
          });
        }
        loadCufd();
      } else if (tab === 'puntos-venta') {
        if (modalMode === 'create') {
          await apiPost('/catalog/point_sale/store', {
            ...formData,
            pointSaleCode: Number(formData.pointSaleCode),
            pointSaleTypeId: Number(formData.pointSaleTypeId),
            branchOfficeId: Number(formData.branchOfficeId),
            state: 1,
          });
        } else {
          await apiPut(`/catalog/point_sale/update`, {
            ...formData,
            id: editingItem.id,
            pointSaleCode: Number(formData.pointSaleCode),
            pointSaleTypeId: Number(formData.pointSaleTypeId),
            branchOfficeId: Number(formData.branchOfficeId),
          });
        }
        loadPointsSale();
      } else if (tab === 'token') {
        if (modalMode === 'create') {
          await apiPost('/token/store', {
            value: formData.tokenValue,
            version: Number(formData.version),
            endDate: formData.tokenEndDate ? new Date(formData.tokenEndDate).toISOString() : undefined,
          });
        } else {
          await apiPut('/token/update', {
            id: editingItem.id,
            value: formData.tokenValue,
            version: Number(formData.version),
            endDate: formData.tokenEndDate ? new Date(formData.tokenEndDate).toISOString() : undefined,
          });
        }
        loadTokens();
      }
      setShowModal(false);
    } catch (err: any) {
      setError(err.message || 'Error al guardar');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Â¿Eliminar este registro?')) return;
    try {
      if (tab === 'cuis') {
        await apiDelete(`/siat/cuis/${id}`);
        loadCuis();
      } else if (tab === 'cufd') {
        await apiDelete(`/siat/cufd/${id}`);
        loadCufd();
      } else if (tab === 'puntos-venta') {
        await apiDelete(`/catalog/point_sale/${id}`);
        loadPointsSale();
      } else if (tab === 'token') {
        await apiPut('/token/disable', { id });
        loadTokens();
      }
    } catch (err: any) {
      setError(err.message || 'Error al eliminar');
    }
  };

  const handleSincronizarPuntosVenta = async () => {
    try {
      setLoading(true);
      const res = await apiGet<SyncResponse>('/siat/sincronizar_puntos_venta');
      alert(res.transaccion ? 'Puntos de venta sincronizados' : `Error: ${res.mensajes?.[0]?.descripcion || 'Desconocido'}`);
      loadPointsSale();
    } catch (err: any) {
      setError(err.message || 'Error al sincronizar puntos de venta');
    } finally {
      setLoading(false);
    }
  };

const handleVerificarComunicacion = async () => {
  try {
    const res = await apiGet<SyncResponse>('/siat/verificar_comunicacion');
    alert(`ComunicaciÃ³n: ${res.mensaje || (res.transaccion ? 'EXITOSA' : 'FALLIDA')}`);
  } catch (err: any) {
    setError(err.message || 'Error al verificar comunicaciÃ³n');
  }
};

const handleSincronizarTodo = async () => {
  try {
    setLoading(true);
    const res = await apiPost<SyncResponse>('/siat/sincronizar_parametros_siat', {});
    alert(res.mensaje || (res.transaccion ? 'SincronizaciÃ³n completa exitosa' : 'Error en sincronizaciÃ³n'));
    loadCuis();
    loadCufd();
    loadPointsSale();
    loadAllCatalogCounts();
  } catch (err: any) {
    setError(err.message || 'Error en sincronizaciÃ³n completa');
  } finally {
    setLoading(false);
  }
};


  const handleSincronizarActividades = async () => {
    try {
      setLoading(true);
      const res = await apiGet<SyncResponse>('/siat/sincronizar_actividades');
      alert(res.transaccion ? 'Actividades sincronizadas' : `Error: ${res.mensajes?.[0]?.descripcion || 'Desconocido'}`);
      loadCuis();
    } catch (err: any) {
      setError(err.message || 'Error al sincronizar actividades');
    } finally {
      setLoading(false);
    }
  };

  const handleSincronizarProductos = async () => {
    try {
      setLoading(true);
      const res = await apiGet<SyncResponse>('/siat/sincronizar_productos');
      alert(res.transaccion ? 'Productos sincronizados' : `Error: ${res.mensajes?.[0]?.descripcion || 'Desconocido'}`);
      loadCufd();
    } catch (err: any) {
      setError(err.message || 'Error al sincronizar productos');
    } finally {
      setLoading(false);
    }
  };

  const handleSincronizarTipoDocumentoSector = async () => {
    try {
      setLoading(true);
      const res = await apiGet<SyncResponse>('/siat/sincronizar_tipo_documento_sector');
      alert(res.transaccion ? 'Tipos de documento sector sincronizados' : `Error: ${res.mensajes?.[0]?.descripcion || 'Desconocido'}`);
    } catch (err: any) {
      setError(err.message || 'Error al sincronizar tipo documento sector');
    } finally {
      setLoading(false);
    }
  };

  const handleSincronizarActividadesDocumentoSector = async () => {
    try {
      setLoading(true);
      const res = await apiGet<SyncResponse>('/siat/sincronizar_actividades_documento_sector');
      alert(res.transaccion ? 'Actividades documento sector sincronizadas' : `Error: ${res.mensajes?.[0]?.descripcion || 'Desconocido'}`);
    } catch (err: any) {
      setError(err.message || 'Error al sincronizar actividades documento sector');
    } finally {
      setLoading(false);
    }
  };

  const handleSincronizarLeyendasFactura = async () => {
    try {
      setLoading(true);
      const res = await apiGet<SyncResponse>('/siat/sincronizar_leyendas_factura');
      alert(res.transaccion ? 'Leyendas factura sincronizadas' : `Error: ${res.mensajes?.[0]?.descripcion || 'Desconocido'}`);
    } catch (err: any) {
      setError(err.message || 'Error al sincronizar leyendas factura');
    } finally {
      setLoading(false);
    }
  }; 
  
  const handleSincronizarEventosSignificativos = async () => {
    try {
      setLoading(true);
      const res = await apiGet<SyncResponse>('/siat/sincronizar_eventos_significativos');
      alert(res.transaccion ? 'Eventos significativos sincronizados' : `Error: ${res.mensajes?.[0]?.descripcion || 'Desconocido'}`);
    } catch (err: any) {
      setError(err.message || 'Error al sincronizar eventos significativos');
    } finally {
      setLoading(false);
    }
  };

  const handleSincronizarParametricas = async () => {
    try {
      setLoading(true);
      const calls = [
      { label: 'Tipos Factura', url: '/siat/sincronizar_tipos_factura' },
      { label: 'Motivo AnulaciÃ³n', url: '/siat/sincronizar_motivo_anulacion' },
      { label: 'Tipo MÃ©todo Pago', url: '/siat/sincronizar_tipo_metodo_pago' },
      { label: 'Tipo Moneda', url: '/siat/sincronizar_tipo_moneda' },
      { label: 'Unidad Medida', url: '/siat/sincronizar_unidad_medida' },
      { label: 'Tipo Doc. Identidad', url: '/siat/sincronizar_tipo_documento_identidad' },
      { label: 'Tipo Punto Venta', url: '/siat/sincronizar_tipo_punto_venta' },
      { label: 'Tipo Doc. Sector', url: '/siat/sincronizar_tipo_documento_sector' },
      { label: 'Actividades Doc. Sector', url: '/siat/sincronizar_actividades_documento_sector' },
      { label: 'Leyendas Factura', url: '/siat/sincronizar_leyendas_factura' },
      { label: 'Actividades', url: '/siat/sincronizar_actividades' },
      { label: 'Productos/Servicios', url: '/siat/sincronizar_productos' },
      { label: 'Motivos Evento', url: '/siat/sincronizar_eventos_significativos' },
    ];
    for (const call of calls) {
      const res = await apiGet<SyncResponse>(call.url);
      if (!res.transaccion) {
        alert(`${call.label}: ${res.mensajes?.[0]?.descripcion || 'Error'}`);
      }
    }
    alert('SincronizaciÃ³n de parÃ¡metros completada');
    loadCuis();
    loadCufd();
    loadPointsSale();
    loadAllCatalogCounts();
  } catch (err: any) {
    setError(err.message || 'Error al sincronizar parÃ¡metros');
  } finally {
      setLoading(false);
    }
  };

  const tabItems: Array<{ key: typeof tab; label: string }> = [
    { key: 'cuis', label: 'CUIS' },
    { key: 'cufd', label: 'CUFD' },
    { key: 'puntos-venta', label: 'Puntos de Venta' },
    { key: 'token', label: 'Token' },
    { key: 'certificados', label: 'Certificados' },
    { key: 'catalogos', label: 'CatÃ¡logos' },
    { key: 'significant-events', label: 'Eventos Sig.' },
    { key: 'contingencia', label: 'Contingencia' },
  ];

  const modalTitle =
    tab === 'cuis'
      ? 'CUIS'
      : tab === 'cufd'
        ? 'CUFD'
        : tab === 'puntos-venta'
          ? 'Punto de Venta'
          : tab === 'token'
            ? 'Token'
            : '';

  return (
    <ComponentCard
      title="MÃ³dulo SIAT"
      description={company ? `${company.nameCompany} Â· NIT ${company.nit}` : undefined}
      headerRight={
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" startIcon={<Wifi className="h-3.5 w-3.5" />} onClick={handleVerificarComunicacion}>
            Verificar ComunicaciÃ³n
          </Button>
          <Button size="sm" startIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={handleSincronizarTodo} disabled={loading}>
            Sincronizar Todo
          </Button>
          <Button variant="outline" size="sm" onClick={handleSincronizarActividades} disabled={loading}>
            Sinc. Actividades
          </Button>
          <Button variant="outline" size="sm" onClick={handleSincronizarProductos} disabled={loading}>
            Sinc. Productos
          </Button>
          <Button variant="outline" size="sm" onClick={handleSincronizarPuntosVenta} disabled={loading}>
            Sinc. Puntos Venta
          </Button>
          <Button variant="outline" size="sm" onClick={handleSincronizarTipoDocumentoSector} disabled={loading}>
            Sinc. Tipo Doc. Sector
          </Button>
          <Button variant="outline" size="sm" onClick={handleSincronizarActividadesDocumentoSector} disabled={loading}>
            Sinc. Actividades Doc. Sector
          </Button>
          <Button variant="outline" size="sm" onClick={handleSincronizarLeyendasFactura} disabled={loading}>
            Sinc. Leyendas Factura
          </Button>
          <Button variant="outline" size="sm" onClick={handleSincronizarEventosSignificativos} disabled={loading}>
            Sinc. Motivos Evento
          </Button>
          <Button variant="outline" size="sm" onClick={handleSincronizarParametricas} disabled={loading}>
            Sinc. ParÃ¡metros
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        {company && (
          <div className="grid grid-cols-2 gap-4 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm dark:border-gray-800 dark:bg-white/[0.03] sm:grid-cols-3 lg:grid-cols-5">
            <div>
              <span className={labelClass}>Empresa</span>
              <strong className="text-gray-900 dark:text-white">{company.nameCompany}</strong>
            </div>
            <div>
              <span className={labelClass}>NIT</span>
              <strong className="text-gray-900 dark:text-white">{company.nit}</strong>
            </div>
            <div>
              <span className={labelClass}>Ambiente</span>
              <strong className="text-gray-900 dark:text-white">
                {company.environmentCode === 2
                  ? 'Piloto'
                  : company.environmentCode === 1
                    ? 'ProducciÃ³n'
                    : 'Desconocido'}{' '}
                ({company.environmentCode})
              </strong>
            </div>
            <div>
              <span className={labelClass}>Modalidad</span>
              <strong className="text-gray-900 dark:text-white">
                {company.modalityCode === 1
                  ? 'ElectrÃ³nica en LÃ­nea'
                  : company.modalityCode === 2
                    ? 'Computarizada en LÃ­nea'
                    : 'Desconocida'}{' '}
                ({company.modalityCode})
              </strong>
            </div>
            <div>
              <span className={labelClass}>Sistema</span>
              <strong className="text-gray-900 dark:text-white">{company.systemCode}</strong>
            </div>
          </div>
        )}

        {error && <Alert variant="error" message={error} onClose={() => setError(null)} />}

        <div className="flex flex-wrap gap-1.5 rounded-xl border border-gray-200 bg-gray-50 p-1.5 dark:border-gray-800 dark:bg-white/[0.03]">
          {tabItems.map((t) => (
            <button
              key={t.key}
              type="button"
              className={cn(
                'rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm',
                tab === t.key
                  ? 'bg-brand-500 text-white shadow-theme-xs'
                  : 'text-gray-600 hover:bg-white hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white',
              )}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'cuis' && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className={sectionTitleClass}>CUIS (CÃ³digo Ãšnico de IdentificaciÃ³n del Sistema)</h4>
              <Button size="sm" startIcon={<Plus className="h-4 w-4" />} onClick={() => openCreateModal('cuis')}>
                Nuevo CUIS
              </Button>
            </div>
            <div className={tableWrapClass}>
              <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
                <thead className="bg-gray-50 dark:bg-white/[0.03]">
                  <tr>
                    {['ID', 'CÃ³digo', 'Punto de Venta', 'Sucursal', 'Fecha Inicio', 'Fecha Vigencia', 'Estado', 'Acciones'].map((h) => (
                      <th key={h} className={thClass}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                  {cuisList.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]">
                      <td className={tdClass}>{item.id}</td>
                      <td className={tdClass}>
                        <code className={codeClass}>{item.code}</code>
                      </td>
                      <td className={tdClass}>{item.pointSale?.pointSaleName || item.pointSaleId}</td>
                      <td className={tdClass}>{item.branchOffice?.name || item.pointSaleId}</td>
                      <td className={tdClass}>{formatDateBO(item.startDate)}</td>
                      <td className={tdClass}>{formatDateBO(item.effectiveDate)}</td>
                      <td className={tdClass}>
                        <Badge color={item.transaction ? 'success' : 'neutral'} size="sm">
                          {item.transaction ? 'Vigente' : 'No vigente'}
                        </Badge>
                      </td>
                      <td className={tdClass}>
                        <div className="flex flex-wrap gap-1.5">
                          <Button variant="outline" size="sm" startIcon={<Pencil className="h-3.5 w-3.5" />} onClick={() => openEditModal(item)}>
                            Editar
                          </Button>
                          <Button variant="danger" size="sm" startIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => handleDelete(item.id)}>
                            Eliminar
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'cufd' && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className={sectionTitleClass}>CUFD (CÃ³digo Ãšnico de FacturaciÃ³n Diaria)</h4>
              <Button size="sm" startIcon={<Plus className="h-4 w-4" />} onClick={() => openCreateModal('cufd')}>
                Nuevo CUFD
              </Button>
            </div>
            <div className={tableWrapClass}>
              <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
                <thead className="bg-gray-50 dark:bg-white/[0.03]">
                  <tr>
                    {['ID', 'CÃ³digo', 'CÃ³digo Control', 'CUIS', 'Punto de Venta', 'Sucursal', 'Fecha Inicio', 'Vigencia 1', 'Vigencia 2', 'Vigencia 3', 'Estado', 'Acciones'].map((h) => (
                      <th key={h} className={thClass}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                  {cufdList.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]">
                      <td className={tdClass}>{item.id}</td>
                      <td className={tdClass}><code className={codeClass}>{item.code}</code></td>
                      <td className={tdClass}><code className={codeClass}>{item.controlCode}</code></td>
                      <td className={tdClass}>{item.cuis?.code || item.cuisId}</td>
                      <td className={tdClass}>{item.pointSale?.pointSaleName || item.pointSaleId}</td>
                      <td className={tdClass}>{item.branchOffice?.name || item.branchOfficeId}</td>
                      <td className={tdClass}>{formatDateBO(item.startDate)}</td>
                      <td className={tdClass}>{formatDateBO(item.effectiveDate)}</td>
                      <td className={tdClass}>{formatDateBO(item.effectiveDate2)}</td>
                      <td className={tdClass}>{formatDateBO(item.effectiveDate3)}</td>
                      <td className={tdClass}>
                        <Badge color={item.transaction ? 'success' : 'neutral'} size="sm">
                          {item.transaction ? 'Vigente' : 'No vigente'}
                        </Badge>
                      </td>
                      <td className={tdClass}>
                        <div className="flex flex-wrap gap-1.5">
                          <Button variant="outline" size="sm" startIcon={<Pencil className="h-3.5 w-3.5" />} onClick={() => openEditModal(item)}>
                            Editar
                          </Button>
                          <Button variant="danger" size="sm" startIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => handleDelete(item.id)}>
                            Eliminar
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'token' && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className={sectionTitleClass}>Token SIAT</h4>
              <Button size="sm" startIcon={<Plus className="h-4 w-4" />} onClick={() => openCreateModal('token')}>
                Nuevo Token
              </Button>
            </div>
            <div className={tableWrapClass}>
              <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
                <thead className="bg-gray-50 dark:bg-white/[0.03]">
                  <tr>
                    {['ID', 'Valor', 'VersiÃ³n', 'Fecha Inicio', 'Fecha Fin', 'Estado', 'Acciones'].map((h) => (
                      <th key={h} className={thClass}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                  {tokens.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
                        Sin tokens registrados
                      </td>
                    </tr>
                  ) : (
                    tokens.map((item) => (
                      <tr key={item.id} className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]">
                        <td className={tdClass}>{item.id}</td>
                        <td className={tdClass}><code className={codeClass}>{item.value}</code></td>
                        <td className={tdClass}>{item.version}</td>
                        <td className={tdClass}>{item.startDate?.split('T')[0] || '-'}</td>
                        <td className={tdClass}>{item.endDate?.split('T')[0] || '-'}</td>
                        <td className={tdClass}>
                          <Badge color={item.state === 1 ? 'success' : 'neutral'} size="sm">
                            {item.state === 1 ? 'Habilitado' : 'Deshabilitado'}
                          </Badge>
                        </td>
                        <td className={tdClass}>
                          <div className="flex flex-wrap gap-1.5">
                            <Button variant="outline" size="sm" startIcon={<Pencil className="h-3.5 w-3.5" />} onClick={() => openEditModal(item)}>
                              Editar
                            </Button>
                            <Button variant="danger" size="sm" startIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => handleDelete(item.id)}>
                              Eliminar
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'puntos-venta' && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className={sectionTitleClass}>Puntos de Venta</h4>
              <Button size="sm" startIcon={<Plus className="h-4 w-4" />} onClick={() => openCreateModal('puntos-venta')}>
                Nuevo Punto de Venta
              </Button>
            </div>
            <div className={tableWrapClass}>
              <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
                <thead className="bg-gray-50 dark:bg-white/[0.03]">
                  <tr>
                    {['ID', 'CÃ³digo', 'Nombre', 'Tipo', 'Sucursal', 'DescripciÃ³n', 'Estado', 'Acciones'].map((h) => (
                      <th key={h} className={thClass}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                  {pointsSale.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]">
                      <td className={tdClass}>{item.id}</td>
                      <td className={tdClass}>{item.pointSaleCode}</td>
                      <td className={tdClass}>{item.pointSaleName}</td>
                      <td className={tdClass}>{item.pointSaleTypeName}</td>
                      <td className={tdClass}>{item.branchOffice?.name || item.branchOfficeId}</td>
                      <td className={tdClass}>{item.description || '-'}</td>
                      <td className={tdClass}>
                        <Badge color={item.state === 1 ? 'success' : 'neutral'} size="sm">
                          {item.state === 1 ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </td>
                      <td className={tdClass}>
                        <div className="flex flex-wrap gap-1.5">
                          <Button variant="outline" size="sm" startIcon={<Pencil className="h-3.5 w-3.5" />} onClick={() => openEditModal(item)}>
                            Editar
                          </Button>
                          <Button variant="danger" size="sm" startIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => handleDelete(item.id)}>
                            Eliminar
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'certificados' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className={sectionTitleClass}>Certificados Digitales</h4>
              <Button variant="outline" size="sm" startIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={loadCertificados} disabled={loading}>
                Refrescar
              </Button>
            </div>

            {certificados && (
              <div className="space-y-3">
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Directorio: <code className={codeClass}>{certificados.directorio}</code>
                </p>
                <div className={tableWrapClass}>
                  <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
                    <thead className="bg-gray-50 dark:bg-white/[0.03]">
                      <tr>
                        {['Archivo', 'Estado', 'TamaÃ±o', 'Ruta'].map((h) => (
                          <th key={h} className={thClass}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                      {certificados.certificados.map((c) => (
                        <tr key={c.nombre}>
                          <td className={tdClass}><code className={codeClass}>{c.nombre}</code></td>
                          <td className={tdClass}>
                            <Badge color={c.existe ? 'success' : 'neutral'} size="sm">
                              {c.existe ? 'Existe' : 'No existe'}
                            </Badge>
                          </td>
                          <td className={tdClass}>{c.existe ? `${c.bytes} bytes` : '-'}</td>
                          <td className={tdClass}><code className={codeClass}>{c.ruta}</code></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-gray-200 dark:border-gray-800">
              <div className="border-b border-gray-100 px-5 py-4 dark:border-gray-800">
                <h4 className={sectionTitleClass}>Registrar certificados</h4>
              </div>
              <form onSubmit={handleSubirCertificados} className="space-y-4 p-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Certificado (certificado.pem)">
                    <input
                      type="file"
                      accept=".pem,text/plain"
                      className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-500 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-brand-600 dark:text-gray-300"
                      onChange={(e) => setCertificadoFile(e.target.files?.[0] || null)}
                    />
                  </Field>
                  <Field label="Clave Privada (claveprivadakey.pem)">
                    <input
                      type="file"
                      accept=".pem,text/plain"
                      className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-500 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-brand-600 dark:text-gray-300"
                      onChange={(e) => setClavePrivadaFile(e.target.files?.[0] || null)}
                    />
                  </Field>
                </div>
                <div className="flex justify-end">
                  <Button type="submit" startIcon={<Upload className="h-4 w-4" />} disabled={loading}>
                    Registrar archivos
                  </Button>
                </div>
              </form>
            </div>
          </section>
        )}

        {tab === 'catalogos' && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className={sectionTitleClass}>CatÃ¡logos Sincronizados</h4>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  startIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={() => { void loadAllCatalogCounts(); void loadCatalog(catalogTab); }}
                  disabled={loading}
                >
                  Refrescar
                </Button>
                <Button variant="outline" size="sm" onClick={handleSincronizarTodo} disabled={loading}>
                  Sincronizar Todo
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 rounded-xl border border-gray-200 bg-gray-50 p-1.5 dark:border-gray-800 dark:bg-white/[0.03]">
              {CATALOGS.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                    catalogTab === cat.key
                      ? 'bg-brand-500 text-white shadow-theme-xs'
                      : 'text-gray-600 hover:bg-white hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white',
                  )}
                  onClick={() => setCatalogTab(cat.key)}
                >
                  {cat.label}
                  <Badge color="neutral" size="sm">
                    {catalogCounts[cat.key] ?? '-'}
                  </Badge>
                </button>
              ))}
            </div>

            <div className={tableWrapClass}>
              <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
                <thead className="bg-gray-50 dark:bg-white/[0.03]">
                  <tr>
                    <th className={thClass}>ID</th>
                    {CATALOGS.find((c) => c.key === catalogTab)?.cols.map((col) => (
                      <th key={col} className={thClass}>{col}</th>
                    ))}
                    <th className={thClass}>Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-transparent">
                  {catalogData.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
                        Sin datos sincronizados
                      </td>
                    </tr>
                  ) : (
                    catalogData.map((item) => (
                      <tr key={item.id} className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.02]">
                        <td className={tdClass}>{item.id}</td>
                        {CATALOGS.find((c) => c.key === catalogTab)?.cols.map((col) => (
                          <td key={col} className={tdClass}>
                            {col === 'productDescription' || col === 'legendDescription' ? (
                              <span>{item[col]}</span>
                            ) : (
                              <code className={codeClass}>{String(item[col] ?? '')}</code>
                            )}
                          </td>
                        ))}
                        <td className={tdClass}>
                          <Badge color={item.state === 1 ? 'success' : 'neutral'} size="sm">
                            {item.state === 1 ? 'Activo' : 'Inactivo'}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'significant-events' && <SignificantEventList branches={branches} pointsSale={pointsSale} />}

        {tab === 'contingencia' && <ContingencyList branches={branches} />}

        <Modal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          title={`${modalMode === 'create' ? 'Crear' : 'Editar'} ${modalTitle}`}
          className="max-w-3xl"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'cuis' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Sucursal">
                  <select
                    className={inputClass}
                    value={formData.branchOfficeId}
                    onChange={(e) => setFormData({ ...formData, branchOfficeId: e.target.value, pointSaleId: '' })}
                    required
                  >
                    <option value="">Seleccione...</option>
                    {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </Field>
                <Field label="Punto de Venta">
                  <select
                    className={inputClass}
                    value={formData.pointSaleId}
                    onChange={(e) => setFormData({ ...formData, pointSaleId: e.target.value })}
                    required
                    disabled={!formData.branchOfficeId}
                  >
                    <option value="">Seleccione...</option>
                    {pointsSale.filter((p) => Number(p.branchOfficeId) === Number(formData.branchOfficeId)).map((p) => (
                      <option key={p.id} value={p.id}>{p.pointSaleName} ({p.pointSaleCode})</option>
                    ))}
                  </select>
                </Field>
              </div>
            )}

            {tab === 'cufd' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Sucursal">
                  <select
                    className={inputClass}
                    value={formData.branchOfficeId}
                    onChange={(e) => setFormData({ ...formData, branchOfficeId: e.target.value, pointSaleId: '', cuisId: '' })}
                    required
                  >
                    <option value="">Seleccione...</option>
                    {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </Field>
                <Field label="Punto de Venta">
                  <select
                    className={inputClass}
                    value={formData.pointSaleId}
                    onChange={(e) => setFormData({ ...formData, pointSaleId: e.target.value, cuisId: '' })}
                    required
                    disabled={!formData.branchOfficeId}
                  >
                    <option value="">Seleccione...</option>
                    {pointsSale.filter((p) => Number(p.branchOfficeId) === Number(formData.branchOfficeId)).map((p) => (
                      <option key={p.id} value={p.id}>{p.pointSaleName} ({p.pointSaleCode})</option>
                    ))}
                  </select>
                </Field>
                <Field label="CUIS">
                  <select
                    className={inputClass}
                    value={formData.cuisId}
                    onChange={(e) => setFormData({ ...formData, cuisId: e.target.value })}
                    required
                    disabled={!formData.pointSaleId}
                  >
                    <option value="">Seleccione...</option>
                    {cuisList.filter((c) => Number(c.pointSaleId) === Number(formData.pointSaleId)).map((c) => (
                      <option key={c.id} value={c.id}>{c.code}</option>
                    ))}
                  </select>
                </Field>
              </div>
            )}

            {tab === 'puntos-venta' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="CÃ³digo Punto Venta">
                  <input
                    type="number"
                    className={inputClass}
                    value={formData.pointSaleCode}
                    onChange={(e) => setFormData({ ...formData, pointSaleCode: e.target.value })}
                    required
                  />
                </Field>
                <Field label="Nombre">
                  <input
                    className={inputClass}
                    value={formData.pointSaleName}
                    onChange={(e) => setFormData({ ...formData, pointSaleName: e.target.value })}
                    required
                  />
                </Field>
                <Field label="Tipo">
                  <select
                    className={inputClass}
                    value={formData.pointSaleTypeId}
                    onChange={(e) => setFormData({ ...formData, pointSaleTypeId: e.target.value })}
                    required
                  >
                    {pointSaleTypes.map((t) => <option key={t.id} value={t.id}>{t.description} ({t.classifierCode})</option>)}
                  </select>
                </Field>
                <Field label="Sucursal">
                  <select
                    className={inputClass}
                    value={formData.branchOfficeId}
                    onChange={(e) => setFormData({ ...formData, branchOfficeId: e.target.value })}
                    required
                  >
                    {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </Field>
                <Field label="DescripciÃ³n">
                  <input
                    className={inputClass}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </Field>
              </div>
            )}

            {tab === 'token' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Valor del Token">
                  <input
                    className={inputClass}
                    value={formData.tokenValue}
                    onChange={(e) => setFormData({ ...formData, tokenValue: e.target.value })}
                    placeholder="TokenApi ..."
                    required
                  />
                </Field>
                <Field label="VersiÃ³n">
                  <input
                    type="number"
                    className={inputClass}
                    value={formData.version}
                    onChange={(e) => setFormData({ ...formData, version: e.target.value })}
                    required
                  />
                </Field>
                <Field label="Fecha Fin">
                  <input
                    type="date"
                    className={inputClass}
                    value={formData.tokenEndDate}
                    onChange={(e) => setFormData({ ...formData, tokenEndDate: e.target.value })}
                  />
                </Field>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-gray-200 pt-4 dark:border-gray-800">
              <Button variant="outline" onClick={() => setShowModal(false)}>
                Cancelar
              </Button>
              <Button type="submit">{modalMode === 'create' ? 'Crear' : 'Guardar'}</Button>
            </div>
          </form>
        </Modal>
      </div>
    </ComponentCard>
  );
}
