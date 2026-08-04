import { useCallback, useEffect, useState } from 'react'
import { adminApi, formatJOD } from '../api'
import { Badge, Button, Card, Empty, Field, Loading, Notice, Table, inputClass } from '../ui'
import { PageHeader } from '../AdminApp'

const BLANK = {
  code: '',
  description: '',
  discount_type: 'percent',
  value: 10,
  min_subtotal: 0,
  active: true,
  uses_remaining: '',
}

export default function Coupons({ onAuthError }) {
  const [rows, setRows] = useState(null)
  const [form, setForm] = useState(BLANK)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    adminApi.coupons().then(setRows).catch(onAuthError)
  }, [onAuthError])

  useEffect(load, [load])

  function edit(coupon) {
    setEditingId(coupon.id)
    setForm({ ...coupon, uses_remaining: coupon.uses_remaining ?? '', description: coupon.description ?? '' })
    setError('')
  }

  function reset() {
    setEditingId(null)
    setForm(BLANK)
    setError('')
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    const payload = {
      ...form,
      value: Number(form.value),
      min_subtotal: Number(form.min_subtotal || 0),
      description: form.description || null,
      uses_remaining: form.uses_remaining === '' ? null : Number(form.uses_remaining),
    }
    try {
      if (editingId) await adminApi.updateCoupon(editingId, payload)
      else await adminApi.createCoupon(payload)
      reset()
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  async function remove(id) {
    if (!confirm('Delete this coupon?')) return
    try {
      await adminApi.deleteCoupon(id)
      if (editingId === id) reset()
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <PageHeader title="Coupons" subtitle="Discount codes customers can enter at checkout" />

      <div className="grid gap-5 p-5 xl:grid-cols-[1fr_340px] xl:items-start">
        <Card title="Active codes">
          {!rows ? (
            <Loading />
          ) : rows.length === 0 ? (
            <Empty>No coupons yet. Create one on the right.</Empty>
          ) : (
            <Table head={['Code', 'Discount', 'Minimum', 'Uses left', 'Status', '']}>
              {rows.map((c) => (
                <tr key={c.id} className="transition-colors hover:bg-slate-50">
                  <td className="px-5 py-3">
                    <span className="font-mono text-sm font-semibold text-slate-900">{c.code}</span>
                    {c.description && <span className="block text-xs text-slate-400">{c.description}</span>}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-slate-700">
                    {c.discount_type === 'percent' ? `${c.value}%` : formatJOD(c.value)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-slate-500">
                    {c.min_subtotal > 0 ? formatJOD(c.min_subtotal) : '-'}
                  </td>
                  <td className="px-5 py-3 text-slate-500">
                    {c.uses_remaining === null ? 'Unlimited' : c.uses_remaining}
                  </td>
                  <td className="px-5 py-3">
                    <Badge className={c.active ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-600'}>
                      {c.active ? 'Active' : 'Off'}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    <Button variant="subtle" onClick={() => edit(c)}>
                      Edit
                    </Button>
                    <Button variant="subtle" onClick={() => remove(c.id)}>
                      Delete
                    </Button>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card title={editingId ? 'Edit coupon' : 'New coupon'}>
          <form onSubmit={submit} className="space-y-4 p-5">
            <Field label="Code">
              <input
                required
                minLength={3}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="SUMMER20"
                className={`${inputClass} font-mono uppercase`}
              />
            </Field>

            <Field label="Description">
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Shown to staff only"
                className={inputClass}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Type">
                <select
                  value={form.discount_type}
                  onChange={(e) => setForm({ ...form, discount_type: e.target.value })}
                  className={inputClass}
                >
                  <option value="percent">Percent</option>
                  <option value="fixed">Fixed JOD</option>
                </select>
              </Field>
              <Field label={form.discount_type === 'percent' ? 'Percent off' : 'JOD off'}>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  max={form.discount_type === 'percent' ? 100 : undefined}
                  value={form.value}
                  onChange={(e) => setForm({ ...form, value: e.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Min. subtotal" hint="0 for none">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.min_subtotal}
                  onChange={(e) => setForm({ ...form, min_subtotal: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Uses left" hint="Blank = unlimited">
                <input
                  type="number"
                  min="0"
                  value={form.uses_remaining}
                  onChange={(e) => setForm({ ...form, uses_remaining: e.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
                className="accent-slate-900"
              />
              Active
            </label>

            <Notice>{error}</Notice>

            <div className="flex gap-2">
              <Button type="submit" variant="primary" className="flex-1">
                {editingId ? 'Save changes' : 'Create coupon'}
              </Button>
              {editingId && (
                <Button type="button" onClick={reset}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </Card>
      </div>
    </>
  )
}
