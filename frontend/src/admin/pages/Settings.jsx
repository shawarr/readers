import { useEffect, useState } from 'react'
import { adminApi } from '../api'
import { Badge, Button, Card, Field, Loading, Notice, inputClass } from '../ui'
import { PageHeader } from '../AdminApp'

// Secrets come back from the server as a boolean "is one stored?" flag, never
// the value. Sending an empty string back means "leave it alone", so the
// placeholder is what staff see once a token is saved.
const SECRETS = [
  ['twilio_auth_token', 'twilio_auth_token_set'],
  ['meta_access_token', 'meta_access_token_set'],
  ['ntfy_token', 'ntfy_token_set'],
]

function ReadyBadge({ ready }) {
  return ready ? (
    <Badge className="bg-green-100 text-green-800">Ready</Badge>
  ) : (
    <Badge className="bg-slate-200 text-slate-600">Not configured</Badge>
  )
}

function Toggle({ checked, onChange, label }) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

export default function Settings({ onAuthError }) {
  const [settings, setSettings] = useState(null)
  const [form, setForm] = useState({})
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [testing, setTesting] = useState(false)
  const [results, setResults] = useState(null)

  useEffect(() => {
    adminApi
      .notificationSettings()
      .then((data) => {
        setSettings(data)
        setForm({ ...data, twilio_auth_token: '', meta_access_token: '', ntfy_token: '' })
      })
      .catch(onAuthError)
  }, [onAuthError])

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))
  const field = (key) => ({
    value: form[key] ?? '',
    onChange: (e) => set(key)(e.target.value),
    className: inputClass,
  })

  async function save(e) {
    e.preventDefault()
    setError('')
    setStatus('')
    setResults(null)
    setBusy(true)
    try {
      const saved = await adminApi.updateNotificationSettings(form)
      setSettings(saved)
      setForm({ ...saved, twilio_auth_token: '', meta_access_token: '', ntfy_token: '' })
      setStatus('Settings saved.')
    } catch (err) {
      setError(err.message)
      onAuthError?.(err)
    } finally {
      setBusy(false)
    }
  }

  async function sendTest() {
    setError('')
    setStatus('')
    setResults(null)
    setTesting(true)
    try {
      const { results: outcome } = await adminApi.testNotification()
      setResults(outcome)
    } catch (err) {
      setError(err.message)
      onAuthError?.(err)
    } finally {
      setTesting(false)
    }
  }

  if (!settings) {
    return (
      <>
        <PageHeader title="Settings" subtitle="Order notifications" />
        <Loading />
      </>
    )
  }

  const secretSaved = Object.fromEntries(SECRETS.map(([key, flag]) => [key, settings[flag]]))
  const secretPlaceholder = (key) => (secretSaved[key] ? '•••••••• saved, leave blank to keep' : '')

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Where new orders get announced"
        action={
          <Button onClick={sendTest} disabled={testing || busy}>
            {testing ? 'Sending…' : 'Send test alert'}
          </Button>
        }
      />

      <form onSubmit={save} className="space-y-4 p-5">
        <Notice>{error}</Notice>
        <Notice kind="success">{status}</Notice>

        {results && (
          <Card title="Test results">
            <div className="space-y-2 px-5 py-4 text-sm">
              {Object.entries(results).map(([channel, outcome]) => (
                <div key={channel} className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-500">{channel}</span>
                  {outcome === 'sent' ? (
                    <Badge className="bg-green-100 text-green-800">Sent</Badge>
                  ) : (
                    <>
                      <Badge className="bg-red-100 text-red-700">Failed</Badge>
                      <span className="text-xs break-all text-red-700">{outcome}</span>
                    </>
                  )}
                </div>
              ))}
            </div>
          </Card>
        )}

        <Card
          title="ntfy: push to staff phones"
          action={<ReadyBadge ready={settings.ntfy_ready} />}
        >
          <div className="space-y-4 px-5 py-4">
            <p className="text-sm text-slate-500">
              Free and instant. Install the ntfy app, subscribe to your topic, and every staff
              member who subscribes gets the alert. Pick a long, unguessable topic name, because on
              the public server anyone who knows it can read your orders.
            </p>
            <Toggle
              checked={!!form.ntfy_enabled}
              onChange={set('ntfy_enabled')}
              label="Send order alerts to ntfy"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Server" hint="Leave as ntfy.sh unless self-hosting">
                <input {...field('ntfy_server')} placeholder="https://ntfy.sh" />
              </Field>
              <Field label="Topic" hint="e.g. readers-orders-8f3ka2">
                <input {...field('ntfy_topic')} />
              </Field>
              <Field label="Access token" hint="Only for protected servers">
                <input
                  {...field('ntfy_token')}
                  type="password"
                  autoComplete="new-password"
                  placeholder={secretPlaceholder('ntfy_token')}
                />
              </Field>
            </div>
          </div>
        </Card>

        <Card title="WhatsApp" action={<ReadyBadge ready={settings.whatsapp_ready} />}>
          <div className="space-y-4 px-5 py-4">
            <Toggle
              checked={!!form.whatsapp_enabled}
              onChange={set('whatsapp_enabled')}
              label="Send order alerts to WhatsApp"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Provider">
                <select {...field('whatsapp_provider')}>
                  <option value="twilio">Twilio (sandbox, quick to start)</option>
                  <option value="meta">Meta Cloud API (cheaper per message)</option>
                </select>
              </Field>
              <Field label="Send alerts to" hint="Shop's own number, e.g. +9627xxxxxxxx">
                <input {...field('whatsapp_to')} placeholder="+962…" />
              </Field>
            </div>

            {form.whatsapp_provider === 'meta' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Phone number ID">
                  <input {...field('meta_phone_number_id')} />
                </Field>
                <Field label="API version">
                  <input {...field('meta_api_version')} placeholder="v21.0" />
                </Field>
                <Field label="Access token" hint="Use a permanent System User token">
                  <input
                    {...field('meta_access_token')}
                    type="password"
                    autoComplete="new-password"
                    placeholder={secretPlaceholder('meta_access_token')}
                  />
                </Field>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Account SID">
                  <input {...field('twilio_account_sid')} placeholder="AC…" />
                </Field>
                <Field label="Auth token">
                  <input
                    {...field('twilio_auth_token')}
                    type="password"
                    autoComplete="new-password"
                    placeholder={secretPlaceholder('twilio_auth_token')}
                  />
                </Field>
                <Field label="From number" hint="Twilio's shared sandbox sender by default">
                  <input {...field('twilio_whatsapp_from')} placeholder="+14155238886" />
                </Field>
              </div>
            )}

            <p className="text-sm text-slate-500">
              WhatsApp only delivers free-form messages within 24 hours of the recipient last
              messaging the business number. If alerts go quiet, message the number from the shop
              phone to reopen that window, or set up an approved utility template.
            </p>
          </div>
        </Card>

        <div className="flex items-center gap-3">
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save settings'}
          </Button>
          <span className="text-xs text-slate-400">
            Environment variables still work as fallbacks; anything saved here overrides them.
          </span>
        </div>
      </form>
    </>
  )
}
