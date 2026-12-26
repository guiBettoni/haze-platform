import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  createBrand,
  createCategory,
  createProduct,
  createVariant,
  removeDocument,
} from '../../services/catalogService';
import type { BrandStatus, CatalogSnapshot, ProductStatus, VariantStatus } from '../../types/domain';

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

export function BrandsPanel({ catalog, onRefresh, onFeedback }: PanelProps) {
  const [name, setName] = useState('');
  const [country, setCountry] = useState('');
  const [officialWebsite, setOfficialWebsite] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<BrandStatus>('active');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await createBrand({ name, country, officialWebsite, description, status });
      setName('');
      setCountry('');
      setOfficialWebsite('');
      setDescription('');
      await onRefresh();
      onFeedback('Marca cadastrada com sucesso.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Erro ao salvar marca.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <form onSubmit={handleSubmit} className="lg:col-span-5 bg-[#DFD8C5] border border-[#B8AB90] p-5 space-y-4">
        <h2 className="font-display text-2xl font-bold uppercase text-[#1D221C]">Nova marca</h2>
        <div>
          <label className={labelCls}>Nome da marca *</label>
          <input className={inputCls} required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Lost, MCD" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>País de origem</label>
            <input className={inputCls} value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Ex.: Estados Unidos" />
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as BrandStatus)}>
              <option value="active">Ativa</option>
              <option value="inactive">Inativa</option>
            </select>
          </div>
        </div>
        <div>
          <label className={labelCls}>Site oficial</label>
          <input className={inputCls} type="url" value={officialWebsite} onChange={(e) => setOfficialWebsite(e.target.value)} placeholder="https://..." />
        </div>
        <div>
          <label className={labelCls}>Descrição factual</label>
          <textarea className="w-full p-3 bg-[#DFD8C5] border border-[#B8AB90] text-sm text-[#1D221C] min-h-[76px]" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <button type="submit" disabled={saving} className={btnCls}>
          {saving ? 'Salvando...' : 'Salvar marca'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-[#DFD8C5] border border-[#B8AB90]">
        <div className="px-4 py-3 border-b border-[#DFD8C5] text-xs font-semibold text-[#1D221C]">
          Marcas registradas ({catalog.brands.length})
        </div>
        {catalog.brands.length === 0 ? (
          <p className="p-6 text-sm text-[#4A443C]">Nenhuma marca cadastrada ainda.</p>
        ) : (
          <ul className="divide-y divide-[#DFD8C5]">
            {catalog.brands.map((b) => (
              <li key={b.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#1D221C]">{b.name}</p>
                  <p className="text-xs text-[#4A443C]">
                    {b.country || 'Origem não informada'} · {b.status === 'active' ? 'Ativa' : 'Inativa'}
                    {b.officialWebsite ? ` · ${b.officialWebsite}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Remover ${b.name}`}
                  onClick={async () => {
                    await removeDocument('brands', b.id);
                    await onRefresh();
                    onFeedback('Marca removida.');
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

export function CategoriesPanel({ catalog, onRefresh, onFeedback }: PanelProps) {
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [sortOrder, setSortOrder] = useState('10');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await createCategory({ name, parentId, description, sortOrder: Number(sortOrder) || 0 });
      setName('');
      setDescription('');
      await onRefresh();
      onFeedback('Categoria cadastrada.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Erro ao salvar categoria.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <form onSubmit={handleSubmit} className="lg:col-span-5 bg-[#DFD8C5] border border-[#B8AB90] p-5 space-y-4">
        <h2 className="font-display text-2xl font-bold uppercase text-[#1D221C]">Nova categoria</h2>
        <div>
          <label className={labelCls}>Nome *</label>
          <input className={inputCls} required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Camisetas, Boardshorts" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Categoria pai (opcional)</label>
            <select className={inputCls} value={parentId} onChange={(e) => setParentId(e.target.value)}>
              <option value="">Raiz</option>
              {catalog.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Ordem</label>
            <input className={`${inputCls} tabular-nums`} type="number" min="0" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Descrição</label>
          <input className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <button type="submit" disabled={saving} className={btnCls}>
          {saving ? 'Salvando...' : 'Salvar categoria'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-[#DFD8C5] border border-[#B8AB90]">
        <div className="px-4 py-3 border-b border-[#DFD8C5] text-xs font-semibold text-[#1D221C]">
          Categorias registradas ({catalog.categories.length})
        </div>
        {catalog.categories.length === 0 ? (
          <p className="p-6 text-sm text-[#4A443C]">Nenhuma categoria cadastrada.</p>
        ) : (
          <ul className="divide-y divide-[#DFD8C5]">
            {catalog.categories.map((c) => (
              <li key={c.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#1D221C]">{c.name}</p>
                  <p className="text-xs text-[#4A443C] tabular-nums">
                    Slug: {c.slug} · Ordem: {c.sortOrder}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Remover ${c.name}`}
                  onClick={async () => {
                    await removeDocument('categories', c.id);
                    await onRefresh();
                    onFeedback('Categoria removida.');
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

export function ProductsPanel({ catalog, onRefresh, onFeedback }: PanelProps) {
  const [brandId, setBrandId] = useState(catalog.brands[0]?.id || '');
  const [categoryId, setCategoryId] = useState(catalog.categories[0]?.id || '');
  const [name, setName] = useState('');
  const [brandInternalRef, setBrandInternalRef] = useState('');
  const [mpn, setMpn] = useState('');
  const [modelLine, setModelLine] = useState('');
  const [season, setSeason] = useState('');
  const [authorizedImageUrl, setAuthorizedImageUrl] = useState('');
  const [imageSourceNote, setImageSourceNote] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProductStatus>('active');
  const [saving, setSaving] = useState(false);

  const brandMap = new Map(catalog.brands.map((b) => [b.id, b.name]));
  const catMap = new Map(catalog.categories.map((c) => [c.id, c.name]));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedBrand = brandId || catalog.brands[0]?.id || '';
    const resolvedCat = categoryId || catalog.categories[0]?.id || '';
    if (!resolvedBrand || !resolvedCat || !name.trim()) {
      onFeedback('Selecione marca, categoria e informe o nome do modelo.', true);
      return;
    }
    setSaving(true);
    try {
      await createProduct({
        brandId: resolvedBrand,
        categoryId: resolvedCat,
        name,
        brandInternalRef,
        mpn,
        modelLine,
        season,
        description,
        authorizedImageUrl,
        imageSourceNote,
        status,
      });
      setName('');
      setBrandInternalRef('');
      setMpn('');
      setModelLine('');
      setSeason('');
      setAuthorizedImageUrl('');
      setImageSourceNote('');
      setDescription('');
      await onRefresh();
      onFeedback('Modelo de produto cadastrado.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Erro ao salvar produto.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <form onSubmit={handleSubmit} className="lg:col-span-5 bg-[#DFD8C5] border border-[#B8AB90] p-5 space-y-4">
        <h2 className="font-display text-2xl font-bold uppercase text-[#1D221C]">Novo produto (modelo)</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Marca *</label>
            <select className={inputCls} value={brandId || catalog.brands[0]?.id || ''} onChange={(e) => setBrandId(e.target.value)}>
              {catalog.brands.length === 0 && <option value="">Cadastre uma marca</option>}
              {catalog.brands.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Categoria *</label>
            <select className={inputCls} value={categoryId || catalog.categories[0]?.id || ''} onChange={(e) => setCategoryId(e.target.value)}>
              {catalog.categories.length === 0 && <option value="">Cadastre uma categoria</option>}
              {catalog.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className={labelCls}>Nome exato do modelo *</label>
          <input className={inputCls} required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome factual conforme catálogo oficial" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Ref. interna da marca</label>
            <input className={`${inputCls} font-mono`} value={brandInternalRef} onChange={(e) => setBrandInternalRef(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>MPN (fabricante)</label>
            <input className={`${inputCls} font-mono`} value={mpn} onChange={(e) => setMpn(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Linha</label>
            <input className={inputCls} value={modelLine} onChange={(e) => setModelLine(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Coleção</label>
            <input className={inputCls} value={season} onChange={(e) => setSeason(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)}>
              <option value="active">Ativo</option>
              <option value="draft">Rascunho</option>
              <option value="archived">Arquivado</option>
            </select>
          </div>
        </div>
        <div>
          <label className={labelCls}>URL de imagem autorizada (opcional)</label>
          <input className={inputCls} type="url" value={authorizedImageUrl} onChange={(e) => setAuthorizedImageUrl(e.target.value)} placeholder="https://..." />
        </div>
        <div>
          <label className={labelCls}>Autorização / origem da imagem</label>
          <input className={inputCls} value={imageSourceNote} onChange={(e) => setImageSourceNote(e.target.value)} placeholder="Ex.: Material de imprensa oficial" />
        </div>
        <div>
          <label className={labelCls}>Descrição factual</label>
          <textarea className="w-full p-3 bg-[#DFD8C5] border border-[#B8AB90] text-sm text-[#1D221C] min-h-[70px]" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <button type="submit" disabled={saving || catalog.brands.length === 0 || catalog.categories.length === 0} className={btnCls}>
          {saving ? 'Salvando...' : 'Salvar produto'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-[#DFD8C5] border border-[#B8AB90]">
        <div className="px-4 py-3 border-b border-[#DFD8C5] text-xs font-semibold text-[#1D221C]">
          Produtos registrados ({catalog.products.length})
        </div>
        {catalog.products.length === 0 ? (
          <p className="p-6 text-sm text-[#4A443C]">Nenhum produto cadastrado ainda.</p>
        ) : (
          <ul className="divide-y divide-[#DFD8C5]">
            {catalog.products.map((p) => (
              <li key={p.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#1D221C]">{p.name}</p>
                  <p className="text-xs text-[#4A443C]">
                    {brandMap.get(p.brandId) || '—'} · {catMap.get(p.categoryId) || '—'} ·{' '}
                    <span className="font-mono">{p.brandInternalRef || p.mpn || 'Sem ref.'}</span>
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Remover ${p.name}`}
                  onClick={async () => {
                    await removeDocument('products', p.id);
                    await onRefresh();
                    onFeedback('Produto removido.');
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

export function VariantsPanel({ catalog, onRefresh, onFeedback }: PanelProps) {
  const [productId, setProductId] = useState(catalog.products[0]?.id || '');
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [printName, setPrintName] = useState('');
  const [sku, setSku] = useState('');
  const [mpn, setMpn] = useState('');
  const [gtinEan, setGtinEan] = useState('');
  const [brandInternalRef, setBrandInternalRef] = useState('');
  const [status, setStatus] = useState<VariantStatus>('active');
  const [saving, setSaving] = useState(false);

  const productMap = new Map(catalog.products.map((p) => [p.id, p]));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedProduct = productMap.get(productId || catalog.products[0]?.id || '');
    if (!resolvedProduct || !size.trim() || !color.trim()) {
      onFeedback('Selecione um produto e informe tamanho e cor.', true);
      return;
    }
    setSaving(true);
    try {
      await createVariant({
        productId: resolvedProduct.id,
        brandId: resolvedProduct.brandId,
        size,
        color,
        printName,
        sku,
        mpn,
        gtinEan,
        brandInternalRef,
        status,
      });
      setSize('');
      setColor('');
      setPrintName('');
      setSku('');
      setMpn('');
      setGtinEan('');
      setBrandInternalRef('');
      await onRefresh();
      onFeedback('Variante registrada com identificadores separados.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Erro ao salvar variante.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <form onSubmit={handleSubmit} className="lg:col-span-5 bg-[#DFD8C5] border border-[#B8AB90] p-5 space-y-4">
        <h2 className="font-display text-2xl font-bold uppercase text-[#1D221C]">Nova variante</h2>
        <p className="text-xs text-[#4A443C]">
          Tamanho, cor e estampa são tratados individualmente. Não misture SKU, MPN, GTIN/EAN e referência interna.
        </p>
        <div>
          <label className={labelCls}>Produto *</label>
          <select className={inputCls} value={productId || catalog.products[0]?.id || ''} onChange={(e) => setProductId(e.target.value)}>
            {catalog.products.length === 0 && <option value="">Cadastre um produto primeiro</option>}
            {catalog.products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Tamanho *</label>
            <input className={inputCls} required value={size} onChange={(e) => setSize(e.target.value)} placeholder="P, M, G, 42" />
          </div>
          <div>
            <label className={labelCls}>Cor *</label>
            <input className={inputCls} required value={color} onChange={(e) => setColor(e.target.value)} placeholder="Preto" />
          </div>
          <div>
            <label className={labelCls}>Estampa</label>
            <input className={inputCls} value={printName} onChange={(e) => setPrintName(e.target.value)} placeholder="Lisa / Logo" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>GTIN / EAN</label>
            <input className={`${inputCls} font-mono`} value={gtinEan} onChange={(e) => setGtinEan(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>MPN</label>
            <input className={`${inputCls} font-mono`} value={mpn} onChange={(e) => setMpn(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>SKU</label>
            <input className={`${inputCls} font-mono`} value={sku} onChange={(e) => setSku(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Ref. interna da marca</label>
            <input className={`${inputCls} font-mono`} value={brandInternalRef} onChange={(e) => setBrandInternalRef(e.target.value)} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Status</label>
          <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as VariantStatus)}>
            <option value="active">Ativa</option>
            <option value="discontinued">Descontinuada</option>
          </select>
        </div>
        <button type="submit" disabled={saving || catalog.products.length === 0} className={btnCls}>
          {saving ? 'Salvando...' : 'Salvar variante'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-[#DFD8C5] border border-[#B8AB90]">
        <div className="px-4 py-3 border-b border-[#DFD8C5] text-xs font-semibold text-[#1D221C]">
          Variantes registradas ({catalog.variants.length})
        </div>
        {catalog.variants.length === 0 ? (
          <p className="p-6 text-sm text-[#4A443C]">Nenhuma variante cadastrada.</p>
        ) : (
          <ul className="divide-y divide-[#DFD8C5]">
            {catalog.variants.map((v) => (
              <li key={v.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#1D221C]">
                    {productMap.get(v.productId)?.name || 'Produto'} · Tam. {v.size} · {v.color}
                  </p>
                  <p className="text-xs text-[#4A443C] mt-0.5">
                    Estampa: {v.printName || 'Não especificada'}
                  </p>
                  <p className="text-[11px] font-mono text-[#4A443C] mt-1 tabular-nums">
                    GTIN: {v.gtinEan || '—'} | MPN: {v.mpn || '—'} | SKU: {v.sku || '—'} | Ref.: {v.brandInternalRef || '—'}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Remover variante"
                  onClick={async () => {
                    await removeDocument('variants', v.id);
                    await onRefresh();
                    onFeedback('Variante removida.');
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
