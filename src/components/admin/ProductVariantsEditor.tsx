import type { ProductVariantInput, VariantType } from '../../services/productApi';

type Props = {
  type: VariantType;
  variants: ProductVariantInput[];
  disabled?: boolean;
  onTypeChange: (type: VariantType) => void;
  onChange: (variants: ProductVariantInput[]) => void;
};

const placeholderByType: Record<Exclude<VariantType, 'None'>, string> = {
  Size: '12×12 inches',
  Weight: '1 kg',
  Volume: '500 ml',
};

export default function ProductVariantsEditor({ type, variants, disabled, onTypeChange, onChange }: Props) {
  const update = (index: number, patch: Partial<ProductVariantInput>) =>
    onChange(variants.map((variant, i) => (i === index ? { ...variant, ...patch } : variant)));

  return (
    <div className="mt-6 rounded-xl border border-[#D4E0D4] bg-[#F8FBF6] p-4">
      <label htmlFor="variant-type" className="mb-2 block text-sm font-semibold text-[#06452E]">Variant Type</label>
      <select id="variant-type" disabled={disabled} value={type} onChange={(e) => onTypeChange(e.target.value as VariantType)} className="w-full rounded-xl border border-[#D4E0D4] px-4 py-3 text-sm">
        <option value="None">None</option><option value="Size">Size</option><option value="Weight">Weight</option><option value="Volume">Volume</option>
      </select>
      {type !== 'None' && <>
        <div className="mt-4 space-y-3">
          {variants.map((variant, index) => {
            const fieldId = `variant-${index}`;
            return <div key={variant.id || `new-${index}`} className="grid grid-cols-1 gap-2 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto] md:items-end">
              <div><label htmlFor={`${fieldId}-label`} className="mb-1 block text-xs font-semibold text-[#06452E]">Variant Label</label><input id={`${fieldId}-label`} required disabled={disabled} value={variant.label} onChange={(e) => update(index, { label: e.target.value })} placeholder={placeholderByType[type]} className="w-full rounded-lg border border-[#D4E0D4] px-3 py-2 text-sm" /></div>
              <div><label htmlFor={`${fieldId}-price`} className="mb-1 block text-xs font-semibold text-[#06452E]">Selling Price (₹)</label><input id={`${fieldId}-price`} required min="0.01" step="0.01" type="number" disabled={disabled} value={variant.price || ''} onChange={(e) => update(index, { price: e.target.value ? Number(e.target.value) : 0 })} placeholder="899" className="w-full rounded-lg border border-[#D4E0D4] px-3 py-2 text-sm" /></div>
              <div><label htmlFor={`${fieldId}-original`} className="mb-1 block text-xs font-semibold text-[#06452E]">Original Price (₹) <span className="font-normal">— Optional</span></label><input id={`${fieldId}-original`} min="0.01" step="0.01" type="number" disabled={disabled} value={variant.originalPrice ?? ''} onChange={(e) => update(index, { originalPrice: e.target.value ? Number(e.target.value) : undefined })} placeholder="999" className="w-full rounded-lg border border-[#D4E0D4] px-3 py-2 text-sm" /></div>
              <div><label htmlFor={`${fieldId}-stock`} className="mb-1 block text-xs font-semibold text-[#06452E]">Stock Quantity</label><input id={`${fieldId}-stock`} required min="0" step="1" type="number" disabled={disabled} value={variant.stock || ''} onChange={(e) => update(index, { stock: e.target.value ? Number(e.target.value) : 0 })} placeholder="0" className="w-full rounded-lg border border-[#D4E0D4] px-3 py-2 text-sm" /></div>
              <button type="button" disabled={disabled || variants.length < 2} onClick={() => onChange(variants.filter((_, i) => i !== index))} className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600 disabled:opacity-40">Remove</button>
            </div>;
          })}
        </div>
        <button type="button" disabled={disabled} onClick={() => onChange([...variants, { label: '', price: 0, stock: 0 }])} className="mt-3 rounded-lg bg-[#06452E] px-4 py-2 text-sm font-semibold text-white">Add Variant</button>
      </>}
    </div>
  );
}