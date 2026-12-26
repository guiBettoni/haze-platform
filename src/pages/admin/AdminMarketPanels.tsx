import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ConfidenceLabel } from '../../components/ConfidenceLabel';
import { CONNECTOR_REGISTRY } from '../../connectors/registry';
import {
  AVAILABILITY_LABELS,
  EVIDENCE_RESULT_LABELS,
  EVIDENCE_TYPE_LABELS,
  formatPrice,
  formatTimestamp,
  SOURCE_TYPE_LABELS,
  STORE_TYPE_LABELS,
} from '../../lib/formatters';
import {
  createDataSource,
  createMatchEvidence,
  createOffer,
  createStore,
  removeDocument,
} from '../../services/catalogService';
import type {
  AvailabilityStatus,
  CatalogSnapshot,
  ConfidenceStatus,
  CurrencyCode,
  DataSourceStatus,
  DataSourceType,
  EvidenceResult,
  EvidenceType,
  StoreStatus,
  StoreType,
} from '../../types/domain';

interface PanelProps {
  catalog: CatalogSnapshot;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

const inputCls =
  'w-full h-10 px-3 bg-[#DFD8C5] border border-[#B8AB90] text-sm text-[#1D221C] focus:border-[#2C3A2B] focus:outline-none';
const labelCls = 'block text-xs font-semibold text-[#1D221C] mb-1';
const btnCls =
  'h-10 px-5 bg-[#1D221C] text-[#EBE6D8] text-xs font-semibold tracking-wide hover:bg-[#2C3A2B] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap';

export function StoresPanel({ catalog, onRefresh, onFeedback }: PanelProps) {
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [storeType, setStoreType] = useState<StoreType>('authorized_retailer');
  const [dataPolicyNote, setDataPolicyNote] = useState('');
  const [status, setStatus] = useState<StoreStatus>('active');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !domain.trim()) return;
    setSaving(true);
    try {
      await createStore({ name, domain, officialUrl, storeType, dataPolicyNote, status });
      setName('');
      setDomain('');
      setOfficialUrl('');
      setDataPolicyNote('');
      await onRefresh();
      onFeedback('Loja registrada.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Erro ao salvar loja.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <form onSubmit={handleSubmit} className="lg:col-span-5 bg-[#DFD8C5] border border-[#B8AB90] p-5 space-y-4">
        <h2 className="font-display text-2xl font-bold uppercase text-[#1D221C]">Nova loja</h2>
        <div>
          <label className={labelCls}>Nome da loja *</label>
          <input className={inputCls} required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Domínio *</label>
            <input className={inputCls} required value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="loja.com.br" />
          </div>
          <div>
            <label className={labelCls}>Tipo</label>
            <select className={inputCls} value={storeType} onChange={(e) => setStoreType(e.target.value as StoreType)}>
              {Object.entries(STORE_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className={labelCls}>URL oficial</label>
          <input className={inputCls} type="url" value={officialUrl} onChange={(e) => setOfficialUrl(e.target.value)} placeholder="https://..." />
        </div>
        <div>
          <label className={labelCls}>Política / permissão de dados</label>
          <textarea className="w-full p-3 bg-[#DFD8C5] border border-[#B8AB90] text-sm text-[#1D221C] min-h-[70px]" value={dataPolicyNote} onChange={(e) => setDataPolicyNote(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Status</label>
          <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as StoreStatus)}>
            <option value="active">Ativa</option>
            <option value="paused">Pausada</option>
            <option value="inactive">Inativa</option>
          </select>
        </div>
        <button type="submit" disabled={saving} className={btnCls}>
          {saving ? 'Salvando...' : 'Salvar loja'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-[#DFD8C5] border border-[#B8AB90]">
        <div className="px-4 py-3 border-b border-[#DFD8C5] text-xs font-semibold text-[#1D221C]">
          Lojas cadastradas ({catalog.stores.length})
        </div>
        {catalog.stores.length === 0 ? (
          <p className="p-6 text-sm text-[#4A443C]">Nenhuma loja cadastrada ainda.</p>
        ) : (
          <ul className="divide-y divide-[#DFD8C5]">
            {catalog.stores.map((s) => (
              <li key={s.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#1D221C]">{s.name}</p>
                  <p className="text-xs text-[#4A443C]">
                    {s.domain} · {STORE_TYPE_LABELS[s.storeType]}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Remover ${s.name}`}
                  onClick={async () => {
                    await removeDocument('stores', s.id);
                    await onRefresh();
                    onFeedback('Loja removida.');
                  }}
                  className="p-2 text-[#795B43] hover:text-[#9E2A2B] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function DataSourcesPanel({ catalog, onRefresh, onFeedback }: PanelProps) {
  const [name, setName] = useState('');
  const [connectorKey, setConnectorKey] = useState('manual_audit_entry');
  const [sourceType, setSourceType] = useState<DataSourceType>('authorized_feed');
  const [allowedBaseUrl, setAllowedBaseUrl] = useState('');
  const [licenseNote, setLicenseNote] = useState('');
  const [syncFrequency, setSyncFrequency] = useState('Manual');
  const [status, setStatus] = useState<DataSourceStatus>('planned');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await createDataSource({
        name,
        connectorKey,
        sourceType,
        allowedBaseUrl,
        licenseNote,
        syncFrequency,
        status,
      });
      setName('');
      setAllowedBaseUrl('');
      setLicenseNote('');
      await onRefresh();
      onFeedback('Fonte de dados registrada.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Erro ao salvar fonte.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-[#DFD8C5]/55 border border-[#B8AB90] p-5">
        <h2 className="font-display text-2xl font-bold uppercase text-[#1D221C] mb-2">
          Conectores independentes disponíveis na arquitetura
        </h2>
        <p className="text-xs text-[#4A443C] mb-4 max-w-2xl">
          Preparados para operar exclusivamente com APIs abertas, feeds autorizados e dados
          estruturados permitidos — sem scraping indiscriminado ou contorno de bloqueios.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {CONNECTOR_REGISTRY.map((c) => (
            <div key={c.key} className="bg-[#DFD8C5] border border-[#B8AB90] p-4">
              <p className="text-sm font-semibold text-[#1D221C]">{c.displayName}</p>
              <p className="text-[11px] font-mono text-[#4A443C] mt-1">{c.key}</p>
              <p className="text-xs text-[#4A443C] mt-2 leading-relaxed">{c.policySummary}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-5 bg-[#DFD8C5] border border-[#B8AB90] p-5 space-y-4">
          <h3 className="font-display text-xl font-bold uppercase text-[#1D221C]">Registrar fonte</h3>
          <div>
            <label className={labelCls}>Nome da fonte *</label>
            <input className={inputCls} required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Conector</label>
              <select className={inputCls} value={connectorKey} onChange={(e) => setConnectorKey(e.target.value)}>
                {CONNECTOR_REGISTRY.map((c) => (
                  <option key={c.key} value={c.key}>{c.key}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tipo</label>
              <select className={inputCls} value={sourceType} onChange={(e) => setSourceType(e.target.value as DataSourceType)}>
                {Object.entries(SOURCE_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>URL base permitida</label>
            <input className={inputCls} type="url" value={allowedBaseUrl} onChange={(e) => setAllowedBaseUrl(e.target.value)} placeholder="https://..." />
          </div>
          <div>
            <label className={labelCls}>Termos / autorização de uso</label>
            <textarea className="w-full p-3 bg-[#DFD8C5] border border-[#B8AB90] text-sm text-[#1D221C] min-h-[70px]" value={licenseNote} onChange={(e) => setLicenseNote(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Frequência</label>
              <input className={inputCls} value={syncFrequency} onChange={(e) => setSyncFrequency(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as DataSourceStatus)}>
                <option value="planned">Planejada</option>
                <option value="active">Ativa</option>
                <option value="paused">Pausada</option>
              </select>
            </div>
          </div>
          <button type="submit" disabled={saving} className={btnCls}>
            {saving ? 'Salvando...' : 'Salvar fonte'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-[#DFD8C5] border border-[#B8AB90]">
          <div className="px-4 py-3 border-b border-[#DFD8C5] text-xs font-semibold text-[#1D221C]">
            Fontes registradas ({catalog.dataSources.length})
          </div>
          {catalog.dataSources.length === 0 ? (
            <p className="p-6 text-sm text-[#4A443C]">Nenhuma fonte registrada ainda.</p>
          ) : (
            <ul className="divide-y divide-[#DFD8C5]">
              {catalog.dataSources.map((src) => (
                <li key={src.id} className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#1D221C]">{src.name}</p>
                    <p className="text-xs text-[#4A443C]">
                      {SOURCE_TYPE_LABELS[src.sourceType]} · <span className="font-mono">{src.connectorKey}</span> · {src.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remover ${src.name}`}
                    onClick={async () => {
                      await removeDocument('dataSources', src.id);
                      await onRefresh();
                      onFeedback('Fonte removida.');
                    }}
                    className="p-2 text-[#795B43] hover:text-[#9E2A2B] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export function OffersPanel({ catalog, onRefresh, onFeedback }: PanelProps) {
  const [productId, setProductId] = useState(catalog.products[0]?.id || '');
  const [variantId, setVariantId] = useState('');
  const [storeId, setStoreId] = useState(catalog.stores[0]?.id || '');
  const [sourceId, setSourceId] = useState(catalog.dataSources[0]?.id || '');
  const [storeSku, setStoreSku] = useState('');
  const [listingTitle, setListingTitle] = useState('');
  const [offerUrl, setOfferUrl] = useState('');
  const [priceReais, setPriceReais] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('BRL');
  const [availability, setAvailability] = useState<AvailabilityStatus>('in_stock');
  const [confidenceStatus, setConfidenceStatus] = useState<ConfidenceStatus>('unconfirmed');
  const [confidenceNote, setConfidenceNote] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedProductId = productId || catalog.products[0]?.id || '';
  const productVariants = catalog.variants.filter((v) => v.productId === selectedProductId);
  const storeMap = new Map(catalog.stores.map((s) => [s.id, s.name]));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedStore = storeId || catalog.stores[0]?.id || '';
    const resolvedSource = sourceId || catalog.dataSources[0]?.id || '';
    const parsedPrice = Number(priceReais.replace(',', '.'));
    if (!selectedProductId || !resolvedStore || !resolvedSource || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      onFeedback('Preencha produto, loja, fonte e preço válido.', true);
      return;
    }
    if (confidenceStatus === 'confirmed' && !variantId) {
      onFeedback('Para classificar como Confirmado, vincule obrigatoriamente uma variante exata.', true);
      return;
    }

    setSaving(true);
    try {
      await createOffer({
        productId: selectedProductId,
        variantId: variantId || undefined,
        storeId: resolvedStore,
        sourceId: resolvedSource,
        storeSku,
        listingTitle,
        offerUrl,
        priceCents: Math.round(parsedPrice * 100),
        currency,
        availability,
        confidenceStatus,
        confidenceNote,
      });
      setStoreSku('');
      setListingTitle('');
      setOfferUrl('');
      setPriceReais('');
      setConfidenceNote('');
      await onRefresh();
      onFeedback('Oferta registrada com snapshot inicial no histórico de preço e disponibilidade.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Erro ao salvar oferta.', true);
    } finally {
      setSaving(false);
    }
  };

  const canSave = catalog.products.length > 0 && catalog.stores.length > 0 && catalog.dataSources.length > 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <form onSubmit={handleSubmit} className="lg:col-span-5 bg-[#DFD8C5] border border-[#B8AB90] p-5 space-y-4">
        <h2 className="font-display text-2xl font-bold uppercase text-[#1D221C]">Nova oferta verificável</h2>
        <div>
          <label className={labelCls}>Produto *</label>
          <select className={inputCls} value={selectedProductId} onChange={(e) => { setProductId(e.target.value); setVariantId(''); }}>
            {catalog.products.length === 0 && <option value="">Cadastre um produto</option>}
            {catalog.products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>Variante vinculada (obrigatória se Confirmado)</label>
          <select className={inputCls} value={variantId} onChange={(e) => setVariantId(e.target.value)}>
            <option value="">Sem vínculo suficiente ainda</option>
            {productVariants.map((v) => (
              <option key={v.id} value={v.id}>
                Tam. {v.size} · {v.color}{v.printName ? ` · ${v.printName}` : ''}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Loja *</label>
            <select className={inputCls} value={storeId || catalog.stores[0]?.id || ''} onChange={(e) => setStoreId(e.target.value)}>
              {catalog.stores.length === 0 && <option value="">Cadastre uma loja</option>}
              {catalog.stores.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Fonte de dados *</label>
            <select className={inputCls} value={sourceId || catalog.dataSources[0]?.id || ''} onChange={(e) => setSourceId(e.target.value)}>
              {catalog.dataSources.length === 0 && <option value="">Cadastre uma fonte</option>}
              {catalog.dataSources.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className={labelCls}>Título exato na loja *</label>
          <input className={inputCls} required value={listingTitle} onChange={(e) => setListingTitle(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>URL real da oferta *</label>
          <input className={inputCls} type="url" required value={offerUrl} onChange={(e) => setOfferUrl(e.target.value)} placeholder="https://..." />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Preço *</label>
            <input className={`${inputCls} tabular-nums`} required value={priceReais} onChange={(e) => setPriceReais(e.target.value)} placeholder="199.90" />
          </div>
          <div>
            <label className={labelCls}>Moeda</label>
            <select className={inputCls} value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
              <option value="BRL">BRL</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>SKU loja</label>
            <input className={`${inputCls} font-mono`} value={storeSku} onChange={(e) => setStoreSku(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Disponibilidade</label>
            <select className={inputCls} value={availability} onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}>
              {Object.entries(AVAILABILITY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Confiabilidade</label>
            <select className={inputCls} value={confidenceStatus} onChange={(e) => setConfidenceStatus(e.target.value as ConfidenceStatus)}>
              <option value="unconfirmed">Não confirmado</option>
              <option value="partial">Parcialmente confirmado</option>
              <option value="confirmed">Confirmado</option>
            </select>
          </div>
        </div>
        <div>
          <label className={labelCls}>Nota de auditoria</label>
          <input className={inputCls} value={confidenceNote} onChange={(e) => setConfidenceNote(e.target.value)} />
        </div>
        <button type="submit" disabled={saving || !canSave} className={btnCls}>
          {saving ? 'Salvando...' : 'Salvar oferta'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-[#DFD8C5] border border-[#B8AB90]">
        <div className="px-4 py-3 border-b border-[#DFD8C5] text-xs font-semibold text-[#1D221C]">
          Ofertas registradas ({catalog.offers.length})
        </div>
        {catalog.offers.length === 0 ? (
          <p className="p-6 text-sm text-[#4A443C]">Nenhuma oferta cadastrada ainda.</p>
        ) : (
          <ul className="divide-y divide-[#DFD8C5]">
            {catalog.offers.map((o) => (
              <li key={o.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#1D221C]">{o.listingTitle}</p>
                  <p className="text-xs text-[#4A443C] mt-0.5 tabular-nums">
                    {storeMap.get(o.storeId) || 'Loja'} · {formatPrice(o.priceCents, o.currency)} · {AVAILABILITY_LABELS[o.availability]}
                  </p>
                  <div className="mt-1.5">
                    <ConfidenceLabel status={o.confidenceStatus} />
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Remover oferta"
                  onClick={async () => {
                    await removeDocument('offers', o.id);
                    await onRefresh();
                    onFeedback('Oferta removida.');
                  }}
                  className="p-2 text-[#795B43] hover:text-[#9E2A2B] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function EvidencesPanel({ catalog, onRefresh, onFeedback }: PanelProps) {
  const [offerId, setOfferId] = useState(catalog.offers[0]?.id || '');
  const [variantId, setVariantId] = useState(catalog.variants[0]?.id || '');
  const [sourceId, setSourceId] = useState(catalog.dataSources[0]?.id || '');
  const [evidenceType, setEvidenceType] = useState<EvidenceType>('gtin_ean');
  const [sourceValue, setSourceValue] = useState('');
  const [expectedValue, setExpectedValue] = useState('');
  const [result, setResult] = useState<EvidenceResult>('match');
  const [auditorNote, setAuditorNote] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedOffer = offerId || catalog.offers[0]?.id || '';
    const resolvedVariant = variantId || catalog.variants[0]?.id || '';
    const resolvedSource = sourceId || catalog.dataSources[0]?.id || '';
    if (!resolvedOffer || !resolvedVariant || !resolvedSource) {
      onFeedback('Cadastre oferta, variante e fonte antes de registrar evidência.', true);
      return;
    }
    setSaving(true);
    try {
      await createMatchEvidence({
        offerId: resolvedOffer,
        variantId: resolvedVariant,
        sourceId: resolvedSource,
        evidenceType,
        sourceValue,
        expectedValue,
        result,
        auditorNote,
      });
      setSourceValue('');
      setExpectedValue('');
      setAuditorNote('');
      await onRefresh();
      onFeedback('Evidência de correspondência registrada.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Erro ao salvar evidência.', true);
    } finally {
      setSaving(false);
    }
  };

  const canSave = catalog.offers.length > 0 && catalog.variants.length > 0 && catalog.dataSources.length > 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <form onSubmit={handleSubmit} className="lg:col-span-5 bg-[#DFD8C5] border border-[#B8AB90] p-5 space-y-4">
        <h2 className="font-display text-2xl font-bold uppercase text-[#1D221C]">Registrar evidência</h2>
        <div>
          <label className={labelCls}>Oferta *</label>
          <select className={inputCls} value={offerId || catalog.offers[0]?.id || ''} onChange={(e) => setOfferId(e.target.value)}>
            {catalog.offers.map((o) => (
              <option key={o.id} value={o.id}>{o.listingTitle}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>Variante *</label>
          <select className={inputCls} value={variantId || catalog.variants[0]?.id || ''} onChange={(e) => setVariantId(e.target.value)}>
            {catalog.variants.map((v) => (
              <option key={v.id} value={v.id}>Tam. {v.size} · {v.color} ({v.gtinEan || v.mpn || v.sku || v.id})</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Tipo de evidência</label>
            <select className={inputCls} value={evidenceType} onChange={(e) => setEvidenceType(e.target.value as EvidenceType)}>
              {Object.entries(EVIDENCE_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Resultado</label>
            <select className={inputCls} value={result} onChange={(e) => setResult(e.target.value as EvidenceResult)}>
              {Object.entries(EVIDENCE_RESULT_LABELS).map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className={labelCls}>Fonte *</label>
          <select className={inputCls} value={sourceId || catalog.dataSources[0]?.id || ''} onChange={(e) => setSourceId(e.target.value)}>
            {catalog.dataSources.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Valor na fonte *</label>
            <input className={`${inputCls} font-mono`} required value={sourceValue} onChange={(e) => setSourceValue(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Valor esperado *</label>
            <input className={`${inputCls} font-mono`} required value={expectedValue} onChange={(e) => setExpectedValue(e.target.value)} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Observação do auditor</label>
          <input className={inputCls} value={auditorNote} onChange={(e) => setAuditorNote(e.target.value)} />
        </div>
        <button type="submit" disabled={saving || !canSave} className={btnCls}>
          {saving ? 'Salvando...' : 'Salvar evidência'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-[#DFD8C5] border border-[#B8AB90]">
        <div className="px-4 py-3 border-b border-[#DFD8C5] text-xs font-semibold text-[#1D221C]">
          Evidências auditadas ({catalog.matchEvidences.length})
        </div>
        {catalog.matchEvidences.length === 0 ? (
          <p className="p-6 text-sm text-[#4A443C]">Nenhuma evidência registrada ainda.</p>
        ) : (
          <ul className="divide-y divide-[#DFD8C5]">
            {catalog.matchEvidences.map((ev) => (
              <li key={ev.id} className="p-4 flex items-center justify-between gap-4">
                <div className="text-xs">
                  <p className="font-semibold text-[#1D221C]">
                    {EVIDENCE_TYPE_LABELS[ev.evidenceType]} · {EVIDENCE_RESULT_LABELS[ev.result]}
                  </p>
                  <p className="font-mono text-[#4A443C] mt-1 tabular-nums">
                    Fonte: {ev.sourceValue} | Esperado: {ev.expectedValue}
                  </p>
                  <p className="text-[#795B43] mt-0.5 tabular-nums">{formatTimestamp(ev.auditedAt)}</p>
                </div>
                <button
                  type="button"
                  aria-label="Remover evidência"
                  onClick={async () => {
                    await removeDocument('matchEvidences', ev.id);
                    await onRefresh();
                    onFeedback('Evidência removida.');
                  }}
                  className="p-2 text-[#795B43] hover:text-[#9E2A2B] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
